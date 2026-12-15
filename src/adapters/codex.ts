import type { AdapterRunParams, AdapterRunResult, ProviderAdapter } from '../types.js';
import { assertSafeCliArg, createLineParser, spawnCli } from './utils.js';

function summarizeCommand(raw: string): string {
  let s = raw.trim();
  // Strip Windows PowerShell / cmd.exe and macOS/Linux bash/zsh shell wrappers
  s = s.replace(/^["']?(?:[A-Za-z]:\\.*?\\)?(?:powershell(?:\.exe)?|pwsh(?:\.exe)?)["']?\s+(?:-NoProfile\s+)?-Command\s+/i, '');
  s = s.replace(/^["']?(?:cmd(?:\.exe)?)["']?\s+\/c\s+/i, '');
  s = s.replace(/^["']?(?:\/bin\/)?(?:zsh|bash|sh)["']?\s+-[a-z]*c\s+/i, '');
  // Strip wrapping single or double quotes
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/\s+/g, ' ');

  // Extract human-readable intent for common read/search/git commands
  const fileMatches = Array.from(s.matchAll(/['"`]?([a-zA-Z0-9_./-]+\.(?:ts|tsx|js|mjs|json|md|py|toml|ya?ml))['"`]?/g))
    .map((m) => m[1]);
  const uniqFiles = [...new Set(fileMatches)].slice(0, 4);

  if (/\b(Get-Content|cat|head|tail|sed|type)\b/i.test(s) && uniqFiles.length > 0) {
    return `📖 读取文件: ${uniqFiles.join(', ')}${fileMatches.length > 4 ? ' ...' : ''}`;
  }
  if (/\b(rg|Select-String|grep)\b/i.test(s)) {
    const short = s.length > 88 ? s.slice(0, 88) + '…' : s;
    return `🔍 搜索代码: ${short}`;
  }
  if (/^\s*git\s+/i.test(s)) {
    const short = s.length > 88 ? s.slice(0, 88) + '…' : s;
    return `🌿 Git: ${short}`;
  }
  return `▶ ${s.length > 96 ? s.slice(0, 96) + '…' : s}`;
}

export const codexAdapter: ProviderAdapter = {
  id: 'codex',
  description: 'OpenAI Codex CLI — 支持沙箱隔离的代码分析、编写与审查',

  run(params: AdapterRunParams): Promise<AdapterRunResult> {
    return new Promise((resolve, reject) => {
      const cmd = process.env.CODEX_CLI_CMD || 'codex';
      const defaultModel = process.env.CODEX_DEFAULT_MODEL || 'gpt-6-luna';
      const model = assertSafeCliArg('model', params.model || defaultModel);
      const sandbox = params.mode === 'readonly' ? 'read-only' : 'workspace-write';

      const effortArgs = params.effort
        ? ['-c', `model_reasoning_effort=${assertSafeCliArg('effort', params.effort)}`]
        : [];

      const args: string[] = params.sessionId
        ? [
            'exec',
            'resume',
            assertSafeCliArg('sessionId', params.sessionId),
            '--json',
            '--skip-git-repo-check',
            '-m',
            model,
            ...effortArgs,
            '-',
          ]
        : [
            'exec',
            '--json',
            '--skip-git-repo-check',
            '--sandbox',
            sandbox,
            '-m',
            model,
            ...effortArgs,
            '-',
          ];

      const child = spawnCli(cmd, args, params.cwd);
      params.onSpawn?.(child);

      // Write UTF-8 prompt to stdin and close stdin cleanly
      child.stdin?.write(params.prompt, 'utf8');
      child.stdin?.end();

      let sessionId: string | null = params.sessionId ?? null;
      const agentMessages: string[] = [];
      let stderrText = '';

      const onLine = createLineParser((line) => {
        try {
          const evt = JSON.parse(line) as Record<string, unknown>;
          if (typeof evt.thread_id === 'string' && evt.thread_id) {
            sessionId = evt.thread_id;
            params.onSessionId?.(sessionId);
          }
          if (evt.item && typeof evt.item === 'object') {
            const item = evt.item as Record<string, unknown>;
            if (evt.type === 'item.started') {
              if (item.type === 'command_execution' && typeof item.command === 'string') {
                params.onProgress?.(summarizeCommand(item.command));
              } else if (item.type === 'mcp_tool_call' && typeof item.tool === 'string') {
                params.onProgress?.(`🔧 调用 MCP 工具: ${item.tool}`);
              } else if (item.type === 'reasoning') {
                params.onProgress?.('💭 正在推理分析...');
              }
            } else if (evt.type === 'item.completed') {
              if (item.type === 'agent_message' && typeof item.text === 'string') {
                agentMessages.push(item.text);
                const clean = item.text.replace(/\s+/g, ' ').trim();
                const preview = clean.length > 300 ? `${clean.slice(0, 300)}…` : clean;
                params.onProgress?.(`💬 ${preview}`);
              } else if (item.type === 'command_execution') {
                const exit = typeof item.exit_code === 'number' ? item.exit_code : 0;
                params.onProgress?.(exit === 0 ? '✓ 命令完成 (exit 0)' : `⚠ 命令退出 (exit ${exit})`);
              } else if (item.type === 'file_change') {
                params.onProgress?.('✎ 已修改工作区文件');
              }
            }
          }
        } catch {
          // Ignore non-JSON banner lines
        }
      });

      child.stdout?.on('data', onLine);
      child.stderr?.on('data', (d: Buffer) => {
        stderrText += d.toString();
      });

      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        const output = agentMessages.join('\n\n').trim();
        if (code !== 0 && !output) {
          reject(new Error(`codex exited with code ${code}: ${stderrText.trim()}`));
          return;
        }
        resolve({ output: output || stderrText.trim(), sessionId });
      });
    });
  },
};
