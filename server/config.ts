import path from 'node:path';

export const PORT = Number(process.env.PORT || 8000);
export const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
export const IS_PREVIEW = process.env.BASE44_PREVIEW_MODE === '1';

/** Valeurs par défaut des moteurs, surchargées par l'environnement puis par les réglages. */
export const ENV_DEFAULTS = {
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3.2',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || '',
  sdWebuiUrl: process.env.SD_WEBUI_URL || 'http://127.0.0.1:7860',
  sdModel: process.env.SD_MODEL || '',
  sdSteps: Number(process.env.SD_STEPS || 24),
  sdCfg: Number(process.env.SD_CFG || 7),
  imageApiBaseUrl: process.env.IMAGE_API_BASE_URL || '',
  imageApiKey: process.env.IMAGE_API_KEY || '',
  imageApiModel: process.env.IMAGE_API_MODEL || '',
};
