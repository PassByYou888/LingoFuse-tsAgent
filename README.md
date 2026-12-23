# LingoFuse-tsAgent — TypeScript Client for Z-AgentHub

**Official TypeScript/Node.js client for [Z-AgentHub](https://github.com/PassByYou888/Z-AgentHub).** It talks to the unified LingoFuse JSON protocol and does not contain a self-hosted Python LLM or agent service.

All agent capabilities — local or remote models, multimodal input, structured output, sessions, task orchestration, MCP and authentication — are provided by Z-AgentHub. This package supplies the TypeScript client, protocol types and an interoperability probe.

---

## Architecture

```mermaid
flowchart LR
    subgraph CLIENT["TypeScript side (this repository)"]
        APP["Node.js / TypeScript application"]
        SDK["ZAgentHubClient<br/>src/client.ts"]
        PROBE["Interoperability probe<br/>src/probe.ts"]
    end
    subgraph LF["LingoFuse"]
        EP["ipc:z_agenthub"]
        NAME["ZAgentHub"]
    end
    subgraph HUB["Z-AgentHub server"]
        RT["HubRuntime"]
        CAP["Model gateway / multimodal / sessions / orchestration / MCP"]
    end
    APP --> SDK --> EP --> NAME --> RT
    PROBE --> EP
    RT --> CAP
```

| Layer | Responsibility |
| --- | --- |
| Z-AgentHub | Agent loop, models, sessions, tasks, MCP, auth |
| LingoFuse | IPC transport, JSON Call and error envelope |
| This package | TypeScript client, types and probe |

---

## Unified protocol

- Default endpoint: `ipc:z_agenthub`
- Target application: `ZAgentHub`
- Transport: LingoFuse JSON Call
- Success envelope: `{"ok":true,"status":200,"data":{...}}`
- Error envelope: `{"ok":false,"status":<code>,"error":"...","data":{...}}`
- Authentication: add a `token` field when the server enables auth
- Capabilities: 22 JSON APIs for discovery, sessions, tasks and orchestration

`service_info` returns service information directly; every other business API uses the envelope. The client calls `service_info`, `health` and `manifest` first, then creates a session or submits tasks.

### Client API

```ts
import { ZAgentHubClient } from "lingofuse-ts-agent";

const client = new ZAgentHubClient({
    endpoint: "ipc:z_agenthub",
    appName: "ZAgentHub",
    timeoutMs: 10000,
    token: "",
});

const info = client.serviceInfo();
const health = client.health();
const session = client.createSession("ts-demo", "default");
const reply = client.chat("Summarize the current task", { sessionId: session.id });
client.deleteSession(session.id);
client.close();
```

Methods:

- `connect()` / `close()`: manage the LingoFuse IPC connection
- `call(apiName, payload)`: generic raw call returning the full envelope
- `serviceInfo()` / `health()` / `manifest()` / `tools()`: discovery
- `createSession(title?, agent?)`: create a session
- `listSessions(limit?)` / `getSession(id)` / `deleteSession(id)`: sessions
- `chat(message, options?)`: send a message, return `{ taskId, task, answer, sessionId }`

Any of the 22 APIs can be called through `call(apiName, payload)`.

---

## Quick start

### 1. Start the Z-AgentHub LingoFuse server

Follow the [Z-AgentHub client integration guide](https://github.com/PassByYou888/Z-AgentHub/blob/main/docs/CLIENT_INTEGRATION.md) and start the server on `ipc:z_agenthub`.

### 2. Requirements

- Node.js 18+
- `lingofuse-ts` npm package (installed automatically as a dependency)
- `LingoFuse64.dll` / `liblingofuse.so` / `liblingofuse.dylib` on the loader search path

### 3. Install, build and test

```powershell
npm install
npm run build
npm test
```

### 4. Run the interoperability probe

```powershell
npm run probe
```

Or pass arguments: `node dist/probe.js --endpoint ipc:z_agenthub --app ZAgentHub --timeout 10000 --chat "Hello"`.

Environment variables: `Z_AGENTHUB_ENDPOINT`, `Z_AGENTHUB_APP`, `Z_AGENTHUB_TOKEN`, `Z_AGENTHUB_SESSION`.

Successful output is one JSON line containing `service`, `version`, `apis_count`, `health_ok`, `tools_count`, `session_ok`, `list_contains_session`, `roundtrip` and `session_deleted`.

---

## Repository layout

| Path | Description |
| --- | --- |
| `src/client.ts` | Z-AgentHub TypeScript client |
| `src/index.ts` | Public exports |
| `src/probe.ts` | Unified-protocol interoperability probe |
| `tests/protocol.test.mjs` | Protocol and client unit tests |
| `package.json` / `tsconfig.json` | Package and build configuration |

---

## Cross-language interoperability

The Pascal, C++, C#, and TypeScript clients share the same endpoint, application name and JSON contract:

- [LingoFuse-pasAgent](https://github.com/PassByYou888/LingoFuse-pasAgent) (Pascal v1)
- [LingoFuse-pasAgent-v3](https://github.com/PassByYou888/LingoFuse-pasAgent-v3) (Pascal v3)
- [LingoFuse-cppAgent](https://github.com/PassByYou888/LingoFuse-cppAgent) (C++)
- [LingoFuse-csharpAgent](https://github.com/PassByYou888/LingoFuse-csharpAgent) (C#)
- [LingoFuse-tsAgent](https://github.com/PassByYou888/LingoFuse-tsAgent) (TypeScript, this repository)

Sessions and tasks created by one language client are stored in the same Z-AgentHub instance and can be inspected or continued by any other client.

---

## Boundaries

- This package does not contain model inference, the agent loop, provider gateway, session storage, task orchestration or an MCP server. Those belong to Z-AgentHub.
- Server capabilities are defined by the live `manifest` response.
- `lingofuse-ts` is the low-level LingoFuse binding; this package adds the Z-AgentHub protocol client on top of it.

## License

MIT. See [LICENSE](LICENSE).