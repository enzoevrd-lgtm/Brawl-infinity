// Types partagés entre le client (React) et le serveur (Express).

export type MangaStyle =
  | 'manga-bw'
  | 'manga-color'
  | 'shonen'
  | 'shojo'
  | 'seinen'
  | 'anime'
  | 'fantasy'
  | 'scifi'
  | 'comedy';

export const MANGA_STYLES: { id: MangaStyle; label: string; hint: string }[] = [
  { id: 'manga-bw', label: 'Manga japonais noir & blanc', hint: 'Trames, encrage, contraste' },
  { id: 'manga-color', label: 'Manga couleur', hint: 'Couleurs vives, dégradés' },
  { id: 'shonen', label: 'Shonen', hint: 'Action, combats, énergie' },
  { id: 'shojo', label: 'Shojo', hint: 'Émotions, romance, douceur' },
  { id: 'seinen', label: 'Seinen', hint: 'Sombre, mature, réaliste' },
  { id: 'anime', label: 'Style anime', hint: 'Couleurs pastel, éclairage doux' },
  { id: 'fantasy', label: 'Manga fantastique', hint: 'Magie, créatures, mondes' },
  { id: 'scifi', label: 'Manga futuriste', hint: 'Néons, machines, cyber' },
  { id: 'comedy', label: 'Manga humoristique', hint: 'Expressif, rythme comique' },
];

export const PAGE_COUNTS = [5, 10, 20, 30, 50, 100] as const;

export type BubbleType = 'speech' | 'thought' | 'shout' | 'narration';

export interface Bubble {
  id: string;
  speaker: string;
  text: string;
  type: BubbleType;
  /** position dans la case, en pourcentage (0-100) */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PanelArt {
  background: string;
  effects: string;
  emotion: string;
  /** cadrage : wide | medium | close */
  shot: string;
}

export interface Panel {
  id: string;
  index: number;
  scene: string;
  characters: string[];
  dialogue: Bubble[];
  art: PanelArt;
  /** prompt envoyé au modèle d'image (si IA de diffusion) */
  prompt: string;
  /** graine de rendu : changer la graine régénère la case */
  seed?: number;
  /** nom du fichier image de la case (relatif au dossier du manga) */
  image?: string;
}

export interface Page {
  id: string;
  number: number;
  chapterIndex: number;
  title: string;
  layout: PageLayout;
  panels: Panel[];
  image?: string;
}

export type PageLayout = 'splash' | 'grid-4' | 'grid-5' | 'grid-6' | 'cinematic' | 'grid-3';

export interface Chapter {
  index: number;
  title: string;
  summary: string;
}

export interface Character {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  appearance: string;
  hairstyle: string;
  outfit: string;
  personality: string;
  powers: string;
  palette: CharacterPalette;
  /** graine de référence visuelle : garantit un rendu identique entre les pages */
  seed: number;
  referenceImage?: string;
  createdAt: string;
}

export interface CharacterPalette {
  hair: string;
  outfit: string;
  skin: string;
  accent: string;
}

export type MangaStatus = 'draft' | 'generating' | 'ready' | 'error';

export type TextEngineId = 'auto' | 'offline' | 'ollama' | 'openai';
export type ImageEngineId = 'procedural' | 'sdwebui' | 'openai-image';

export interface Manga {
  id: string;
  title: string;
  prompt: string;
  style: MangaStyle;
  pageCount: number;
  status: MangaStatus;
  progress: number;
  message: string;
  synopsis: string;
  chapters: Chapter[];
  pages: Page[];
  characters: Character[];
  engineText: string;
  engineImage: string;
  cover?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MangaSummary {
  id: string;
  title: string;
  prompt: string;
  style: MangaStyle;
  pageCount: number;
  status: MangaStatus;
  progress: number;
  cover?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EngineSettings {
  textEngine: TextEngineId;
  ollamaBaseUrl: string;
  ollamaModel: string;
  openaiBaseUrl: string;
  openaiApiKey: string;
  openaiModel: string;
  imageEngine: ImageEngineId;
  sdWebuiUrl: string;
  sdModel: string;
  sdSteps: number;
  sdCfg: number;
  imageApiBaseUrl: string;
  imageApiKey: string;
  imageApiModel: string;
}

export interface EngineStatus {
  text: { available: boolean; label: string; detail: string };
  image: { available: boolean; label: string; detail: string };
}

export interface GenerateRequest {
  prompt: string;
  pageCount: number;
  style: MangaStyle;
  title?: string;
  characterIds?: string[];
  textEngine?: TextEngineId;
  imageEngine?: ImageEngineId;
}
