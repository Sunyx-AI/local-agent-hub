import type { AdapterRunParams, AdapterRunResult, ProviderAdapter } from '../types.js';
import { assertSafeCliArg, createLineParser, extractTextFromJsonEvent, spawnCli } from './utils.js';

export const agyAdapter: ProviderAdapter = {
  id: 'agy',
  description: 'Antigravity CLI — 支持代码分析、任务编排与工程修改',

  run(params: AdapterRunParams): Promise<AdapterRunResult> {
    return new Promise((resolve, reject) => {
      const cmd = process.env.AGY_CLI_CMD || 'agy';
      const args: string[] = [
        '-p',
        '--output-format',
        'stream-json',
        '--mode',
        params.mode === 'readonly' ? 'plan' : 'accept-edits',
      ];

      if (params.model) {
        args.push('--model', assertSafeCliArg('model', params.model));
      }
      if (params.effort) {
        args.push('--effort', assertSafeCliArg('effort', params.effort));
      }
      if (params.sessionId) {
        args.push('--resume', assertSafeCliArg('sessionId', params.sessionId));
      }

      const child = spawnCli(cmd, args, params.cwd);
      params.onSpawn?.(child);
      // Pass prompt via stdin to avoid Windows shell metacharacter injection or cmd length limits
      child.stdin?.write(params.prompt, 'utf8');
      child.stdin?.end();

      let sessionId: string | null = params.sessionId ?? null;
      let finalResult = '';
      const chunks: string[] = [];
      let stderrText = '';

      const onLine = createLineParser((line) => {
        try {
          const evt = JSON.parse(line) as Record<string, unknown>;
          const sid =
            (typeof evt.session_id === 'string' && evt.session_id) ||
            (typeof evt.conversation_id === 'string' && evt.conversation_id) ||
            null;
          if (sid) {
            sessionId = sid;
            params.onSessionId?.(sid);
          }
          if (evt.type === 'result' && typeof evt.result === 'string') {
            finalResult = evt.result;
            params.onProgress?.('✓ 任务执行完成');
          } else {
            const message = evt.message as Record<string, unknown> | undefined;
            if (message && Array.isArray(message.content)) {
              for (const block of message.content) {
                if (block && typeof block === 'object' && (block as { type?: string }).type === 'tool_use') {
                  const name = (block as { name?: string }).name || 'tool';
                  params.onProgress?.(`🔧 调用工具: ${name}`);
                }
              }
            }
            const text = extractTextFromJsonEvent(evt);
            if (text) {
              chunks.push(text);
              const clean = text.replace(/\s+/g, ' ').trim();
              params.onProgress?.(`💬 ${clean.length > 300 ? clean.slice(0, 300) + '…' : clean}`);
            }
          }
        } catch {
          chunks.push(line);
          params.onProgress?.(line);
        }
      });

      child.stdout?.on('data', onLine);
      child.stderr?.on('data', (d: Buffer) => {
        stderrText += d.toString();
      });

      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        const output = (finalResult || chunks.join('\n')).trim();
        if (code !== 0 && !output) {
          reject(new Error(`agy exited with code ${code}: ${stderrText.trim()}`));
          return;
        }
        resolve({ output: output || stderrText.trim(), sessionId });
      });
    });
  },
};
