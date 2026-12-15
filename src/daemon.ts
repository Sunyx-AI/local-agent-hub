#!/usr/bin/env node
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import { z } from 'zod';
import { ADAPTERS, getAdapter } from './adapters/index.js';
import { killProcessTree } from './adapters/utils.js';
import { HubConfigStore } from './config.js';
import { discoverProvider } from './discovery.js';
import { HubStore } from './store.js';
import type { AgentRecord, ProviderId } from './types.js';
import { DASHBOARD_HTML } from './ui.js';
import { createIsolatedWorktree, removeIsolatedWorktree } from './worktree.js';

const DATA_DIR = process.env.AGENT_HUB_DATA_DIR || path.join(os.homedir(), '.local-agent-hub');
const DB_PATH = path.join(DATA_DIR, 'hub.db');
const PID_PATH = path.join(DATA_DIR, 'daemon.pid');
const TOKEN_PATH = path.join(DATA_DIR, 'auth.token');
const WORKTREE_ROOT = path.join(DATA_DIR, 'worktrees');
const configStore = new HubConfigStore(DATA_DIR);

// Security baseline: ALWAYS bind strictly to 127.0.0.1 (loopback only, never 0.0.0.0)
const HOST = '127.0.0.1';
const PORT = Number(process.env.AGENT_HUB_PORT || 4399);
const MAX_CONCURRENCY = Number(process.env.AGENT_HUB_MAX_CONCURRENCY || 6);
const ALLOWED_ROOTS = (process.env.AGENT_HUB_ALLOWED_ROOTS || '')
  .split(/[;,]/)
  .map((s) => s.trim())
  .filter(Boolean)
  .map((p) => path.resolve(p));

function readLocalToken(): string {
  try {
    return fs.existsSync(TOKEN_PATH) ? fs.readFileSync(TOKEN_PATH, 'utf8').trim() : '';
  } catch {
    return '';
  }
}

function isPathAllowed(targetPath: string): boolean {
  if (ALLOWED_ROOTS.length === 0) return true;
  const resolved = path.resolve(targetPath);
  return ALLOWED_ROOTS.some((root) => {
    const rel = path.relative(root, resolved);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  });
}

const cliSubcommand = process.argv[2];

if (cliSubcommand === 'status') {
  try {
    const res = await fetch(`http://${HOST}:${PORT}/health`);
    const data = await res.json();
    console.log('[local-agent-hub] Daemon is RUNNING:', JSON.stringify(data));
    process.exit(0);
  } catch {
    console.log(`[local-agent-hub] Daemon is STOPPED (http://${HOST}:${PORT} unreachable).`);
    process.exit(1);
  }
}

if (cliSubcommand === 'stop') {
  try {
    const token = readLocalToken();
    const res = await fetch(`http://${HOST}:${PORT}/shutdown`, {
      method: 'POST',
      headers: token ? { 'X-Hub-Token': token } : {},
    });
    if (res.ok) {
      console.log('[local-agent-hub] Daemon shutdown requested successfully.');
      process.exit(0);
    }
  } catch {
    // Fallback to PID file if HTTP is unresponsive
    if (fs.existsSync(PID_PATH)) {
      const pid = Number(fs.readFileSync(PID_PATH, 'utf8').trim());
      if (Number.isInteger(pid) && pid > 0) {
        try {
          process.kill(pid);
          fs.rmSync(PID_PATH, { force: true });
          console.log(`[local-agent-hub] Terminated daemon PID ${pid}.`);
          process.exit(0);
        } catch {
          // already dead
        }
      }
    }
  }
  console.log('[local-agent-hub] Daemon is not running.');
  process.exit(0);
}

if (cliSubcommand === 'get-models') {
  console.log(JSON.stringify({ configPath: configStore.getPath(), ...configStore.read() }, null, 2));
  process.exit(0);
}

