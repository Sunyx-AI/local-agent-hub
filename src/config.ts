import fs from 'node:fs';
import path from 'node:path';
import type { ProviderId } from './types.js';

export interface HubConfig {
  defaultModels: Partial<Record<ProviderId, string>>;
}

const EMPTY_CONFIG: HubConfig = {
  defaultModels: {},
};

export class HubConfigStore {
  private configPath: string;

  constructor(dataDir: string) {
    this.configPath = path.join(dataDir, 'config.json');
  }

  getPath(): string {
    return this.configPath;
  }

  read(): HubConfig {
    try {
      if (!fs.existsSync(this.configPath)) {
        return { defaultModels: {} };
      }
      const raw = JSON.parse(fs.readFileSync(this.configPath, 'utf8')) as Partial<HubConfig>;
      return {
        defaultModels: { ...(raw.defaultModels ?? {}) },
      };
    } catch {
      return { ...EMPTY_CONFIG, defaultModels: {} };
    }
  }

  getDefaultModel(provider: ProviderId): string | null {
    const cfg = this.read();
    const val = cfg.defaultModels[provider];
    return val && val.trim() ? val.trim() : null;
  }

  setDefaultModel(provider: ProviderId, model: string | null): HubConfig {
    const cfg = this.read();
    if (!model || !model.trim()) {
      delete cfg.defaultModels[provider];
    } else {
      cfg.defaultModels[provider] = model.trim();
    }
    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
    return cfg;
  }
}
