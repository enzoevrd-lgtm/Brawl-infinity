import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import type { EngineSettings, GenerateRequest } from '../shared/types.js';
import { PORT } from './config.js';
import { runGeneration, regeneratePanel, renderPage } from './generator.js';
import { sdWebuiStatus } from './engines/image.js';
import { textEngineStatus } from './engines/story.js';
import { renderCharacterSheet } from './render/index.js';
import {
  CHARACTER_DIR,
  createManga,
  deleteCharacter,
  deleteManga,
  getCharacter,
  getManga,
  listCharacters,
  listMangas,
  mangaFilePath,
  saveCharacter,
  saveManga,
} from './repo.js';
import { getSettings, saveSettings } from './settings.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '32mb' }));

const wrap =
  (handler: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };

/* ─────────────────────────────── Santé ─────────────────────────────── */

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'manga-ai-studio', time: new Date().toISOString() });
});

/* ──────────────────────────── Personnages ──────────────────────────── */

app.get('/api/characters', (_req, res) => {
  res.json(listCharacters());
});

app.post(
  '/api/characters',
  wrap(async (req, res) => {
    const body = req.body as { firstName?: string };
    if (!body.firstName || !body.firstName.trim()) {
      res.status(400).json({ error: 'Le prénom est obligatoire' });
      return;
    }
    let character = saveCharacter(req.body);
    await renderCharacterSheet(path.join(CHARACTER_DIR, `${character.id}.png`), character);
    character = saveCharacter({ ...character, referenceImage: `${character.id}.png` });
    res.status(201).json(character);
  }),
);

app.delete('/api/characters/:id', (req, res) => {
  deleteCharacter(req.params.id);
  res.status(204).end();
});

app.get(
  '/api/characters/:id/image',
  wrap(async (req, res) => {
    const character = getCharacter(req.params.id);
    if (!character) {
      res.status(404).end();
      return;
    }
    let file = path.join(CHARACTER_DIR, character.referenceImage || `${character.id}.png`);
    if (!fs.existsSync(file)) {
      await renderCharacterSheet(file, character);
      saveCharacter({ ...character, referenceImage: `${character.id}.png` });
      file = path.join(CHARACTER_DIR, `${character.id}.png`);
    }
    res.sendFile(file);
  }),
);

/* ─────────────────────────────── Mangas ─────────────────────────────── */

app.get('/api/mangas', (_req, res) => {
  res.json(listMangas());
});

app.post(
  '/api/mangas',
  wrap(async (req, res) => {
    const body = req.body as GenerateRequest;
    const prompt = (body.prompt || '').trim();
    if (prompt.length < 10) {
      res.status(400).json({ error: 'Décrivez votre histoire en quelques mots (10 caractères minimum).' });
      return;
    }
    const allowed = [5, 10, 20, 30, 50, 100];
    const pageCount = allowed.includes(body.pageCount) ? body.pageCount : 10;
    const manga = createManga({
      title: body.title?.trim() || 'Nouveau manga',
      prompt,
      style: body.style || 'manga-bw',
      pageCount,
    });
    void runGeneration(manga.id, { ...body, prompt, pageCount });
    res.status(201).json(getManga(manga.id));
  }),
);

app.get('/api/mangas/:id', (req, res) => {
  const manga = getManga(req.params.id);
  if (!manga) {
    res.status(404).json({ error: 'Manga introuvable' });
    return;
  }
  res.json(manga);
});

app.put(
  '/api/mangas/:id',
  wrap(async (req, res) => {
    const manga = getManga(req.params.id);
    if (!manga) {
      res.status(404).json({ error: 'Manga introuvable' });
      return;
    }
    const body = req.body as {
      title?: string;
      synopsis?: string;
      pages?: typeof manga.pages;
      chapters?: typeof manga.chapters;
      rerenderPageIds?: string[];
    };
    const previousNumbers = new Map(manga.pages.map((p) => [p.id, p.number]));

    if (typeof body.title === 'string' && body.title.trim()) manga.title = body.title.trim();
    if (typeof body.synopsis === 'string') manga.synopsis = body.synopsis;
    if (Array.isArray(body.chapters)) manga.chapters = body.chapters;
    if (Array.isArray(body.pages)) {
      manga.pages = body.pages.map((page, index) => ({ ...page, number: index + 1 }));
    }
    saveManga(manga);

    const rerender = new Set(body.rerenderPageIds || []);
    for (const page of manga.pages) {
      if (rerender.has(page.id) || previousNumbers.get(page.id) !== page.number) {
        await renderPage(manga, page);
      }
    }
    res.json(saveManga(manga));
  }),
);

app.delete('/api/mangas/:id', (req, res) => {
  deleteManga(req.params.id);
  res.status(204).end();
});

