# local-agent-hub

纯本机 / 纯内网的多 Agent 协同底座（零公网暴露、零外网中转）：
- **守护进程（`daemon.ts`）**：死守 `127.0.0.1:4399`，基于 Node 24 内置 `node:sqlite` 管理状态与会话续聊。
- **统一适配器层（`src/adapters/`）**：已内置 `claude`、`trae-cli`（ACP）、`agy`、`codex` 四个适配器。
- **硬性并发隔离（`worktree.ts`）**：`mode: "write"` 自动创建独立 `git worktree` 和分支，绝不污染主目录。
- **极薄 MCP 桥接（`mcp-bridge.ts`）**：暴露 5 个工具给主 Agent（如 `agy`），实现多 Agent 编排。

## 快速启动

```powershell
# 1. 编译
npm run build

# 2. 启动本地守护进程（只监听 127.0.0.1:4399）
npm run daemon
```

## 挂载到主 Agent（例如 `agy`）

在你的主 CLI MCP 配置中加入：

```json
{
  "mcpServers": {
    "local-agent-hub": {
      "command": "node",
      "args": ["D:/CAE-master/agent-hub/dist/mcp-bridge.js"]
    }
  }
}
```

## 常用环境变量（按需配置）

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `AGENT_HUB_PORT` | `4399` | 本地回环端口（固定绑定 `127.0.0.1`） |
| `AGENT_HUB_MAX_CONCURRENCY` | `6` | 最大并发子 Agent 数 |
| `CLAUDE_CLI_CMD` | `claude` | Claude Code CLI 路径 |
| `TRAE_CLI_CMD` | `trae-cli` | TRAE CLI 路径 |
| `TRAE_CLI_ACP_ARGS` | `acp` | TRAE CLI 启动 ACP 的参数 |
| `AGY_CLI_CMD` | `agy` | Antigravity CLI 路径 |
| `CODEX_CLI_CMD` | `codex` | Codex CLI 路径 |
| `CODEX_DEFAULT_MODEL` | `gpt-6-luna` | Codex 默认模型 |
