import type { AdapterRunParams, AdapterRunResult, ProviderAdapter } from '../types.js';
import { assertSafeCliArg, createLineParser, spawnCli } from './utils.js';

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
                params.onProgress?.(`▶ 执行命令: ${item.command}`);
              } else if (item.type === 'mcp_tool_call' && typeof item.tool === 'string') {
                params.onProgress?.(`🔧 调用 MCP 工具: ${item.tool}`);
              } else if (item.type === 'reasoning') {
                params.onProgress?.('💭 正在推理分析...');
              }
            } else if (evt.type === 'item.completed') {
              if (item.type === 'agent_message' && typeof item.text === 'string') {
                agentMessages.push(item.text);
                params.onProgress?.(`💬 输出回复 (${item.text.length} 字)`);
              } else if (item.type === 'command_execution' && typeof item.command === 'string') {
                const exit = typeof item.exit_code === 'number' ? ` (exit ${item.exit_code})` : '';
                params.onProgress?.(`✓ 命令完成${exit}: ${item.command}`);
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