if (cliSubcommand === 'set-model') {
  const provider = process.argv[3] as ProviderId | undefined;
  const model = process.argv[4] ?? '';
  const validProviders: ProviderId[] = ['claude', 'trae-cli', 'agy', 'codex'];
  if (!provider || !validProviders.includes(provider)) {
    console.error(`Usage: agent-hub-daemon set-model <${validProviders.join('|')}> [model-name]`);
    console.error('Omit [model-name] to clear override and follow the CLI default.');
    process.exit(1);
  }
  const updated = configStore.setDefaultModel(provider, model || null);
  console.log(JSON.stringify({ configPath: configStore.getPath(), ...updated }, null, 2));
  process.exit(0);
}

if (cliSubcommand === 'open') {
  const isUp = async (): Promise<boolean> => {
    try {
      const r = await fetch(`http://${HOST}:${PORT}/health`, { signal: AbortSignal.timeout(1000) });
      return r.ok;
    } catch {
      return false;
    }
  };

  if (!(await isUp())) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const logFd = fs.openSync(path.join(DATA_DIR, 'daemon.log'), 'a');
    const selfEntry = fileURLToPath(import.meta.url);
    const child = spawn(process.execPath, [selfEntry], {
      detached: true,
      windowsHide: true,
      stdio: ['ignore', logFd, logFd],
      env: process.env,
    });
    child.unref();
    fs.closeSync(logFd);
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 200));
      if (await isUp()) break;
    }
  }

  const token = readLocalToken();
  const url = token
    ? `http://${HOST}:${PORT}/#token=${encodeURIComponent(token)}`
    : `http://${HOST}:${PORT}/`;
  console.log(`[local-agent-hub] Daemon is ready. Opening dashboard: http://${HOST}:${PORT}/`);
  if (process.platform === 'win32') {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-Command', `Start-Process '${url.replace(/'/g, "''")}'`],
      () => process.exit(0),
    );
  } else if (process.platform === 'darwin') {
    execFile('open', [url], () => process.exit(0));
  } else {
    execFile('xdg-open', [url], () => process.exit(0));
  }
  await new Promise((r) => setTimeout(r, 1000));
  process.exit(0);
}

if (cliSubcommand === 'watch') {
  const targetId = process.argv[3];
  if (!targetId) {
    console.error('Usage: agent-hub-daemon watch <agentId>');
    process.exit(1);
  }
  let printed = 0;
  for (;;) {
    try {
      const token = readLocalToken();
      const res = await fetch(`http://${HOST}:${PORT}/agents/${encodeURIComponent(targetId)}`, {
        headers: token ? { 'X-Hub-Token': token } : {},
      });
      if (!res.ok) {
        console.error(`Agent ${targetId} not found.`);
        process.exit(1);
      }
      const data = (await res.json()) as {
        agent: AgentRecord;
        liveLogs?: Array<{ ts: string; text: string }>;
      };
      const logs = data.liveLogs ?? [];
      while (printed < logs.length) {
        const entry = logs[printed++];
        const localTime = new Date(entry.ts).toLocaleTimeString('zh-CN', { hour12: false });
        console.log(`[${localTime}] ${entry.text}`);
      }
      if (data.agent.status !== 'running') {
        console.log(`\n--- status: ${data.agent.status} ---`);
        if (data.agent.last_output) console.log(data.agent.last_output);
        if (data.agent.last_error) console.error(data.agent.last_error);
        process.exit(0);
      }
    } catch {
      console.error(`Daemon unreachable on http://${HOST}:${PORT}`);
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const store = new HubStore(DB_PATH);
const runningProcs = new Map<string, ChildProcess>();
const waiters = new Map<string, Array<() => void>>();

// Persistent local auth token: created once (mode 0600) and reused across restarts
// Delete ~/.local-agent-hub/auth.token manually anytime to rotate.
function loadOrCreateAuthToken(): string {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const existing = readLocalToken();
  if (existing.length >= 32) {
    return existing;
  }
  const fresh = crypto.randomBytes(24).toString('hex');
  fs.writeFileSync(TOKEN_PATH, fresh, { encoding: 'utf8', mode: 0o600 });
  return fresh;
}

const AUTH_TOKEN = loadOrCreateAuthToken();

function appendLiveLog(agentId: string, text: string): void {
  store.addActivityLog(agentId, text);
}

function notifyWaiters(agentId: string): void {
  const list = waiters.get(agentId);
  if (!list) return;
  waiters.delete(agentId);
  for (const resolve of list) {
    resolve();
  }
}

function waitForAgentCompletion(agentId: string, timeoutMs: number): Promise<void> {
  const current = store.getAgent(agentId);
  if (!current || current.status !== 'running') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const list = waiters.get(agentId);
      if (list) {
        const idx = list.indexOf(done);
        if (idx >= 0) list.splice(idx, 1);
      }
      resolve();
    }, timeoutMs);

    const done = () => {
      clearTimeout(timer);
      resolve();
    };

    const list = waiters.get(agentId) ?? [];
    list.push(done);
    waiters.set(agentId, list);
  });
}

