import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createLineParser, killProcessTree, spawnCli } from './adapters/utils.js';
import type { ProviderId } from './types.js';

export interface DiscoveredProviderInfo {
  available: boolean;
  binaryPath: string | null;
  availableModels: string[];
  discoveryMethod: 'local-file' | 'acp-probe' | 'none';
}

interface CacheEntry {
  expiresAt: number;
  info: DiscoveredProviderInfo;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ACP_PROBE_TIMEOUT_MS = 8000;
const cache = new Map<ProviderId, CacheEntry>();

function findBinary(cmd: string): string | null {
  try {
    const checker = process.platform === 'win32' ? 'where.exe' : 'which';
    const out = execFileSync(checker, [cmd], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const first = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean);
    return first || null;
  } catch {
    return null;
  }
}

function uniqueStrings(items: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const v = item?.trim();
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

function discoverCodexModels(): string[] {
  const models: string[] = [];
  const home = os.homedir();

  const cachePath = path.join(home, '.codex', 'models_cache.json');
  try {
    if (fs.existsSync(cachePath)) {
      const data = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as {
        models?: Array<{ slug?: string }>;
      };
      for (const m of data.models ?? []) {
        if (typeof m.slug === 'string') models.push(m.slug);
      }
    }
  } catch {
    // ignore
  }

  const cfgPath = path.join(home, '.codex', 'config.toml');
  try {
    if (fs.existsSync(cfgPath)) {
      const text = fs.readFileSync(cfgPath, 'utf8');
      const match = text.match(/^\s*model\s*=\s*["']([^"']+)["']/m);
      if (match?.[1]) models.push(match[1]);
    }
  } catch {
    // ignore
  }

  return uniqueStrings(models);
}

function discoverClaudeModels(): string[] {
  const models: string[] = [];
  const home = os.homedir();
  const settingsPath = path.join(home, '.claude', 'settings.json');

  try {
    if (fs.existsSync(settingsPath)) {
      const data = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as {
        model?: string;
        env?: Record<string, string>;
      };
      if (data.model) models.push(data.model);
      const env = data.env ?? {};
      for (const [k, v] of Object.entries(env)) {
        if (k.includes('MODEL') && !k.endsWith('_NAME') && typeof v === 'string') {
          models.push(v);
        }
      }
    }
  } catch {
    // ignore
  }

  return uniqueStrings(models);
}

function extractAcpModels(result: Record<string, unknown>): string[] {
  const models: string[] = [];

  // 1. Prefer configOptions[id="model"].options[].value when available (clean base model IDs)
  if (Array.isArray(result.configOptions)) {
    for (const opt of result.configOptions) {
      if (
        opt &&
        typeof opt === 'object' &&
        (opt as Record<string, unknown>).id === 'model' &&
        Array.isArray((opt as Record<string, unknown>).options)
      ) {
        for (const item of (opt as { options: Array<{ value?: string }> }).options) {
          if (typeof item?.value === 'string') models.push(item.value);
        }
      }
    }
  }

  // 2. Fallback to standard ACP models.availableModels[].modelId
  if (models.length === 0 && result.models && typeof result.models === 'object') {
    const avail = (result.models as { availableModels?: Array<{ modelId?: string; id?: string }> })
      .availableModels;
    if (Array.isArray(avail)) {
      for (const m of avail) {
        if (typeof m?.modelId === 'string') models.push(m.modelId);
        else if (typeof m?.id === 'string') models.push(m.id);
      }
    }
  }

  return uniqueStrings(models);
}

function probeAcpModels(command: string, args: string[]): Promise<string[]> {
  return new Promise((resolve) => {
    let settled = false;
    const child = spawnCli(command, args, os.homedir());

    const done = (models: string[]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdin?.end();
      void killProcessTree(child);
      resolve(models);
    };

    const timer = setTimeout(() => done([]), ACP_PROBE_TIMEOUT_MS);

    const onLine = createLineParser((line) => {
      try {
        const msg = JSON.parse(line) as Record<string, unknown>;
        if (msg.id === 1 && !msg.error) {
          child.stdin?.write(
            JSON.stringify({
              jsonrpc: '2.0',
              id: 2,
              method: 'session/new',
              params: { cwd: os.homedir(), mcpServers: [] },
            }) + '\n',
            'utf8',
          );
        } else if (msg.id === 2) {
          if (msg.result && typeof msg.result === 'object') {
            done(extractAcpModels(msg.result as Record<string, unknown>));
          } else {
            done([]);
          }
        }
      } catch {
        // ignore non-JSON lines
      }
    });

    child.stdout?.on('data', onLine);
    child.on('error', () => done([]));
    child.on('close', () => done([]));

    child.stdin?.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: 1,
          clientInfo: { name: 'local-agent-hub-probe', version: '0.1.0' },
        },
      }) + '\n',
      'utf8',
    );
  });
}

async function discoverFresh(provider: ProviderId): Promise<DiscoveredProviderInfo> {
  switch (provider) {
    case 'claude': {
      const cmd = process.env.CLAUDE_CLI_CMD || 'claude';
      const binaryPath = findBinary(cmd);
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: discoverClaudeModels(),
        discoveryMethod: 'local-file',
      };
    }
    case 'codex': {
      const cmd = process.env.CODEX_CLI_CMD || 'codex';
      const binaryPath = findBinary(cmd);
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: discoverCodexModels(),
        discoveryMethod: 'local-file',
      };
    }
    case 'agy': {
      const cmd = process.env.AGY_CLI_CMD || 'agy';
      const binaryPath = findBinary(cmd);
      const availableModels = binaryPath ? await probeAcpModels(binaryPath, ['acp']) : [];
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels,
        discoveryMethod: binaryPath ? 'acp-probe' : 'none',
      };
    }
    case 'trae-cli': {
      const cmd = process.env.TRAE_CLI_CMD || 'trae-cli';
      const binaryPath = findBinary(cmd);
      const acpArgs = (process.env.TRAE_CLI_ACP_ARGS || 'acp').split(/\s+/).filter(Boolean);
      const availableModels = binaryPath ? await probeAcpModels(binaryPath, acpArgs) : [];
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels,
        discoveryMethod: binaryPath ? 'acp-probe' : 'none',
      };
    }
  }
}

export async function discoverProvider(
  provider: ProviderId,
  forceRefresh = false,
): Promise<DiscoveredProviderInfo> {
  const now = Date.now();
  const hit = cache.get(provider);
  if (!forceRefresh && hit && hit.expiresAt > now) {
    return hit.info;
  }
  const info = await discoverFresh(provider);
  cache.set(provider, { info, expiresAt: now + CACHE_TTL_MS });
  return info;
}
