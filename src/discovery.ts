import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ProviderId } from './types.js';

export interface DiscoveredProviderInfo {
  available: boolean;
  binaryPath: string | null;
  availableModels: string[];
}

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

  // 1. Read ~/.codex/models_cache.json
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

  // 2. Also include configured model from ~/.codex/config.toml if present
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

  // Standard Claude Code aliases
  models.push('sonnet', 'opus', 'haiku');
  return uniqueStrings(models);
}

function discoverAgyModels(): string[] {
  const models: string[] = [];
  const home = os.homedir();
  const cfgPath = path.join(home, '.gemini', 'config', 'config.json');
  try {
    if (fs.existsSync(cfgPath)) {
      const data = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Record<string, unknown>;
      if (typeof data.model === 'string') models.push(data.model);
    }
  } catch {
    // ignore
  }
  // Built-in Antigravity CLI available model catalog
  models.push(
    'gemini-4-neon',
    'gemini-4-carbon',
    'gemini-4-hydrogen',
    'gemini-pro-orchestrator-neon',
    'gemini-pro-orchestrator',
    'gemini-pro-orchestrator-argon',
    'claude-opus-5-5',
    'claude-sonnet-5-5',
  );
  return uniqueStrings(models);
}

function discoverTraeModels(): string[] {
  return [];
}

export function discoverProvider(provider: ProviderId): DiscoveredProviderInfo {
  switch (provider) {
    case 'claude': {
      const cmd = process.env.CLAUDE_CLI_CMD || 'claude';
      const binaryPath = findBinary(cmd);
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: discoverClaudeModels(),
      };
    }
    case 'trae-cli': {
      const cmd = process.env.TRAE_CLI_CMD || 'trae-cli';
      const binaryPath = findBinary(cmd);
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: discoverTraeModels(),
      };
    }
    case 'agy': {
      const cmd = process.env.AGY_CLI_CMD || 'agy';
      const binaryPath = findBinary(cmd);
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: discoverAgyModels(),
      };
    }
    case 'codex': {
      const cmd = process.env.CODEX_CLI_CMD || 'codex';
      const binaryPath = findBinary(cmd);
      return {
        available: Boolean(binaryPath),
        binaryPath,
        availableModels: discoverCodexModels(),
      };
    }
  }
}
