import fs from 'node:fs';
import path from 'node:path';
import type { ProviderId } from './types.js';

export interface HubConfig {
  defaultModels: Record<ProviderId, string | null>;
  defaultEfforts: Record<ProviderId, string | null>;
}

const EMPTY_PROVIDERS: Record<ProviderId, string | null> = {
  claude: null,
  'trae-cli': null,
  agy: null,
  codex: null,
};

export class HubConfigStore {
  private configPath: string;

  constructor(dataDir: string) {
    this.configPath = path.join(dataDir, 'config.json');
    this.ensureInitialized();
  }

  getPath(): string {
    return this.configPath;
  }

  private ensureInitialized(): void {
    if (!fs.existsSync(this.configPath)) {
      fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
      const initial: HubConfig = {
        defaultModels: { ...EMPTY_PROVIDERS },
        defaultEfforts: { ...EMPTY_PROVIDERS },
      };
      fs.writeFileSync(this.configPath, JSON.stringify(initial, null, 2) + '\n', 'utf8');
    }
  }

  read(): HubConfig {
    this.ensureInitialized();
    try {
      const raw = JSON.parse(fs.readFileSync(this.configPath, 'utf8')) as {
        defaultModels?: Partial<Record<ProviderId, string | null>>;
        defaultEfforts?: Partial<Record<ProviderId, string | null>>;
      };
      return {
        defaultModels: {
          ...EMPTY_PROVIDERS,
          ...(raw.defaultModels ?? {}),
        },
        defaultEfforts: {
          ...EMPTY_PROVIDERS,
          ...(raw.defaultEfforts ?? {}),
        },
      };
    } catch {
      return {
        defaultModels: { ...EMPTY_PROVIDERS },
        defaultEfforts: { ...EMPTY_PROVIDERS },
      };
    }
  }

  getDefaultModel(provider: ProviderId): string | null {
    const cfg = this.read();
    const val = cfg.defaultModels[provider];
    return typeof val === 'string' && val.trim() ? val.trim() : null;
  }

  getDefaultEffort(provider: ProviderId): string | null {
    const cfg = this.read();
    const val = cfg.defaultEfforts[provider];
    return typeof val === 'string' && val.trim() ? val.trim() : null;
  }

  setDefaultModel(provider: ProviderId, model: string | null, effort?: string | null): HubConfig {
    const cfg = this.read();
    cfg.defaultModels[provider] = model && model.trim() ? model.trim() : null;
    if (effort !== undefined) {
      cfg.defaultEfforts[provider] = effort && effort.trim() ? effort.trim() : null;
    }
    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
    return cfg;
  }
}