app.post('/api/mangas/:id/generate', (req, res) => {
  const manga = getManga(req.params.id);
  if (!manga) {
    res.status(404).json({ error: 'Manga introuvable' });
    return;
  }
  void runGeneration(manga.id, {
    prompt: manga.prompt,
    pageCount: manga.pageCount,
    style: manga.style,
    title: manga.title,
    characterIds: manga.characters.map((c) => c.id),
  });
  res.json({ status: 'generating' });
});

app.post(
  '/api/mangas/:id/pages/:pageId/render',
  wrap(async (req, res) => {
    const manga = getManga(req.params.id);
    const page = manga?.pages.find((p) => p.id === req.params.pageId);
    if (!manga || !page) {
      res.status(404).json({ error: 'Page introuvable' });
      return;
    }
    await renderPage(manga, page);
    res.json(saveManga(manga));
  }),
);

app.post(
  '/api/mangas/:id/pages/:pageId/panels/:panelId/regenerate',
  wrap(async (req, res) => {
    const manga = await regeneratePanel(req.params.id, req.params.pageId, req.params.panelId);
    if (!manga) {
      res.status(404).json({ error: 'Case introuvable' });
      return;
    }
    res.json(manga);
  }),
);

app.get('/api/mangas/:id/files/:file', (req, res) => {
  const file = mangaFilePath(req.params.id, req.params.file);
  if (!file) {
    res.status(404).end();
    return;
  }
  res.sendFile(file);
});

/* ─────────────────────────────── Réglages ──────────────────────────── */

app.get('/api/settings', (_req, res) => {
  const settings = getSettings();
  res.json({ ...settings, openaiApiKey: settings.openaiApiKey ? '***' : '', imageApiKey: settings.imageApiKey ? '***' : '' });
});

app.put('/api/settings', (req, res) => {
  const body = req.body as Partial<EngineSettings>;
  const patch: Partial<EngineSettings> = { ...body };
  if (patch.openaiApiKey === '***') delete patch.openaiApiKey;
  if (patch.imageApiKey === '***') delete patch.imageApiKey;
  res.json(saveSettings(patch));
});

app.get(
  '/api/engines/status',
  wrap(async (_req, res) => {
    const settings = getSettings();
    const [text, image] = await Promise.all([textEngineStatus(settings), sdWebuiStatus(settings)]);
    res.json({
      text,
      image: {
        available: image.available,
        label: image.available ? `Stable Diffusion · ${settings.sdWebuiUrl}` : 'Rendu procédural local',
        detail: image.detail,
      },
    });
  }),
);

/* ────────────────────────── Client compilé (prod) ──────────────────── */

const distDir = path.resolve('dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[api]', error.message);
  res.status(500).json({ error: error.message });
});

/* ─────────────────────── Personnages de démonstration ─────────────── */

if (listCharacters().length === 0) {
  [
    {
      firstName: 'Kaito',
      lastName: 'Kurosawa',
      role: 'Héros',
      appearance: 'Grand, déterminé, une cicatrice fine sur la joue gauche.',
      hairstyle: 'noirs en piques',
      outfit: 'une veste de cuir noire',
      personality: 'Courageux, têtu, incapable d’abandonner un ami.',
      powers: 'maîtrise du feu',
      palette: { hair: '#1d1d27', outfit: '#3b2f6b', skin: '#f0c9a8', accent: '#ff6b35' },
    },
    {
      firstName: 'Yuna',
      lastName: 'Hoshino',
      role: 'Alliée',
      appearance: 'Petite, regard vif, un carnet de croquis toujours à la main.',
      hairstyle: 'argentés longs',
      outfit: 'une veste claire et une écharpe verte',
      personality: 'Loyale, bavarde, stratège du groupe.',
      powers: 'analyse instantanée des combats',
      palette: { hair: '#d9d5ea', outfit: '#2f7d63', skin: '#f3d2b4', accent: '#6bff9e' },
    },
    {
      firstName: 'Ren',
      lastName: 'Okada',
      role: 'Antagoniste',
      appearance: 'Silhouette immense, yeux pâles, sourire calme et glacé.',
      hairstyle: 'blancs en bataille',
      outfit: 'une cape sombre à liseré violet',
      personality: 'Patient, calculateur, persuadé d’avoir raison.',
      powers: 'marche des ombres',
      palette: { hair: '#e8e6f5', outfit: '#231a33', skin: '#cbb6d8', accent: '#9d7bff' },
    },
  ].forEach((seed) => {
    const created = saveCharacter(seed);
    void renderCharacterSheet(path.join(CHARACTER_DIR, `${created.id}.png`), created).then(() =>
      saveCharacter({ ...created, referenceImage: `${created.id}.png` }),
    );
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[manga-ai-studio] API prête sur http://0.0.0.0:${PORT}`);
});
