# local-agent-hub

纯本机 / 纯内网的多 Agent 协同底座（零公网暴露、零外网中转）：
- **守护进程（`agent-hub-daemon`）**：死守 `127.0.0.1:4399`，基于 Node 24 内置 `node:sqlite` 管理状态与会话续聊（默认数据目录 `~/.local-agent-hub`）。
- **统一适配器层（`src/adapters/`）**：已内置 `claude`、`trae-cli`（ACP）、`agy`、`codex` 四个适配器。
- **硬性并发隔离（`worktree.ts`）**：`mode: "write"` 自动创建独立 `git worktree` 和分支，绝不污染主目录。
- **极薄 MCP 桥接（`agent-hub-mcp`）**：暴露 5 个工具给主 Agent（如 `agy`），实现多 Agent 编排。

## 快速安装（Windows / macOS / Linux 通用，需要 Node.js 24+）

```bash
# 1. 安装依赖并编译
npm install
npm run build

# 2. 注册全局命令（agent-hub-daemon / agent-hub-mcp）
npm link
```

## 守护进程管理与本地单页看板

平时**不需要手动开黑框**：当主 Agent 第一次调用 MCP 工具时，`agent-hub-mcp` 会自动在后台静默拉起守护进程（日志写入 `~/.local-agent-hub/daemon.log`）。

- **本地可视化看板（纯离线，零外网资源）**：运行 **`agent-hub-daemon open`** 一键带本机随机令牌免密打开看板（`http://127.0.0.1:4399/`），支持查看状态、对话记录、持久化执行过程日志、在线改模型、发送追问、一键中止/清理 Worktree 或关闭守护进程。
- **全局协作规则模板**：将 [docs/global-rule.GEMINI.md](./docs/global-rule.GEMINI.md) 复制到 `~/.gemini/config/GEMINI.md`，即可让 `agy` 自动判断何时拆分任务给子 Agent。

如需手动查看状态或关闭：

```powershell
# 一键带本地令牌打开看板
agent-hub-daemon open

# 查看守护进程状态与 PID
agent-hub-daemon status

# 实时跟踪某个子 Agent 的执行过程
agent-hub-daemon watch <agentId>

# 一键优雅关闭（自动停掉正在跑的子 Agent 并清理 PID/Token）
agent-hub-daemon stop

# 如需在前台直接看实时日志
agent-hub-daemon
```

## 独立持久化模型配置（与各 CLI 原生配置互不干扰）

所有通过 `local-agent-hub` 设置的默认模型均独立保存在 `~/.local-agent-hub/config.json`，**绝不会修改 `~/.claude/settings.json` 或其他 CLI 自己的配置**，且**热生效、无需重启守护进程**。

- **在对话中直接通过 MCP 修改**：
  - `set_provider_model(provider, model)`（如把 `claude` 设为 `deepseek-v4-flash`；传空字符串则清空覆盖，恢复跟随原生 CLI 默认）
  - `get_provider_models()`（查看各 provider 当前持久化配置）
- **或通过命令行修改**：
  ```powershell
  agent-hub-daemon set-model claude deepseek-v4-flash
  agent-hub-daemon get-models
  # 清空覆盖，恢复跟随原生 CLI 默认：
  agent-hub-daemon set-model claude
  ```
- **生效优先级**：单次 `create_agent(..., model)` > `~/.local-agent-hub/config.json` > 各 CLI 自身默认配置。

## 挂载到主 Agent（例如 `agy`）

在 `~/.gemini/config/mcp_config.json`（或任意支持 MCP 的主 CLI 配置）中加入：

```json
{
  "mcpServers": {
    "local-agent-hub": {
      "command": "agent-hub-mcp"
    }
  }
}
```

## 常用环境变量（按需配置）

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `AGENT_HUB_PORT` | `4399` | 本地回环端口（固定绑定 `127.0.0.1`） |
| `AGENT_HUB_URL` | `http://127.0.0.1:4399` | MCP 桥接连接的守护进程地址 |
| `AGENT_HUB_DATA_DIR` | `~/.local-agent-hub` | SQLite 数据库与 worktree 存放目录 |
| `AGENT_HUB_MAX_CONCURRENCY` | `6` | 最大并发子 Agent 数 |
| `CLAUDE_CLI_CMD` | `claude` | Claude Code CLI 路径 |
| `TRAE_CLI_CMD` | `trae-cli` | TRAE CLI 路径 |
| `TRAE_CLI_ACP_ARGS` | `acp` | TRAE CLI 启动 ACP 的参数 |
| `AGY_CLI_CMD` | `agy` | Antigravity CLI 路径 |
| `CODEX_CLI_CMD` | `codex` | Codex CLI 路径 |
| `CODEX_DEFAULT_MODEL` | `gpt-6-luna` | Codex 默认模型 |
