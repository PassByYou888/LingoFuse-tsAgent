/**
 * @file client.ts
 * @brief TypeScript client for the unified Z-AgentHub LingoFuse protocol.
 *
 * Protocol summary:
 *   - endpoint: ipc:z_agenthub (configurable)
 *   - target app: ZAgentHub (configurable)
 *   - every API call carries a JSON object and optional "token"
 *   - responses use the stable envelope {ok, status, data} / {ok:false, error}
 */

import * as lf from "lingofuse-ts";

export interface ZAgentHubOptions {
    endpoint?: string;
    appName?: string;
    timeoutMs?: number;
    token?: string;
}

export interface ZAgentHubEnvelope<T = Record<string, unknown>> {
    ok: boolean;
    status?: number;
    data?: T;
    error?: string;
    [key: string]: unknown;
}

export interface ZAgentHubSession {
    id: string;
    title?: string;
    agent?: string;
    created_at?: string;
    updated_at?: string;
    messages?: Array<Record<string, unknown>>;
    [key: string]: unknown;
}

export interface ZAgentHubTask {
    id: string;
    status?: string;
    result?: Record<string, unknown> | null;
    error?: string;
    answer?: string;
    [key: string]: unknown;
}

export interface ZAgentHubChatResult {
    sessionId?: string;
    taskId: string;
    task: ZAgentHubTask;
    answer: string;
}

export class ZAgentHubError extends Error {
    readonly code: string;
    readonly status?: number;
    readonly payload?: unknown;

    constructor(message: string, code = "Z_AGENTHUB_ERROR", status?: number, payload?: unknown) {
        super(message);
        this.name = "ZAgentHubError";
        this.code = code;
        this.status = status;
        this.payload = payload;
    }
}

function extractAnswer(task: ZAgentHubTask | undefined | null): string {
    if (!task) {
        return "";
    }
    const result = task.result;
    if (result && typeof result === "object") {
        const nested = (result as Record<string, unknown>).answer;
        if (typeof nested === "string") {
            return nested;
        }
    }
    if (typeof task.answer === "string") {
        return task.answer;
    }
    return "";
}

export class ZAgentHubClient {
    readonly endpoint: string;
    readonly appName: string;
    readonly timeoutMs: number;
    readonly token: string;
    private connected = false;

    constructor(options: ZAgentHubOptions = {}) {
        this.endpoint = (options.endpoint ?? "ipc:z_agenthub").trim() || "ipc:z_agenthub";
        this.appName = (options.appName ?? "ZAgentHub").trim() || "ZAgentHub";
        this.timeoutMs = options.timeoutMs ?? 10000;
        this.token = (options.token ?? "").trim();
    }

    connect(): void {
        if (this.connected) {
            return;
        }
        lf.loadLibrary();
        lf.framework.resetPrepare();
        lf.framework.setOption("Wait_Connection_ReadyOk", "True");
        lf.framework.setOption("Overlap_Connection", "True");
        const tag = lf.framework.prepareClient(this.endpoint, null);
        if (tag === -1) {
            throw new ZAgentHubError(
                `LF_PrepareClient failed for endpoint ${this.endpoint}`,
                "CONNECT_FAILED",
            );
        }
        const ready = lf.framework.prepareDone();
        if (ready !== 1) {
            throw new ZAgentHubError(
                `LF_PrepareDone returned ${ready} for endpoint ${this.endpoint}`,
                "CONNECT_FAILED",
            );
        }
        this.connected = true;
    }

    close(): void {
        if (!this.connected) {
            return;
        }
        this.connected = false;
        try {
            lf.network.clearNetworkEvent();
        } catch {
            // Best-effort cleanup.
        }
        try {
            lf.framework.exitMainThread();
        } catch {
            // Best-effort cleanup.
        }
        try {
            lf.framework.shutdown();
        } catch {
            // Best-effort cleanup.
        }
    }

