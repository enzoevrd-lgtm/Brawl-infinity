import type { EngineSettings, TextEngineId } from '../../shared/types.js';
import { generateLlmScript, listModels, type LlmConfig } from './llmStory.js';
import { generateOfflineScript } from './offlineStory.js';
import type { StoryScript } from './script.js';
import type { Character, MangaStyle } from '../../shared/types.js';

export interface StoryResult {
  script: StoryScript;
  engineLabel: string;
  warning?: string;
}

function configs(settings: EngineSettings): LlmConfig[] {
  const list: LlmConfig[] = [];
  if (settings.ollamaBaseUrl && settings.ollamaModel) {
    list.push({ baseUrl: settings.ollamaBaseUrl, model: settings.ollamaModel, label: `Ollama · ${settings.ollamaModel}` });
  }
  if (settings.openaiBaseUrl && settings.openaiModel) {
    list.push({
      baseUrl: settings.openaiBaseUrl,
      model: settings.openaiModel,
      apiKey: settings.openaiApiKey,
      label: `API compatible OpenAI · ${settings.openaiModel}`,
    });
  }
  return list;
}

export async function textEngineStatus(settings: EngineSettings): Promise<{ available: boolean; label: string; detail: string }> {
  const all = configs(settings);
  for (const cfg of all) {
    const models = await listModels(cfg);
    if (models.length > 0) {
      return { available: true, label: cfg.label, detail: `${models.length} modèle(s) local(aux) détecté(s)` };
    }
  }
  return {
    available: false,
    label: 'Moteur hors-ligne intégré',
    detail: all.length ? 'Serveur LLM injoignable — bascule automatique sur le moteur hors-ligne' : 'Aucun LLM configuré — moteur hors-ligne intégré actif',
  };
}

export async function generateStory(
  opts: { prompt: string; pageCount: number; style: MangaStyle; characters: Character[]; engine: TextEngineId },
  settings: EngineSettings,
): Promise<StoryResult> {
  const offline = (warning?: string): StoryResult => ({
    script: generateOfflineScript({ prompt: opts.prompt, pageCount: opts.pageCount, characters: opts.characters }),
    engineLabel: 'Moteur hors-ligne (sans LLM)',
    warning,
  });

  if (opts.engine === 'offline') return offline();

  const all = configs(settings);
  if (all.length === 0) {
    return offline(opts.engine === 'auto' ? undefined : 'Aucun LLM configuré : scénario produit par le moteur hors-ligne.');
  }

  for (const cfg of all) {
    const models = await listModels(cfg);
    if (models.length === 0) continue;
    try {
      const script = await generateLlmScript(
        {
          prompt: opts.prompt,
          pageCount: opts.pageCount,
          style: opts.style,
          characterNames: opts.characters.map((c) => `${c.firstName} ${c.lastName}`),
        },
        cfg,
      );
      return { script, engineLabel: cfg.label };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'erreur inconnue';
      if (opts.engine !== 'auto') {
        return offline(`Le modèle local a échoué (${message}) : scénario produit par le moteur hors-ligne.`);
      }
    }
  }
  return offline('Aucun serveur LLM joignable : scénario produit par le moteur hors-ligne.');
}
