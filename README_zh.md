# LingoFuse-tsAgent — Z-AgentHub 的 TypeScript 客户端

> **Z 系开源项目导航**：本项目属于 Z 系开源生态。项目入口 [github.com/PassByYou888/Z-AgentHub](https://github.com/PassByYou888/Z-AgentHub) · 能力与下载总览 [zpascal.net](https://zpascal.net/) · 桌面工作台 [Z-Studio](https://zpascal.net/zstudio.html) · 开源主页 [GitHub @PassByYou888](https://github.com/PassByYou888) · 问题反馈 [Issues](https://github.com/PassByYou888/LingoFuse-tsAgent/issues)

> 中文版：[readme_zh.md](readme_zh.md) | English version: [readme.md](readme.md)

**LingoFuse-tsAgent 是 [Z-AgentHub](https://github.com/PassByYou888/Z-AgentHub) 的官方 TypeScript/Node.js 客户端。** 它通过统一的 LingoFuse JSON 协议连接服务端，不包含自建 Python LLM/Agent 服务。

所有智能体能力——本地/远程模型、多模态输入、结构化输出、会话、任务编排、MCP 与鉴权——统一由 Z-AgentHub 提供；本包只提供 TypeScript 客户端、协议类型与互通探针。

---

<!-- z-agenthub-language-fit-start -->

## TypeScript：把自然语言变成能过类型检查的产品改动

Web 团队跑得快，是因为 TypeScript 能在用户发现前拦住错误。Agent 只有接受同一套编译器、Schema 和测试约束，才能真正进入这个循环。

### 这个客户端帮团队做什么

- 在产品里保留类型化 TypeScript 客户端和协议类型；Z-AgentHub 负责模型与会话，应用守住编译器级契约。
- 把 Schema 校验、测试运行器和代码生成步骤暴露成工具，让 Agent 根据真实失败继续修正。
- IDE 助手、CI 任务和 Web 控制台共用会话，每次改动都有可复现命令作证。

### 从需求到可验证改动的闭环

```mermaid
flowchart LR
    Idea["自然语言改动"] --> Client["ZAgentHubClient"]
    Client --> Hub["Z-AgentHub 规划"]
    Hub --> Tools["Schema 校验 / 类型检查 / 测试"]
    Tools --> Diff["类型化改动"]
    Diff --> Gate{"检查通过？"}
    Gate -- "是" --> PR["可评审的合并请求"]
    Gate -- "否" --> Hub
```

### TypeScript 团队真正耗时的地方

- 泛型和声明文件很难写对；生成的代码常常能编译，却在边界上传错类型。
- 前端、后端和 Worker 共享的类型会漂移，运行时校验在每个服务里重复一遍。
- 只会改文件、不能跑类型检查和测试的 Agent，只是把审查工作又丢回给人。

### Web 改动：常见失败与护栏

| 改动 | 常见失败 | 这里的护栏 |
| --- | --- | --- |
| 新增 API 客户端 | 编译过但结构错 | 共享类型加 Schema 校验 |
| 更新 UI 状态 | 隐式 any 泄漏 | 严格 TypeScript 工具 |
| 重构路由 | 测试被跳过 | 会话内运行 CI 测试 |

TypeScript 守契约和产品循环，Z-AgentHub 推理并保存会话。本仓库提供连接两者的客户端、协议类型与探针。

---

## 架构

```mermaid
flowchart LR
    subgraph CLIENT["TypeScript 侧（本仓库）"]
        APP["Node.js / TypeScript 应用"]
        SDK["ZAgentHubClient<br/>src/client.ts"]
        PROBE["互通探针<br/>src/probe.ts"]
    end
    subgraph LF["LingoFuse"]
        EP["ipc:z_agenthub"]
        NAME["ZAgentHub"]
    end
    subgraph HUB["Z-AgentHub 服务端"]
        RT["HubRuntime"]
        CAP["模型网关 / 多模态 / 会话 / 编排 / MCP"]
    end
    APP --> SDK --> EP --> NAME --> RT
    PROBE --> EP
    RT --> CAP
```

| 层 | 职责 |
| --- | --- |
| Z-AgentHub | 智能体主循环、模型 Provider、多模态、结构化输出、会话、任务编排、MCP、鉴权与审计 |
| LingoFuse | 跨语言 IPC 传输、JSON Call 与统一错误信封 |
| 本包 | TypeScript 客户端、协议类型与互通探针 |

---

## 统一协议

- 默认端点：`ipc:z_agenthub`
- 目标应用：`ZAgentHub`
- 传输：LingoFuse JSON Call
- 成功信封：`{"ok":true,"status":200,"data":{...}}`
- 失败信封：`{"ok":false,"status":<code>,"error":"...","data":{...}}`
- 鉴权：服务端启用鉴权时，请求 JSON 增加 `token` 字段
- 默认能力：22 个 JSON API，覆盖发现、会话、任务与编排

`service_info` 直接返回服务信息；其余业务接口返回统一信封。客户端先调用 `service_info`、`health`、`manifest`，再创建会话或提交任务。

### 客户端 API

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
const reply = client.chat("总结当前任务", { sessionId: session.id });
client.deleteSession(session.id);
client.close();
```

- `connect()` / `close()`：初始化与清理 LingoFuse IPC 连接
- `call(apiName, payload)`：通用原始调用，返回完整信封
- `serviceInfo()` / `health()` / `manifest()` / `tools()`：能力发现
- `createSession(title?, agent?)`：创建会话
- `listSessions(limit?)` / `getSession(id)` / `deleteSession(id)`：会话管理
- `chat(message, options?)`：发送消息，返回 `{ taskId, task, answer, sessionId }`

全部 22 个 API 都可以通过 `call(apiName, payload)` 调用。

---

## 快速开始

### 1. 启动 Z-AgentHub LingoFuse 服务端

按 [Z-AgentHub 客户端接入文档](https://github.com/PassByYou888/Z-AgentHub/blob/main/docs/CLIENT_INTEGRATION.md) 启动服务端，默认监听 `ipc:z_agenthub`。

### 2. 环境要求

- Node.js 18+
- npm 依赖 `lingofuse-ts`（`npm install` 自动安装）
- `LingoFuse64.dll` / `liblingofuse.so` / `liblingofuse.dylib` 位于加载器搜索路径

### 3. 安装、构建与测试

```powershell
npm install
npm run build
npm test
```

### 4. 运行互通探针

```powershell
npm run probe
```

也可以传参：`node dist/probe.js --endpoint ipc:z_agenthub --app ZAgentHub --timeout 10000 --chat "Hello"`。

环境变量：`Z_AGENTHUB_ENDPOINT`、`Z_AGENTHUB_APP`、`Z_AGENTHUB_TOKEN`、`Z_AGENTHUB_SESSION`。

成功时输出单行 JSON，包含 `service`、`version`、`apis_count`、`health_ok`、`tools_count`、`session_ok`、`list_contains_session`、`roundtrip`、`session_deleted` 等字段。

---

## 仓库结构

| 路径 | 说明 |
| --- | --- |
| `src/client.ts` | Z-AgentHub TypeScript 客户端 |
| `src/index.ts` | 公共导出 |
| `src/probe.ts` | 统一协议互通探针 |
| `tests/protocol.test.mjs` | 协议与客户端单元测试 |
| `package.json` / `tsconfig.json` | 包与构建配置 |

---

## 跨语言互通

Pascal、C++、C#、TypeScript 客户端共享同一个端点、应用名与 JSON 契约：

- [LingoFuse-pasAgent](https://github.com/PassByYou888/LingoFuse-pasAgent)（Pascal v1）
- [LingoFuse-pasAgent-v3](https://github.com/PassByYou888/LingoFuse-pasAgent-v3)（Pascal v3）
- [LingoFuse-cppAgent](https://github.com/PassByYou888/LingoFuse-cppAgent)（C++）
- [LingoFuse-csharpAgent](https://github.com/PassByYou888/LingoFuse-csharpAgent)（C#）
- [LingoFuse-tsAgent](https://github.com/PassByYou888/LingoFuse-tsAgent)（TypeScript，本仓库）

任一语言客户端创建的会话与任务都保存在同一个 Z-AgentHub 实例中，可被其他语言客户端读取或继续。

---

## 边界

- 本包不包含模型推理、Agent 主循环、Provider 网关、会话存储、任务编排或 MCP 服务端实现，这些由 Z-AgentHub 负责。
- 服务端能力以 `manifest` 实时响应为准。
- `lingofuse-ts` 是底层 LingoFuse 绑定，本包在其上实现 Z-AgentHub 协议客户端。

## 许可证

MIT，见 [LICENSE](LICENSE)。
