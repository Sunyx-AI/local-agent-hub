import fs from 'node:fs';
import path from 'node:path';
import type { ProviderId } from './types.js';

export interface HubConfig {
  defaultModels: Record<ProviderId, string | null>;
}

const DEFAULT_MODELS: Record<ProviderId, string | null> = {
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
        defaultModels: { ...DEFAULT_MODELS },
      };
      fs.writeFileSync(this.configPath, JSON.stringify(initial, null, 2) + '\n', 'utf8');
    }
  }

  read(): HubConfig {
    this.ensureInitialized();
    try {
      const raw = JSON.parse(fs.readFileSync(this.configPath, 'utf8')) as {
        defaultModels?: Partial<Record<ProviderId, string | null>>;
      };
      return {
        defaultModels: {
          ...DEFAULT_MODELS,
          ...(raw.defaultModels ?? {}),
        },
      };
    } catch {
      return {
        defaultModels: { ...DEFAULT_MODELS },
      };
    }
  }

  getDefaultModel(provider: ProviderId): string | null {
    const cfg = this.read();
    const val = cfg.defaultModels[provider];
    return typeof val === 'string' && val.trim() ? val.trim() : null;
  }

  setDefaultModel(provider: ProviderId, model: string | null): HubConfig {
    const cfg = this.read();
    cfg.defaultModels[provider] = model && model.trim() ? model.trim() : null;
    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
    return cfg;
  }
}
