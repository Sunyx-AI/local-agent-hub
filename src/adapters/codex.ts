import type { AdapterRunParams, AdapterRunResult, ProviderAdapter } from '../types.js';
import { createLineParser, spawnCli } from './utils.js';

export const codexAdapter: ProviderAdapter = {
  id: 'codex',
  description: 'OpenAI Codex CLI — 支持沙箱隔离的代码分析、编写与审查',

  run(params: AdapterRunParams): Promise<AdapterRunResult> {
    return new Promise((resolve, reject) => {
      const cmd = process.env.CODEX_CLI_CMD || 'codex';
      const defaultModel = process.env.CODEX_DEFAULT_MODEL || 'gpt-6-luna';
      const model = params.model || defaultModel;
      const sandbox = params.mode === 'readonly' ? 'read-only' : 'workspace-write';

      const args: string[] = params.sessionId
        ? [
            'exec',
            'resume',
            params.sessionId,
            '--json',
            '--skip-git-repo-check',
            '-m',
            model,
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
          if (evt.type === 'item.completed' && evt.item && typeof evt.item === 'object') {
            const item = evt.item as Record<string, unknown>;
            if (item.type === 'agent_message' && typeof item.text === 'string') {
              agentMessages.push(item.text);
              params.onProgress?.(item.text);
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
