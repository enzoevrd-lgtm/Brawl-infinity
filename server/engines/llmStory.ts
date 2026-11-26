import type { BubbleType, MangaStyle } from '../../shared/types.js';
import type { ScriptChapter, ScriptCharacter, ScriptPage, StoryScript } from './script.js';

export interface LlmConfig {
  baseUrl: string;
  model: string;
  apiKey?: string;
  label: string;
}

function headers(cfg: LlmConfig): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.apiKey) h.Authorization = `Bearer ${cfg.apiKey}`;
  return h;
}

export async function listModels(cfg: LlmConfig, timeoutMs = 2500): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/v1/models`, { headers: headers(cfg), signal: controller.signal });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { id: string }[]; models?: { name: string }[] };
    return (json.data || json.models || []).map((m) => ('id' in m ? m.id : m.name));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

const SYSTEM_PROMPT = `Tu es un scénariste de manga professionnel. Tu écris en français, pour un manga lisible et cohérent.
Tu réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, sans balises Markdown.`;

function userPrompt(prompt: string, pageCount: number, style: MangaStyle): string {
  return `Crée le scénario complet d'un manga de ${pageCount} pages à partir de cette demande :
"""${prompt}"""

Style graphique : ${style}.

Contraintes :
- Une histoire complète et cohérente (début, milieu, fin) découpée en chapitres.
- Exactement ${pageCount} pages au total, réparties dans les chapitres.
- 3 à 6 cases par page (1 à 3 seulement pour les pages d'ouverture ou de climax).
- Les dialogues sont courts (max 90 caractères), naturels, en français.
- Les combats restent suggérés, sans contenu graphique excessif.

Réponds avec ce format JSON exact :
{
  "title": "titre du manga",
  "synopsis": "résumé en 3 phrases",
  "characters": [
    {
      "firstName": "...", "lastName": "...", "role": "Héros|Allié|Antagoniste|...",
      "appearance": "description physique", "hairstyle": "coiffure",
      "outfit": "vêtements", "personality": "personnalité", "powers": "pouvoirs",
      "palette": { "hair": "#hex", "outfit": "#hex", "skin": "#hex", "accent": "#hex" }
    }
  ],
  "chapters": [
    { "title": "...", "summary": "...", "pages": [
      { "title": "titre de page", "panels": [
        { "scene": "description de l'image", "characters": ["Prénom Nom"],
          "art": { "background": "sky|city|city-night|forest|village|school|interior|arena|void", "effects": "feu|vitesse|impact|pluie|vent|etincelles|", "emotion": "neutral|determined|angry|surprised|sad|happy|fear", "shot": "wide|medium|close" },
          "dialogue": [ { "speaker": "Prénom Nom ou Narration", "text": "...", "type": "speech|thought|shout|narration" } ] }
      ] }
    ] }
  ]
}`;
}

function parseJson(raw: string): unknown {
  const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Réponse du modèle sans JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

const SLOTS = [
  { x: 4, y: 3, w: 42, h: 17 },
  { x: 54, y: 3, w: 42, h: 17 },
  { x: 4, y: 78, w: 42, h: 19 },
  { x: 54, y: 78, w: 42, h: 19 },
];

function normalizeCharacter(raw: Record<string, unknown>, index: number): ScriptCharacter {
  const palette = (raw.palette || {}) as Record<string, string>;
  const defaults = [
    { hair: '#20202c', outfit: '#3b2f6b', skin: '#f0c9a8', accent: '#ff6b35' },
    { hair: '#5a3b28', outfit: '#2f7d63', skin: '#f3d2b4', accent: '#6bff9e' },
    { hair: '#e8e6f5', outfit: '#231a33', skin: '#cbb6d8', accent: '#b06bff' },
  ][index % 3];
  return {
    firstName: String(raw.firstName || `Personnage${index + 1}`),
    lastName: String(raw.lastName || ''),
    role: String(raw.role || 'Personnage'),
    appearance: String(raw.appearance || ''),
    hairstyle: String(raw.hairstyle || 'noirs courts'),
    outfit: String(raw.outfit || 'une tenue sombre'),
    personality: String(raw.personality || ''),
    powers: String(raw.powers || ''),
    palette: {
      hair: palette.hair || defaults.hair,
      outfit: palette.outfit || defaults.outfit,
      skin: palette.skin || defaults.skin,
      accent: palette.accent || defaults.accent,
    },
  };
}

export async function generateLlmScript(
  opts: { prompt: string; pageCount: number; style: MangaStyle; characterNames: string[] },
  cfg: LlmConfig,
): Promise<StoryScript> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 240_000);
  try {
    const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/v1/chat/completions`, {
      method: 'POST',
      headers: headers(cfg),
      signal: controller.signal,
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.85,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `${userPrompt(opts.prompt, opts.pageCount, opts.style)}${
              opts.characterNames.length
                ? `\n\nUtilise obligatoirement ces personnages existants (mêmes prénom et nom) : ${opts.characterNames.join(', ')}.`
                : ''
            }`,
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Le modèle a répondu ${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error('Réponse vide du modèle');
    const parsed = parseJson(content) as Record<string, unknown>;

    const characters = Array.isArray(parsed.characters)
      ? (parsed.characters as Record<string, unknown>[]).map(normalizeCharacter)
      : [];
    if (characters.length === 0) throw new Error('Aucun personnage dans la réponse');

    const rawChapters = Array.isArray(parsed.chapters) ? (parsed.chapters as Record<string, unknown>[]) : [];
    const chapters: ScriptChapter[] = [];
    let pageCounter = 0;
    rawChapters.forEach((rawChapter, ci) => {
      const rawPages = Array.isArray(rawChapter.pages) ? (rawChapter.pages as Record<string, unknown>[]) : [];
      const pages: ScriptPage[] = rawPages.map((rawPage) => {
        const rawPanels = Array.isArray(rawPage.panels) ? (rawPage.panels as Record<string, unknown>[]) : [];
        const panels = rawPanels.slice(0, 6).map((rawPanel, pi) => {
          const art = (rawPanel.art || {}) as Record<string, string>;
          const rawDialogue = Array.isArray(rawPanel.dialogue) ? (rawPanel.dialogue as Record<string, unknown>[]) : [];
          return {
            scene: String(rawPanel.scene || 'Plan de scène'),
            characters: Array.isArray(rawPanel.characters) ? (rawPanel.characters as string[]).map(String) : [],
            art: {
              background: art.background || 'sky',
              effects: art.effects || '',
              emotion: art.emotion || 'neutral',
              shot: art.shot || 'medium',
            },
            dialogue: rawDialogue.slice(0, 4).map((line, li) => ({
              speaker: String(line.speaker || 'Narration'),
              text: String(line.text || '').slice(0, 120),
              type: (['speech', 'thought', 'shout', 'narration'].includes(String(line.type)) ? line.type : 'speech') as BubbleType,
              ...SLOTS[Math.min(li, SLOTS.length - 1)],
            })),
            index: pi,
          };
        });
        pageCounter += 1;
        return {
          title: String(rawPage.title || `Page ${pageCounter}`),
          layout: (panels.length === 1 ? 'splash' : panels.length <= 3 ? 'grid-3' : panels.length === 4 ? 'grid-4' : panels.length === 5 ? 'grid-5' : 'grid-6') as ScriptPage['layout'],
          panels,
        };
      });
      if (pages.length) {
        chapters.push({
          title: String(rawChapter.title || `Chapitre ${ci + 1}`),
          summary: String(rawChapter.summary || ''),
          pages,
        });
      }
    });
    if (chapters.length === 0) throw new Error('Aucune page dans la réponse');

    return {
      title: String(parsed.title || 'Manga sans titre'),
      synopsis: String(parsed.synopsis || ''),
      characters,
      chapters,
    };
  } finally {
    clearTimeout(timer);
  }
}
