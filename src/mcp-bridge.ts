#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DAEMON_URL = process.env.AGENT_HUB_URL || 'http://127.0.0.1:4399';
const DATA_DIR = process.env.AGENT_HUB_DATA_DIR || path.join(os.homedir(), '.local-agent-hub');
const TOKEN_PATH = path.join(DATA_DIR, 'auth.token');

// Strictly enforce local loopback HTTP only (no remote escape hatch)
function assertSafeDaemonUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  const loopbackHosts = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
  if (parsed.protocol !== 'http:' || !loopbackHosts.has(parsed.hostname.toLowerCase())) {
    throw new Error(
      `Refusing non-loopback AGENT_HUB_URL (${rawUrl}). Only http://127.0.0.1 or http://localhost is permitted.`,
    );
  }
  return parsed;
}

const SAFE_DAEMON_URL = assertSafeDaemonUrl(DAEMON_URL);

function readAuthToken(): string {
  try {
    return fs.existsSync(TOKEN_PATH) ? fs.readFileSync(TOKEN_PATH, 'utf8').trim() : '';
  } catch {
    return '';
  }
}

async function isDaemonHealthy(): Promise<boolean> {
  try {
    const res = await fetch(`${DAEMON_URL}/health`, { signal: AbortSignal.timeout(1000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureDaemonRunning(): Promise<void> {
  if (await isDaemonHealthy()) return;

  const isLocal = SAFE_DAEMON_URL.hostname === '127.0.0.1' || SAFE_DAEMON_URL.hostname === 'localhost';
  if (!isLocal) {
    throw new Error(`Daemon at ${DAEMON_URL} is unreachable and cannot be auto-started remotely.`);
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const logPath = path.join(DATA_DIR, 'daemon.log');
  const logFd = fs.openSync(logPath, 'a');

  const daemonEntry = path.join(__dirname, 'daemon.js');
  const child = spawn(process.execPath, [daemonEntry], {
    detached: true,
    windowsHide: true,
    stdio: ['ignore', logFd, logFd],
    env: {
      ...process.env,
      AGENT_HUB_PORT: SAFE_DAEMON_URL.port || '4399',
    },
  });
  child.unref();
  fs.closeSync(logFd);

  // Wait up to 6 seconds for daemon to become healthy
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (await isDaemonHealthy()) return;
  }

  throw new Error(
    `Auto-started local-agent-hub daemon, but ${DAEMON_URL} did not become ready. Check logs at ${logPath}.`,
  );
}

async function callDaemon(endpoint: string, init?: RequestInit): Promise<unknown> {
  const doFetch = () => {
    const token = readAuthToken();
    return fetch(`${DAEMON_URL}${endpoint}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Hub-Token': token } : {}),
        ...(init?.headers ?? {}),
      },
    });
  };

  let res: Response;
  try {
    res = await doFetch();
  } catch {
    // Auto-start daemon on first connection failure, then retry once
    await ensureDaemonRunning();
    res = await doFetch();
  }

  // If daemon rotated auth.token after restart, re-read auth.token and retry once
  if (res.status === 401) {
    await new Promise((r) => setTimeout(r, 150));
    res = await doFetch();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Daemon error (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

const server = new McpServer({
  name: 'local-agent-hub',
  version: '0.1.0',
});

server.tool(
  'create_agent',
  'Create and start a local subagent via the 127.0.0.1 daemon. Providers: claude (architecture/review/debugging), trae-cli (coding/refactoring/tests), codex (sandboxed coding/review), agy (general). Write mode automatically creates an isolated git worktree branch.',
  {
    title: z.string().min(1).max(80).describe('Short task title for the subagent'),
    provider: z.enum(['claude', 'trae-cli', 'agy', 'codex']).describe('Which local CLI provider to run'),
    cwd: z.string().min(1).describe('Absolute path to the target project directory'),
    mode: z
      .enum(['readonly', 'write'])
      .default('readonly')
      .describe('readonly for analysis/review; write for code edits (isolated in a git worktree)'),
    prompt: z.string().min(1).describe('Initial task prompt for the subagent'),
    model: z.string().optional().describe('Optional model override'),
    effort: z.string().optional().describe('Optional thinking/reasoning effort override (e.g. low, medium, high, xhigh)'),
    sender: z.string().optional().describe('Optional caller/leader name shown in dashboard (e.g. "Antigravity Leader")'),
    allowInPlace: z
      .boolean()
      .optional()
      .describe('Only set true if cwd is not a git repo and in-place write is explicitly intended'),
  },
  async (args) => {
    const data = await callDaemon('/agents', {
      method: 'POST',
      body: JSON.stringify({ ...args, sender: args.sender || '主 Agent (MCP)' }),
    });
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  },
);

server.tool(
  'send_agent_prompt',
  'Send a follow-up prompt to an existing subagent, preserving its session context.',
  {
    agentId: z.string().min(1).describe('The agent ID returned by create_agent'),
    prompt: z.string().min(1).describe('Follow-up instruction or review feedback'),
    sender: z.string().optional().describe('Optional caller/leader name shown in dashboard'),
  },
  async ({ agentId, prompt, sender }) => {
    const data = await callDaemon(`/agents/${encodeURIComponent(agentId)}/prompt`, {
      method: 'POST',
      body: JSON.stringify({ prompt, sender: sender || '主 Agent (MCP)' }),
    });
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  },
);

server.tool(
  'get_agent_result',
  'Get status and latest output of a subagent. Set wait=true to block until the current turn finishes (up to timeoutMs).',
  {
    agentId: z.string().min(1).describe('The agent ID'),
    wait: z.boolean().default(true).describe('Wait until the agent finishes its current turn'),
    timeoutMs: z.number().int().min(1000).max(300000).default(120000).describe('Max wait time in ms'),
  },
  async ({ agentId, wait, timeoutMs }) => {
    const qs = `?wait=${wait ? 'true' : 'false'}&timeoutMs=${timeoutMs}`;
    const data = await callDaemon(`/agents/${encodeURIComponent(agentId)}${qs}`);
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  },
);

server.tool(
  'list_agents',
  'List all subagents managed by the local daemon, including their provider, branch, and status.',
  {},
  async () => {
    const data = await callDaemon('/agents');
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  },
);

server.tool(
  'kill_agent',
  'Cancel a running subagent and optionally delete it and clean up its git worktree.',
  {
    agentId: z.string().min(1).describe('The agent ID'),
    remove: z.boolean().default(false).describe('If true, delete the agent record from SQLite'),
    cleanupWorktree: z
      .boolean()
      .default(false)
      .describe('If true (with remove=true), remove the isolated git worktree'),
  },
  async ({ agentId, remove, cleanupWorktree }) => {
    const data = remove
      ? await callDaemon(
          `/agents/${encodeURIComponent(agentId)}?cleanupWorktree=${cleanupWorktree ? 'true' : 'false'}`,
          { method: 'DELETE' },
        )
      : await callDaemon(`/agents/${encodeURIComponent(agentId)}/cancel`, { method: 'POST' });
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  },
);

server.tool(
  'get_provider_models',
  'Inspect the persistent default model overrides configured in local-agent-hub (~/.local-agent-hub/config.json). This is completely isolated from each CLI native config (e.g. ~/.claude/settings.json).',
  {},
  async () => {
    const data = await callDaemon('/providers');
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  },
);

server.tool(
  'set_provider_model',
  'Persistently set or clear the default model used by local-agent-hub for a specific provider. Stored in ~/.local-agent-hub/config.json so it never modifies or interferes with native CLI configs like Claude Code. Takes effect immediately without restart.',
  {
    provider: z.enum(['claude', 'trae-cli', 'agy', 'codex']).describe('Provider to configure'),
    model: z
      .string()
      .nullable()
      .optional()
      .describe('Model ID to persist for this provider. Pass empty string or null to clear override and fall back to the CLI native default.'),
    effort: z
      .string()
      .nullable()
      .optional()
      .describe('Optional thinking/reasoning effort to persist (e.g. low, medium, high, xhigh). Pass empty string or null to clear.'),
  },
  async ({ provider, model, effort }) => {
    const body: Record<string, unknown> = { provider, model: model ?? null };
    if (effort !== undefined) body.effort = effort;
    const data = await callDaemon('/config/model', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    return {
      content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
