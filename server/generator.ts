import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Character, GenerateRequest, Manga, Page, Panel } from '../shared/types.js';
import { mangaDir } from './db.js';
import { generateImage, sdWebuiStatus } from './engines/image.js';
import { generateStory } from './engines/story.js';
import { renderCharacterSheet, renderCoverFile, renderPageFile } from './render/index.js';
import { CHARACTER_DIR, getManga, listCharacters, saveCharacter, saveManga } from './repo.js';
import { getSettings } from './settings.js';

const running = new Set<string>();

export function isGenerating(id: string): boolean {
  return running.has(id);
}

function characterPrompt(c: Character): string {
  return `${c.firstName} ${c.lastName} (${c.role}): ${c.appearance}, ${c.hairstyle}, ${c.outfit}${
    c.powers ? `, pouvoirs: ${c.powers}` : ''
  }`;
}

function pageFileName(number: number): string {
  return `page-${String(number).padStart(3, '0')}.png`;
}

function panelFileName(pageNumber: number, index: number): string {
  return `panel-${String(pageNumber).padStart(3, '0')}-${index + 1}.png`;
}

function panelImageDataUri(dir: string, panel: Panel): string | undefined {
  if (!panel.image) return undefined;
  const file = path.join(dir, panel.image);
  if (!fs.existsSync(file)) return undefined;
  return `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
}

/** Re-rend la page à partir de ses cases (images de diffusion incluses). */
export async function renderPage(manga: Manga, page: Page): Promise<void> {
  const dir = mangaDir(manga.id);
  const panelImages: Record<string, string> = {};
  page.panels.forEach((panel) => {
    const uri = panelImageDataUri(dir, panel);
    if (uri) panelImages[panel.id] = uri;
  });
  await renderPageFile(path.join(dir, pageFileName(page.number)), page, manga.title, manga.style, manga.characters, panelImages);
  page.image = pageFileName(page.number);
}

export async function runGeneration(mangaId: string, request: GenerateRequest): Promise<void> {
  if (running.has(mangaId)) return;
  running.add(mangaId);

  const settings = getSettings();
  const patch = (changes: Partial<Manga>): Manga | undefined => {
    const current = getManga(mangaId);
    if (!current) return undefined;
    return saveManga({ ...current, ...changes });
  };

  try {
    const manga = getManga(mangaId);
    if (!manga) return;

    patch({ status: 'generating', progress: 3, message: 'Écriture du scénario…', error: undefined });

    const library = listCharacters();
    const selected = request.characterIds?.length ? library.filter((c) => request.characterIds?.includes(c.id)) : [];
    const story = await generateStory(
      {
        prompt: request.prompt,
        pageCount: request.pageCount,
        style: request.style,
        characters: selected,
        engine: request.textEngine || settings.textEngine,
      },
      settings,
    );

    // Personnages : réutilise la bibliothèque pour garder la même référence visuelle.
    const cast: Character[] = [];
    for (const sc of story.script.characters) {
      const known = library.find(
        (c) => c.firstName.toLowerCase() === sc.firstName.toLowerCase() && c.lastName.toLowerCase() === sc.lastName.toLowerCase(),
      );
      if (known) {
        cast.push(known);
        continue;
      }
      const created = saveCharacter({
        firstName: sc.firstName,
        lastName: sc.lastName,
        role: sc.role,
        appearance: sc.appearance,
        hairstyle: sc.hairstyle,
        outfit: sc.outfit,
        personality: sc.personality,
        powers: sc.powers,
        palette: sc.palette,
      });
      await renderCharacterSheet(path.join(CHARACTER_DIR, `${created.id}.png`), created);
      cast.push(saveCharacter({ ...created, referenceImage: `${created.id}.png` }));
    }

    // Mise en page
    const pages: Page[] = [];
    let pageNumber = 1;
    story.script.chapters.forEach((chapter, chapterIndex) => {
      chapter.pages.forEach((scriptPage) => {
        if (pages.length >= request.pageCount) return;
        pages.push({
          id: crypto.randomUUID(),
          number: pageNumber,
          chapterIndex,
          title: scriptPage.title,
          layout: scriptPage.layout,
          panels: scriptPage.panels.map((panel, index) => ({
            id: crypto.randomUUID(),
            index,
            scene: panel.scene,
            characters: panel.characters,
            art: panel.art,
            seed: Math.floor(Math.random() * 1_000_000),
            prompt: `${panel.scene}. Personnages: ${panel.characters
              .map((name) => {
                const c = cast.find((x) => `${x.firstName} ${x.lastName}` === name);
                return c ? characterPrompt(c) : name;
              })
              .join(' | ')}`,
            dialogue: panel.dialogue.map((line) => ({ id: crypto.randomUUID(), ...line })),
          })),
        });
        pageNumber += 1;
      });
    });

    const chapters = story.script.chapters
      .map((chapter, index) => ({ index, title: chapter.title, summary: chapter.summary }))
      .filter((chapter) => pages.some((p) => p.chapterIndex === chapter.index));

    const imageEngine = request.imageEngine || settings.imageEngine;
    let engineImageLabel = 'Rendu procédural local (aucun modèle de diffusion)';
    let diffusion = false;
    if (imageEngine !== 'procedural') {
      const status = await sdWebuiStatus(settings);
      if (status.available) {
        diffusion = true;
        engineImageLabel = `IA de diffusion · ${settings.sdWebuiUrl}`;
      } else {
        engineImageLabel = `Rendu procédural local (moteur de diffusion indisponible : ${status.detail})`;
      }
    }

    const updated =
      patch({
        title: request.title?.trim() || story.script.title || manga.title,
        synopsis: story.script.synopsis,
        chapters,
        pages,
        characters: cast,
        engineText: story.engineLabel,
        engineImage: engineImageLabel,
        message: story.warning || 'Dessin des planches…',
        progress: 8,
      }) || manga;

    const dir = mangaDir(mangaId);
    await renderCoverFile(path.join(dir, 'cover.png'), updated.title, manga.style, cast, 42);

    const total = pages.length;
    for (let i = 0; i < pages.length; i += 1) {
      const page = pages[i];
      if (diffusion) {
        for (const panel of page.panels) {
          try {
            const buffer = await generateImage({
              prompt: panel.prompt,
              negative: 'texte, bulle, watermark, signature, visage déformé',
              seed: panel.seed || 1,
              style: manga.style,
              settings: { ...settings, imageEngine },
            });
            const file = panelFileName(page.number, panel.index);
            fs.writeFileSync(path.join(dir, file), buffer);
            panel.image = file;
          } catch {
            panel.image = undefined;
          }
        }
      }
      const snapshot = getManga(mangaId) || updated;
      await renderPage({ ...snapshot, pages, characters: cast }, page);
      patch({
        pages: [...pages],
        progress: Math.min(96, 8 + Math.round(((i + 1) / Math.max(1, total)) * 88)),
        message: `Dessin de la page ${i + 1} / ${total}…`,
      });
    }

    patch({
      pages,
      cover: 'cover.png',
      status: 'ready',
      progress: 100,
      message: story.warning ? `Manga prêt — ${story.warning}` : 'Manga prêt',
      engineText: story.engineLabel,
      engineImage: engineImageLabel,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erreur inconnue pendant la génération';
    patch({ status: 'error', error: message, message, progress: 0 });
  } finally {
    running.delete(mangaId);
  }
}

/** Régénère une case : nouvelle graine (rendu procédural) ou nouvelle image (diffusion). */
export async function regeneratePanel(mangaId: string, pageId: string, panelId: string): Promise<Manga | undefined> {
  const manga = getManga(mangaId);
  if (!manga) return undefined;
  const page = manga.pages.find((p) => p.id === pageId);
  const panel = page?.panels.find((p) => p.id === panelId);
  if (!page || !panel) return undefined;

  const settings = getSettings();
  panel.seed = Math.floor(Math.random() * 1_000_000);

  if (settings.imageEngine !== 'procedural') {
    const status = await sdWebuiStatus(settings);
    if (status.available) {
      const dir = mangaDir(mangaId);
      const buffer = await generateImage({
        prompt: panel.prompt,
        negative: 'texte, bulle, watermark, signature',
        seed: panel.seed,
        style: manga.style,
        settings,
      });
      const file = panelFileName(page.number, panel.index);
      fs.writeFileSync(path.join(dir, file), buffer);
      panel.image = file;
    }
  }

  await renderPage(manga, page);
  return saveManga(manga);
}
