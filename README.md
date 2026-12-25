# LingoFuse-tsAgent — TypeScript Client for Z-AgentHub

> **Z-series open-source navigation**: this project is part of the Z-series open-source ecosystem. Project entry [github.com/PassByYou888/Z-AgentHub](https://github.com/PassByYou888/Z-AgentHub) · Capability and download overview [zpascal.net](https://zpascal.net/) · Desktop workbench [Z-Studio](https://zpascal.net/zstudio.html) · GitHub [@PassByYou888](https://github.com/PassByYou888) · Feedback [Issues](https://github.com/PassByYou888/LingoFuse-tsAgent/issues)

> Chinese version: [readme_zh.md](readme_zh.md) | English version: [readme.md](readme.md)

**Official TypeScript/Node.js client for [Z-AgentHub](https://github.com/PassByYou888/Z-AgentHub).** It talks to the unified LingoFuse JSON protocol and does not contain a self-hosted Python LLM or agent service.

All agent capabilities — local or remote models, multimodal input, structured output, sessions, task orchestration, MCP and authentication — are provided by Z-AgentHub. This package supplies the TypeScript client, protocol types and an interoperability probe.

---

<!-- z-agenthub-language-fit-start -->

## TypeScript: turn intent into type-checked product changes

Web teams move fast because TypeScript catches mistakes before users do. An Agent is useful in that loop only when its output is checked by the same compiler, schemas and tests that guard human changes.

### What this client helps a team do

- Keep a typed TypeScript client and protocol types in the product; Z-AgentHub handles models and sessions, while the app keeps compiler-grade contracts.
- Expose schema checks, test runners and codegen steps as tools so an Agent can plan, run them, and react to real failures.
- Use the same session from IDE helpers, CI jobs and a web console, with every change backed by a reproducible command.

### The loop from request to a verifiable change

```mermaid
flowchart LR
    Idea["Natural language change"] --> Client["ZAgentHubClient"]
    Client --> Hub["Z-AgentHub plan"]
    Hub --> Tools["Schema check / typecheck / tests"]
    Tools --> Diff["Typed diff"]
    Diff --> Gate{"Checks pass?"}
    Gate -- "yes" --> PR["Reviewable pull request"]
    Gate -- "no" --> Hub
```

### Where TypeScript teams lose time

- Generics and declaration files are hard to get right; generated code often compiles yet carries the wrong type at the boundary.
- Shared types between frontend, backend and worker drift, and runtime validation gets duplicated in every service.
- An Agent that can edit files but cannot run type checks or tests just moves review work back to a human.

### Web change: failure mode and guardrail

| Change | Common failure | Guardrail here |
| --- | --- | --- |
| New API client | Compiles with wrong shape | Shared types plus schema check |
| UI state update | Implicit any leaks | Strict TypeScript tool |
| Refactor route | Tests skipped | CI test tool in session |

TypeScript owns the contract and the product loop; Z-AgentHub owns the reasoning and session state. This repository ships the client, protocol types and probe that connect them.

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

## Licensing and legal risk self-assessment checklist

> This checklist is an engineering self-assessment. It is not legal advice and does not warrant clean title; read the root `LICENSE`, `THIRD_PARTY_NOTICES.md` and `LICENSES/` before use or distribution.

- **Root license**: MIT (see the root `LICENSE`); third-party components (if any) retain their own licenses.
- **Source redistribution**: keep the root `LICENSE`, copyright notices, source-file headers and third-party license notices; when modifying third-party files, keep the original notices and state the changes.
- **Binary and model distribution**: ship this repository's license and third-party notices with the package; if Release assets contain third-party libraries or models, attach their full license texts and attribution as required upstream.
- **Commercial / closed-source distribution**: you may use the original parts after retaining the copyright and license notices; if GPL/LGPL/proprietary third-party files are included, check their obligations item by item and replace them or obtain a license first.
- **Patents and standards**: where codecs, algorithms, models or industry standards are involved, the repository license grants no patent license; perform your own FTO / patent assessment before commercial distribution.
- **No warranty**: the software is provided "as is", without warranties of merchantability, fitness for a particular purpose or non-infringement; use at your own risk.
- **Conclusion**: if you cannot accept any residual risk above, replace the relevant components, obtain a license, or stop using or distributing the project.
