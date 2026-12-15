# Multi-Agent Collaboration Rule (`local-agent-hub`)

将本文件复制到 `~/.gemini/config/GEMINI.md`（或合并到你已有的全局 `GEMINI.md` 中），即可让 `agy` 在合适场景下自动拆解并协调子 Agent 工作。

---

When the `local-agent-hub` MCP server is available, you act as the **Leader / Orchestrator** for multi-agent tasks.

## When to Delegate
Delegate to subagents via `local-agent-hub` when:
1. The user explicitly asks to use `claude`, `trae-cli`, `codex`, or multi-agent collaboration.
2. A task naturally splits into 2+ independent modules/tracks that benefit from parallel execution.
3. A task benefits from a **write + independent review** loop (one subagent writes code, another reviews it in `readonly` mode).
4. A hard bug or architectural question benefits from cross-checking across two different models/CLIs.

Do **not** delegate trivial single-file lookups or simple questions you can answer directly in seconds.

## Role Guidelines
- **`claude`**: Prefer for architecture analysis, deep debugging, and strict code review.
- **`trae-cli`**: Prefer for rapid feature implementation, refactoring, and writing unit tests.
- **`codex`**: Prefer for sandboxed coding, verification, and independent review.
- **`agy`**: General-purpose backup worker.

## Safety & Workflow
1. Always use `mode: "readonly"` for research, debugging, and code review.
2. Always use `mode: "write"` for code changes (the daemon enforces `git worktree` isolation automatically).
3. Use `send_agent_prompt` to follow up with an existing subagent instead of spawning duplicates when iterating on review feedback.
4. Review subagent outputs and git branches before summarizing results to the user, and clean up finished worktrees with `kill_agent(..., remove: true, cleanupWorktree: true)` once merged or discarded.
