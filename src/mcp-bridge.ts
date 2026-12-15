#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const DAEMON_URL = process.env.AGENT_HUB_URL || 'http://127.0.0.1:4399';

async function callDaemon(path: string, init?: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${DAEMON_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Cannot connect to local-agent-hub daemon at ${DAEMON_URL} (${msg}). Start it first with: npm run daemon`,
    );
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
    allowInPlace: z
      .boolean()
      .optional()
      .describe('Only set true if cwd is not a git repo and in-place write is explicitly intended'),
  },
  async (args) => {
    const data = await callDaemon('/agents', {
      method: 'POST',
      body: JSON.stringify(args),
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
  },
  async ({ agentId, prompt }) => {
    const data = await callDaemon(`/agents/${encodeURIComponent(agentId)}/prompt`, {
      method: 'POST',
      body: JSON.stringify({ prompt }),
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

const transport = new StdioServerTransport();
await server.connect(transport);
