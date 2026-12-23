import test from "node:test";
import assert from "node:assert/strict";

import { ZAgentHubClient, ZAgentHubError } from "../dist/index.js";

test("client defaults follow the unified Z-AgentHub protocol", () => {
    const client = new ZAgentHubClient();
    assert.equal(client.endpoint, "ipc:z_agenthub");
    assert.equal(client.appName, "ZAgentHub");
    assert.equal(client.timeoutMs, 10000);
    assert.equal(client.token, "");
});

test("custom endpoint, app, timeout and token are preserved", () => {
    const client = new ZAgentHubClient({
        endpoint: "ipc:custom_hub",
        appName: "CustomHub",
        timeoutMs: 1234,
        token: "token-value",
    });
    assert.equal(client.endpoint, "ipc:custom_hub");
    assert.equal(client.appName, "CustomHub");
    assert.equal(client.timeoutMs, 1234);
    assert.equal(client.token, "token-value");
});

test("error object exposes stable metadata", () => {
    const error = new ZAgentHubError("boom", "API_ERROR", 400, { ok: false });
    assert.equal(error.name, "ZAgentHubError");
    assert.equal(error.code, "API_ERROR");
    assert.equal(error.status, 400);
    assert.equal(error.message, "boom");
});