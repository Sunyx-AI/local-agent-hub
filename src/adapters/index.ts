import type { ProviderAdapter, ProviderId } from '../types.js';
import { agyAdapter } from './agy.js';
import { claudeAdapter } from './claude.js';
import { codexAdapter } from './codex.js';
import { traeAdapter } from './trae.js';

export const ADAPTERS: Record<ProviderId, ProviderAdapter> = {
  claude: claudeAdapter,
  'trae-cli': traeAdapter,
  agy: agyAdapter,
  codex: codexAdapter,
};

export function getAdapter(provider: ProviderId): ProviderAdapter {
  const adapter = ADAPTERS[provider];
  if (!adapter) {
    throw new Error(`Unsupported provider: ${provider}`);
  }
  return adapter;
}
