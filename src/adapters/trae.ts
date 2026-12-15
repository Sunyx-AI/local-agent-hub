import type { AdapterRunParams, AdapterRunResult, ProviderAdapter } from '../types.js';
import { createLineParser, spawnCli } from './utils.js';

/**
 * TRAE CLI Adapter via ACP (Agent Client Protocol — JSON-RPC 2.0 over stdio).
 * Override command/args via TRAE_CLI_CMD (default: "trae-cli") and TRAE_CLI_ACP_ARGS (default: "acp").
 */
export const traeAdapter: ProviderAdapter = {
  id: 'trae-cli',
  description: 'TRAE CLI (ACP) — 擅长快速编写业务代码、重构与补单元测试',

  run(params: AdapterRunParams): Promise<AdapterRunResult> {
    return new Promise((resolve, reject) => {
      const cmd = process.env.TRAE_CLI_CMD || 'trae-cli';
      const acpArgs = (process.env.TRAE_CLI_ACP_ARGS || 'acp').split(/\s+/).filter(Boolean);

      const child = spawnCli(cmd, acpArgs, params.cwd);
      params.onSpawn?.(child);

      let nextId = 1;
      const sendRpc = (method: string, rpcParams: Record<string, unknown>): number => {
        const id = nextId++;
        const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params: rpcParams }) + '\n';
        child.stdin?.write(payload, 'utf8');
        return id;
      };

      let initReqId = 0;
      let sessionReqId = 0;
      let setModelReqId = 0;
      let promptReqId = 0;
      let sessionId: string | null = params.sessionId ?? null;
      const chunks: string[] = [];
      let stderrText = '';
      let settled = false;

      const sendPrompt = () => {
        promptReqId = sendRpc('session/prompt', {
          sessionId,
          prompt: [{ type: 'text', text: params.prompt }],
        });
      };

      const maybeSetModelThenPrompt = () => {
        if (params.model && sessionId) {
          setModelReqId = sendRpc('session/set_model', {
            sessionId,
            modelId: params.model,
          });
        } else {
          sendPrompt();
        }
      };

      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        child.stdin?.end();
        try {
          child.kill();
        } catch {
          // ignore
        }
        if (err) {
          reject(err);
        } else {
          resolve({ output: chunks.join('').trim() || stderrText.trim(), sessionId });
        }
      };

      const onLine = createLineParser((line) => {
        try {
          const msg = JSON.parse(line) as Record<string, unknown>;

          // Handle streaming session/update notifications
          if (msg.method === 'session/update' && msg.params && typeof msg.params === 'object') {
            const p = msg.params as Record<string, unknown>;
            const update = p.update as Record<string, unknown> | undefined;
            const content = update?.content as Record<string, unknown> | undefined;
            if (content && typeof content.text === 'string') {
              chunks.push(content.text);
              params.onProgress?.(content.text);
            }
            return;
          }

          // Handle JSON-RPC responses
          if (typeof msg.id === 'number') {
            if (msg.error) {
              // If session/set_model is unsupported by a specific ACP version, continue with default model
              if (msg.id === setModelReqId) {
                sendPrompt();
                return;
              }
              finish(new Error(`trae-cli ACP error: ${JSON.stringify(msg.error)}`));
              return;
            }
            const result = (msg.result ?? {}) as Record<string, unknown>;

            if (msg.id === initReqId) {
              if (sessionId) {
                maybeSetModelThenPrompt();
              } else {
                sessionReqId = sendRpc('session/new', {
                  cwd: params.cwd,
                  mcpServers: [],
                });
              }
            } else if (msg.id === sessionReqId) {
              if (typeof result.sessionId === 'string') {
                sessionId = result.sessionId;
                params.onSessionId?.(sessionId);
              }
              maybeSetModelThenPrompt();
            } else if (msg.id === setModelReqId) {
              sendPrompt();
            } else if (msg.id === promptReqId) {
              finish();
            }
          }
        } catch {
          // Ignore non-JSON lines
        }
      });

      child.stdout?.on('data', onLine);
      child.stderr?.on('data', (d: Buffer) => {
        stderrText += d.toString();
      });
      child.on('error', (err) => finish(err));
      child.on('close', (code) => {
        if (!settled) {
          if (code !== 0 && chunks.length === 0) {
            finish(new Error(`trae-cli exited with code ${code}: ${stderrText.trim()}`));
          } else {
            finish();
          }
        }
      });

      // Kick off ACP handshake
      initReqId = sendRpc('initialize', {
        protocolVersion: 1,
        clientInfo: { name: 'local-agent-hub', version: '0.1.0' },
      });
    });
  },
};