function startAgentTurn(
  agent: AgentRecord,
  prompt: string,
  effortOverride?: string | null,
  sender?: string | null,
): void {
  const adapter = getAdapter(agent.provider);
  const effort = effortOverride !== undefined ? effortOverride : configStore.getDefaultEffort(agent.provider);
  const assistantLabel = `${agent.provider}${agent.model ? '/' + agent.model : ''}`;
  store.addMessage(agent.id, 'user', prompt, sender ?? '主 Agent');
  store.updateAgent(agent.id, { status: 'running', last_error: null });
  appendLiveLog(
    agent.id,
    `🚀 启动 ${assistantLabel} (${agent.mode}${effort ? ', effort=' + effort : ''})`,
  );

  void adapter
    .run({
      agentId: agent.id,
      cwd: agent.effective_cwd,
      mode: agent.mode,
      prompt,
      model: agent.model,
      effort,
      sessionId: agent.cli_session_id,
      onSpawn: (child) => {
        runningProcs.set(agent.id, child);
      },
      onSessionId: (sid) => {
        store.updateAgent(agent.id, { cli_session_id: sid });
      },
      onProgress: (chunk) => {
        appendLiveLog(agent.id, chunk);
      },
    })
    .then((result) => {
      runningProcs.delete(agent.id);
      const latest = store.getAgent(agent.id);
      if (!latest || latest.status === 'cancelled') {
        notifyWaiters(agent.id);
        return;
      }
      if (result.output) {
        store.addMessage(agent.id, 'assistant', result.output, assistantLabel);
      }
      store.updateAgent(agent.id, {
        status: 'done',
        cli_session_id: result.sessionId ?? latest.cli_session_id,
        last_output: result.output,
        last_error: null,
      });
      notifyWaiters(agent.id);
    })
    .catch((err: unknown) => {
      runningProcs.delete(agent.id);
      const latest = store.getAgent(agent.id);
      if (!latest || latest.status === 'cancelled') {
        notifyWaiters(agent.id);
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      store.addMessage(agent.id, 'system', `ERROR: ${message}`);
      store.updateAgent(agent.id, {
        status: 'error',
        last_error: message,
      });
      notifyWaiters(agent.id);
    });
}

const createAgentSchema = z.object({
  title: z.string().min(1).max(80).default('Subagent'),
  provider: z.enum(['claude', 'trae-cli', 'agy', 'codex']),
  model: z.string().min(1).optional(),
  effort: z.string().min(1).optional(),
  cwd: z.string().min(1),
  mode: z.enum(['readonly', 'write']).default('readonly'),
  prompt: z.string().min(1),
  sender: z.string().min(1).max(80).optional(),
  allowInPlace: z.boolean().default(false),
});

const sendPromptSchema = z.object({
  prompt: z.string().min(1),
  sender: z.string().min(1).max(80).optional(),
});

const app = Fastify({ logger: false });

const ALLOWED_HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const ALLOWED_ORIGINS = new Set([`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]);

app.addHook('onRequest', async (req, reply) => {
  // 1. Block DNS rebinding attacks: Host header must strictly match local loopback
  const host = (req.headers.host || '').toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return reply.code(403).send({ error: `Forbidden Host header: ${host}` });
  }

  // 2. Block cross-site CSRF on state-changing requests
  const method = req.method.toUpperCase();
  const origin = req.headers.origin;
  if (origin && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
    if (!ALLOWED_ORIGINS.has(origin.toLowerCase())) {
      return reply.code(403).send({ error: `Forbidden Origin header: ${origin}` });
    }
  }

  // 3. Require local random auth token for all API endpoints (except GET / and GET /health)
  const urlPath = req.url.split('?')[0];
  if (urlPath !== '/' && urlPath !== '/health') {
    const provided = req.headers['x-hub-token'];
    if (provided !== AUTH_TOKEN) {
      return reply.code(401).send({ error: 'Unauthorized: missing or invalid X-Hub-Token' });
    }
  }
});

app.get('/', async (_req, reply) => {
  return reply.type('text/html; charset=utf-8').send(DASHBOARD_HTML);
});

app.get('/health', async () => ({
  ok: true,
  pid: process.pid,
  host: HOST,
  port: PORT,
  runningCount: runningProcs.size,
  maxConcurrency: MAX_CONCURRENCY,
}));

async function gracefulShutdown(): Promise<void> {
  for (const [id, proc] of runningProcs.entries()) {
    store.updateAgent(id, { status: 'cancelled' });
    await killProcessTree(proc);
    runningProcs.delete(id);
    notifyWaiters(id);
  }
  try {
    fs.rmSync(PID_PATH, { force: true });
  } catch {
    // ignore
  }
  await app.close();
  process.exit(0);
}

app.post('/shutdown', async (_req, reply) => {
  reply.send({ ok: true, shuttingDown: true, pid: process.pid });
  setImmediate(() => {
    void gracefulShutdown();
  });
});

app.get('/providers', async (req) => {
  const query = req.query as { refresh?: string };
  const forceRefresh = query.refresh === 'true';
  const cfg = configStore.read();
  const providers = await Promise.all(
    Object.values(ADAPTERS).map(async (a) => {
      const discovered = await discoverProvider(a.id, forceRefresh);
      return {
        id: a.id,
        description: a.description,
        available: discovered.available,
        binaryPath: discovered.binaryPath,
        availableModels: discovered.availableModels,
        availableEfforts: discovered.availableEfforts,
        discoveryMethod: discovered.discoveryMethod,
        configuredDefaultModel: cfg.defaultModels[a.id] ?? null,
        configuredDefaultEffort: cfg.defaultEfforts[a.id] ?? null,
      };
    }),
  );
  return {
    configPath: configStore.getPath(),
    providers,
  };
});

app.get('/config', async () => ({
  configPath: configStore.getPath(),
  ...configStore.read(),
}));

const setModelSchema = z.object({
  provider: z.enum(['claude', 'trae-cli', 'agy', 'codex']),
  model: z.string().nullable().optional(),
  effort: z.string().nullable().optional(),
});

app.put('/config/model', async (req, reply) => {
  const parsed = setModelSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: parsed.error.flatten() });
  }
  const updated = configStore.setDefaultModel(
    parsed.data.provider,
    parsed.data.model ?? null,
    parsed.data.effort,
  );
  return {
    configPath: configStore.getPath(),
    ...updated,
  };
});

app.get('/agents', async () => ({
  agents: store.listAgents(),
}));

app.post('/agents', async (req, reply) => {
  const parsed = createAgentSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: parsed.error.flatten() });
  }
  if (runningProcs.size >= MAX_CONCURRENCY) {
    return reply.code(429).send({
      error: `Max concurrency (${MAX_CONCURRENCY}) reached. Wait or cancel an existing agent first.`,
    });
  }

  const input = parsed.data;
  const resolvedCwd = path.resolve(input.cwd);
  if (!isPathAllowed(resolvedCwd)) {
    return reply.code(403).send({
      error: `Working directory "${resolvedCwd}" is outside AGENT_HUB_ALLOWED_ROOTS.`,
    });
  }

  const agentId = `agt_${crypto.randomBytes(6).toString('hex')}`;
  let effectiveCwd = resolvedCwd;
  let worktreePath: string | null = null;
  let branchName: string | null = null;

  // Hard constraint: write mode forces git worktree isolation unless allowInPlace=true
  if (input.mode === 'write' && !input.allowInPlace) {
    try {
      const wt = createIsolatedWorktree(effectiveCwd, agentId, WORKTREE_ROOT);
      effectiveCwd = wt.worktreePath;
      worktreePath = wt.worktreePath;
      branchName = wt.branchName;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return reply.code(400).send({ error: msg });
    }
  }

  const resolvedModel = input.model ?? configStore.getDefaultModel(input.provider);

  const agent = store.createAgent({
    id: agentId,
    title: input.title,
    provider: input.provider,
    model: resolvedModel,
    mode: input.mode,
    originalCwd: path.resolve(input.cwd),
    effectiveCwd,
    worktreePath,
    branchName,
  });

  startAgentTurn(agent, input.prompt, input.effort, input.sender);

  return reply.code(201).send({ agent });
});

app.get('/agents/:id', async (req, reply) => {
  const { id } = req.params as { id: string };
  const query = req.query as { wait?: string; timeoutMs?: string };

  const existing = store.getAgent(id);
  if (!existing) {
    return reply.code(404).send({ error: `Agent ${id} not found` });
  }

  if (query.wait === 'true' && existing.status === 'running') {
    const timeoutMs = Math.min(Math.max(Number(query.timeoutMs || 120000), 1000), 300000);
    await waitForAgentCompletion(id, timeoutMs);
  }

  const updated = store.getAgent(id)!;
  const messages = store.getMessages(id, 20);
  const activityLogs = store.getActivityLogs(id, 120);
  return { agent: updated, messages, liveLogs: activityLogs };
});

app.post('/agents/:id/prompt', async (req, reply) => {
  const { id } = req.params as { id: string };
  const parsed = sendPromptSchema.safeParse(req.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: parsed.error.flatten() });
  }

  const agent = store.getAgent(id);
  if (!agent) {
    return reply.code(404).send({ error: `Agent ${id} not found` });
  }
  if (agent.status === 'running') {
    return reply.code(409).send({ error: `Agent ${id} is currently running` });
  }
  if (runningProcs.size >= MAX_CONCURRENCY) {
    return reply.code(429).send({ error: `Max concurrency (${MAX_CONCURRENCY}) reached.` });
  }

  startAgentTurn(agent, parsed.data.prompt, undefined, parsed.data.sender);
  return { agent: store.getAgent(id) };
});

app.post('/agents/:id/cancel', async (req, reply) => {
  const { id } = req.params as { id: string };
  const agent = store.getAgent(id);
  if (!agent) {
    return reply.code(404).send({ error: `Agent ${id} not found` });
  }

  const proc = runningProcs.get(id);
  store.updateAgent(id, { status: 'cancelled' });
  if (proc) {
    await killProcessTree(proc);
    runningProcs.delete(id);
  }
  notifyWaiters(id);
  return { agent: store.getAgent(id) };
});

app.delete('/agents/:id', async (req, reply) => {
  const { id } = req.params as { id: string };
  const query = req.query as { cleanupWorktree?: string };
  const agent = store.getAgent(id);
  if (!agent) {
    return reply.code(404).send({ error: `Agent ${id} not found` });
  }

  const proc = runningProcs.get(id);
  if (proc) {
    await killProcessTree(proc);
    runningProcs.delete(id);
  }

  if (query.cleanupWorktree === 'true' && agent.worktree_path) {
    removeIsolatedWorktree(agent.original_cwd, agent.worktree_path, agent.branch_name);
  }

  store.deleteAgent(id);
  notifyWaiters(id);
  return { deleted: true, id };
});

process.on('SIGINT', () => {
  void gracefulShutdown();
});
process.on('SIGTERM', () => {
  void gracefulShutdown();
});

app.listen({ host: HOST, port: PORT }).then(() => {
  fs.writeFileSync(PID_PATH, String(process.pid), 'utf8');
  console.log(`[local-agent-hub] Daemon (PID ${process.pid}) listening strictly on http://${HOST}:${PORT}`);
  console.log(`[local-agent-hub] SQLite DB: ${DB_PATH}`);
  console.log(`[local-agent-hub] Worktrees: ${WORKTREE_ROOT}`);
});
