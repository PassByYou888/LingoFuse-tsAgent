/**
 * @file probe.ts
 * @brief Cross-language interoperability probe for Z-AgentHub.
 *
 * Prints one compact JSON object on stdout. Diagnostics go to stderr.
 */

import { ZAgentHubClient } from "./client";

interface ProbeOptions {
    endpoint: string;
    appName: string;
    token: string;
    timeoutMs: number;
    sessionId: string;
    keepSession: boolean;
    title: string;
    chat: string;
}

function parseArgs(argv: string[]): ProbeOptions {
    const options: ProbeOptions = {
        endpoint: process.env.Z_AGENTHUB_ENDPOINT || "ipc:z_agenthub",
        appName: process.env.Z_AGENTHUB_APP || "ZAgentHub",
        token: process.env.Z_AGENTHUB_TOKEN || "",
        timeoutMs: 10000,
        sessionId: process.env.Z_AGENTHUB_SESSION || "",
        keepSession: false,
        title: "ts-agent probe",
        chat: "",
    };
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const next = (): string => {
            if (i + 1 >= argv.length) {
                throw new Error(`missing value for ${arg}`);
            }
            i += 1;
            return argv[i];
        };
        switch (arg) {
            case "--endpoint":
                options.endpoint = next();
                break;
            case "--app":
                options.appName = next();
                break;
            case "--token":
                options.token = next();
                break;
            case "--timeout":
                options.timeoutMs = Number.parseInt(next(), 10);
                break;
            case "--session":
                options.sessionId = next();
                break;
            case "--title":
                options.title = next();
                break;
            case "--keep-session":
                options.keepSession = true;
                break;
            case "--chat":
                options.chat = next();
                break;
            case "--help":
            case "-h":
                process.stderr.write(
                    "Usage: node dist/probe.js [--endpoint ADDR] [--app APP] [--token TOKEN]\n" +
                    "  [--session ID] [--title TEXT] [--keep-session] [--chat MESSAGE]\n",
                );
                process.exit(0);
                break;
            default:
                throw new Error(`unknown argument: ${arg}`);
        }
    }
    return options;
}

function toolCount(tools: unknown): number {
    if (!tools || typeof tools !== "object") {
        return 0;
    }
    const list = (tools as Record<string, unknown>).tools;
    return Array.isArray(list) ? list.length : 0;
}

function main(): void {
    const options = parseArgs(process.argv.slice(2));
    const client = new ZAgentHubClient({
        endpoint: options.endpoint,
        appName: options.appName,
        timeoutMs: options.timeoutMs,
        token: options.token,
    });

    let createdHere = false;
    let sessionId = options.sessionId;
    try {
        client.connect();

        const info = client.serviceInfo();
        const health = client.health();
        const manifest = client.manifest();
        const tools = client.tools();

        if (!sessionId) {
            const created = client.createSession(options.title, "default");
            sessionId = created.id;
            createdHere = true;
        }

        const session = client.getSession(sessionId);
        const listed = client.listSessions(100);
        const apis = Array.isArray(info.apis) ? info.apis : [];

        const result: Record<string, unknown> = {
            language: "typescript",
            client: "LingoFuse-tsAgent",
            endpoint: options.endpoint,
            app: options.appName,
            service: info.name,
            version: info.version,
            app_name: info.app_name,
            apis_count: apis.length,
            health_ok: Boolean(health && health.ok),
            manifest_kind: manifest.kind,
            tools_count: toolCount(tools),
            session_id: session.id,
            session_title: session.title ?? "",
            session_ok: session.id === sessionId,
            list_count: listed.count,
            list_contains_session: listed.sessions.some((item) => item.id === sessionId),
            roundtrip: true,
        };

        if (options.chat) {
            try {
                const chatResult = client.chat(options.chat, { sessionId });
                result.chat_ok = true;
                result.chat_task_id = chatResult.taskId;
                result.chat_answer = chatResult.answer;
            } catch (error) {
                result.chat_ok = false;
                result.chat_error = error instanceof Error ? error.message : String(error);
            }
        }

        if (createdHere && !options.keepSession) {
            client.deleteSession(sessionId);
            result.session_deleted = true;
        }

        process.stdout.write(`${JSON.stringify(result)}\n`);
    } finally {
        client.close();
    }
}

try {
    main();
} catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`[ts-agent probe] ERROR: ${message}\n`);
    process.exit(1);
}