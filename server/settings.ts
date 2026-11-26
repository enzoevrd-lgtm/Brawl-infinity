import { db } from './db.js';
import { ENV_DEFAULTS } from './config.js';
import type { EngineSettings } from '../shared/types.js';

const DEFAULTS: EngineSettings = {
  textEngine: 'auto',
  ollamaBaseUrl: ENV_DEFAULTS.ollamaBaseUrl,
  ollamaModel: ENV_DEFAULTS.ollamaModel,
  openaiBaseUrl: ENV_DEFAULTS.openaiBaseUrl,
  openaiApiKey: ENV_DEFAULTS.openaiApiKey,
  openaiModel: ENV_DEFAULTS.openaiModel,
  imageEngine: 'procedural',
  sdWebuiUrl: ENV_DEFAULTS.sdWebuiUrl,
  sdModel: ENV_DEFAULTS.sdModel,
  sdSteps: ENV_DEFAULTS.sdSteps,
  sdCfg: ENV_DEFAULTS.sdCfg,
  imageApiBaseUrl: ENV_DEFAULTS.imageApiBaseUrl,
  imageApiKey: ENV_DEFAULTS.imageApiKey,
  imageApiModel: ENV_DEFAULTS.imageApiModel,
};

export function getSettings(): EngineSettings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  const stored: Record<string, unknown> = {};
  rows.forEach((row) => {
    try {
      stored[row.key] = JSON.parse(row.value);
    } catch {
      stored[row.key] = row.value;
    }
  });
  return { ...DEFAULTS, ...stored } as EngineSettings;
}

export function saveSettings(patch: Partial<EngineSettings>): EngineSettings {
  const statement = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  Object.entries(patch).forEach(([key, value]) => {
    if (value === undefined) return;
    statement.run(key, JSON.stringify(value));
  });
  return getSettings();
}

export { DEFAULTS as DEFAULT_SETTINGS };