    call<T = Record<string, unknown>>(
        apiName: string,
        payload: Record<string, unknown> = {},
    ): ZAgentHubEnvelope<T> {
        if (!this.connected) {
            this.connect();
        }
        const request: Record<string, unknown> = { ...payload };
        if (this.token && request.token === undefined) {
            request.token = this.token;
        }

        const param = new lf.DataHandle(apiName);
        let result: lf.DataHandle | null = null;
        try {
            lf.io.writeJson(param, request);
            result = lf.framework.call(this.appName, param, this.timeoutMs);
            if (!result || result.size === 0) {
                throw new ZAgentHubError(
                    `API ${apiName} timed out or target unreachable`,
                    "CALL_TIMEOUT",
                );
            }
            const raw = lf.io.readJson<ZAgentHubEnvelope<T>>(result);
            if (!raw || typeof raw !== "object") {
                throw new ZAgentHubError(
                    `API ${apiName} returned a non-JSON payload`,
                    "INVALID_RESPONSE",
                );
            }
            return raw;
        } finally {
            if (result) {
                result.dispose();
            }
            param.dispose();
        }
    }

    private request<T = Record<string, unknown>>(
        apiName: string,
        payload: Record<string, unknown> = {},
    ): T {
        const envelope = this.call<T>(apiName, payload);
        if (!envelope.ok) {
            throw new ZAgentHubError(
                String(envelope.error || `API ${apiName} failed`),
                "API_ERROR",
                envelope.status,
                envelope,
            );
        }
        if (envelope.data !== undefined) {
            return envelope.data as T;
        }
        return envelope as unknown as T;
    }

    serviceInfo(): Record<string, unknown> {
        return this.request<Record<string, unknown>>("service_info");
    }

    health(): Record<string, unknown> {
        return this.request<Record<string, unknown>>("health");
    }

    manifest(): Record<string, unknown> {
        return this.request<Record<string, unknown>>("manifest");
    }

    tools(): Record<string, unknown> {
        return this.request<Record<string, unknown>>("tools");
    }

    createSession(title = "", agent = "default"): ZAgentHubSession {
        const data = this.request<{ session?: ZAgentHubSession }>("create_session", { title, agent });
        const session = data.session;
        if (!session || !session.id) {
            throw new ZAgentHubError("create_session returned no session id", "INVALID_RESPONSE");
        }
        return session;
    }

    listSessions(limit?: number): { sessions: ZAgentHubSession[]; count: number } {
        const payload: Record<string, unknown> = {};
        if (limit !== undefined) {
            payload.limit = limit;
        }
        const data = this.request<{ sessions?: ZAgentHubSession[]; count?: number }>(
            "list_sessions",
            payload,
        );
        const sessions = Array.isArray(data.sessions) ? data.sessions : [];
        return { sessions, count: typeof data.count === "number" ? data.count : sessions.length };
    }

    getSession(sessionId: string): ZAgentHubSession {
        const data = this.request<{ session?: ZAgentHubSession }>("get_session", {
            session_id: sessionId,
        });
        const session = data.session;
        if (!session || !session.id) {
            throw new ZAgentHubError("get_session returned no session", "INVALID_RESPONSE");
        }
        return session;
    }

    deleteSession(sessionId: string): void {
        this.request("delete_session", { session_id: sessionId });
    }

    chat(
        message: string,
        options: { sessionId?: string; agent?: string; wait?: boolean } = {},
    ): ZAgentHubChatResult {
        const payload: Record<string, unknown> = {
            message,
            wait: options.wait ?? true,
        };
        if (options.sessionId) {
            payload.session_id = options.sessionId;
        }
        if (options.agent) {
            payload.agent = options.agent;
        }
        const data = this.request<{
            session_id?: string;
            task_id?: string;
            task?: ZAgentHubTask;
        }>("chat", payload);
        const task = data.task;
        const taskId = String(data.task_id || (task && task.id) || "");
        if (!taskId) {
            throw new ZAgentHubError("chat returned no task id", "INVALID_RESPONSE");
        }
        return {
            sessionId: data.session_id,
            taskId,
            task: task ?? { id: taskId },
            answer: extractAnswer(task),
        };
    }
}