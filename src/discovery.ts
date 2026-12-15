import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildCrossPlatformEnv, createLineParser, killProcessTree, spawnCli } from './adapters/utils.js';
import type { ProviderId } from './types.js';

export interface DiscoveredProviderInfo {
  available: boolean;
  binaryPath: string | null;
  availableModels: string[];
  availableEfforts: string[];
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
      env: buildCrossPlatformEnv(),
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

function discoverCodexCache(): { models: string[]; efforts: string[] } {
  const models: string[] = [];
  const efforts: string[] = [];
  const home = os.homedir();

  const cachePath = path.join(home, '.codex', 'models_cache.json');
  try {
    if (fs.existsSync(cachePath)) {
      const data = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as {
        models?: Array<{
          slug?: string;
          supported_reasoning_levels?: Array<{ effort?: string }>;
        }>;
      };
      for (const m of data.models ?? []) {
        if (typeof m.slug === 'string') models.push(m.slug);
        for (const lvl of m.supported_reasoning_levels ?? []) {
          if (typeof lvl?.effort === 'string') efforts.push(lvl.effort);
        }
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

  return {
    models: uniqueStrings(models),
    efforts: uniqueStrings(efforts),
  };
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

function extractAcpCapabilities(result: Record<string, unknown>): {
  models: string[];
  efforts: string[];
} {
  const models: string[] = [];
  const efforts: string[] = [];

  // 1. Read configOptions for model and thought_level
  if (Array.isArray(result.configOptions)) {
    for (const opt of result.configOptions) {
      if (!opt || typeof opt !== 'object') continue;
      const rec = opt as Record<string, unknown>;
      if (rec.id === 'model' && Array.isArray(rec.options)) {
        for (const item of rec.options as Array<{ value?: string }>) {
          if (typeof item?.value === 'string') models.push(item.value);
        }
      } else if (
        (rec.id === 'thought_level' || rec.category === 'thought_level') &&
        Array.isArray(rec.options)
      ) {
        for (const item of rec.options as Array<{ value?: string }>) {
          if (typeof item?.value === 'string') efforts.push(item.value);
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

  return {
    models: uniqueStrings(models),
    efforts: uniqueStrings(efforts),
  };
}

function probeAcpCapabilities(
  command: string,
  args: string[],
): Promise<{ models: string[]; efforts: string[] }> {
  return new Promise((resolve) => {
    let settled = false;
    const child = spawnCli(command, args, os.homedir());

    const done = (caps: { models: string[]; efforts: string[] }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdin?.end();
      void killProcessTree(child);
      resolve(caps);
    };

    const timer = setTimeout(() => done({ models: [], efforts: [] }), ACP_PROBE_TIMEOUT_MS);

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
            done(extractAcpCapabilities(msg.result as Record<string, unknown>));
          } else {
            done({ models: [], efforts: [] });
          }
        }
      } catch {
        // ignore non-JSON lines
      }
    });

    child.stdout?.on('data', onLine);
    child.on('error', () => done({ models: [], efforts: [] }));
    child.on('close', () => done({ models: [], efforts: [] }));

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
        availableEfforts: [],
        discoveryMethod: 'local-file',
      };
    }
    case 'codex': {
      const cmd = process.env.CODEX_CLI_CMD || 'codex';
      const binaryPath = findBinary(cmd);
      const codex = discoverCodexCache();
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: codex.models,
        availableEfforts: codex.efforts,
        discoveryMethod: 'local-file',
      };
    }
    case 'agy': {
      const cmd = process.env.AGY_CLI_CMD || 'agy';
      const binaryPath = findBinary(cmd);
      const caps = binaryPath
        ? await probeAcpCapabilities(binaryPath, ['acp'])
        : { models: [], efforts: [] };
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: caps.models,
        availableEfforts: caps.efforts,
        discoveryMethod: binaryPath ? 'acp-probe' : 'none',
      };
    }
    case 'trae-cli': {
      const cmd = process.env.TRAE_CLI_CMD || 'trae-cli';
      const binaryPath = findBinary(cmd);
      const acpArgs = (process.env.TRAE_CLI_ACP_ARGS || 'acp').split(/\s+/).filter(Boolean);
      const caps = binaryPath
        ? await probeAcpCapabilities(binaryPath, acpArgs)
        : { models: [], efforts: [] };
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: caps.models,
        availableEfforts: caps.efforts,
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
