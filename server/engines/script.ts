import type { BubbleType, Character, MangaStyle, PageLayout } from '../../shared/types.js';

export interface ScriptPanel {
  scene: string;
  characters: string[];
  art: { background: string; effects: string; emotion: string; shot: string };
  dialogue: { speaker: string; text: string; type: BubbleType; x: number; y: number; w: number; h: number }[];
}

export interface ScriptPage {
  title: string;
  layout: PageLayout;
  panels: ScriptPanel[];
}

export interface ScriptChapter {
  title: string;
  summary: string;
  pages: ScriptPage[];
}

export interface ScriptCharacter {
  firstName: string;
  lastName: string;
  role: string;
  appearance: string;
  hairstyle: string;
  outfit: string;
  personality: string;
  powers: string;
  palette: { hair: string; outfit: string; skin: string; accent: string };
}

export interface StoryScript {
  title: string;
  synopsis: string;
  characters: ScriptCharacter[];
  chapters: ScriptChapter[];
}

export interface StoryOptions {
  prompt: string;
  pageCount: number;
  style: MangaStyle;
  characters: Character[];
}

export function pageLayoutFor(count: number): PageLayout {
  const map: Record<number, PageLayout> = {
    1: 'splash',
    2: 'grid-3',
    3: 'grid-3',
    4: 'grid-4',
    5: 'grid-5',
    6: 'grid-6',
  };
  return map[count] || 'grid-6';
}
