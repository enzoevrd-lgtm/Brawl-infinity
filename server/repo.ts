import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Character, Manga, MangaSummary } from '../shared/types.js';
import { db, mangaDir } from './db.js';
import { DATA_DIR } from './config.js';

export const CHARACTER_DIR = path.join(DATA_DIR, 'characters');
fs.mkdirSync(CHARACTER_DIR, { recursive: true });

/* ───────────────────────────── Personnages ───────────────────────────── */

export function listCharacters(): Character[] {
  const rows = db.prepare('SELECT data FROM characters ORDER BY created_at ASC').all() as { data: string }[];
  return rows.map((r) => JSON.parse(r.data) as Character);
}

export function getCharacter(id: string): Character | undefined {
  const row = db.prepare('SELECT data FROM characters WHERE id = ?').get(id) as { data: string } | undefined;
  return row ? (JSON.parse(row.data) as Character) : undefined;
}

export function saveCharacter(input: Partial<Character> & { firstName: string }): Character {
  const existing = input.id ? getCharacter(input.id) : undefined;
  const character: Character = {
    id: existing?.id || crypto.randomUUID(),
    firstName: input.firstName,
    lastName: input.lastName ?? existing?.lastName ?? '',
    role: input.role ?? existing?.role ?? 'Personnage',
    appearance: input.appearance ?? existing?.appearance ?? '',
    hairstyle: input.hairstyle ?? existing?.hairstyle ?? 'noirs courts',
    outfit: input.outfit ?? existing?.outfit ?? 'une tenue sombre',
    personality: input.personality ?? existing?.personality ?? '',
    powers: input.powers ?? existing?.powers ?? '',
    palette: input.palette ?? existing?.palette ?? { hair: '#20202c', outfit: '#3b2f6b', skin: '#f0c9a8', accent: '#7b6cff' },
    seed: existing?.seed ?? Math.floor(Math.random() * 1_000_000),
    referenceImage: input.referenceImage ?? existing?.referenceImage,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  db.prepare(
    'INSERT INTO characters (id, data, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data',
  ).run(character.id, JSON.stringify(character), character.createdAt);
  return character;
}

export function deleteCharacter(id: string): void {
  db.prepare('DELETE FROM characters WHERE id = ?').run(id);
  const file = path.join(CHARACTER_DIR, `${id}.png`);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

/* ─────────────────────────────── Mangas ─────────────────────────────── */

interface MangaRow {
  id: string;
  data: string;
}

export function getManga(id: string): Manga | undefined {
  const row = db.prepare('SELECT id, data FROM mangas WHERE id = ?').get(id) as MangaRow | undefined;
  return row ? (JSON.parse(row.data) as Manga) : undefined;
}

export function listMangas(): MangaSummary[] {
  const rows = db
    .prepare('SELECT id, title, prompt, style, page_count, status, progress, cover, created_at, updated_at FROM mangas ORDER BY created_at DESC')
    .all() as {
    id: string;
    title: string;
    prompt: string;
    style: MangaSummary['style'];
    page_count: number;
    status: MangaSummary['status'];
    progress: number;
    cover: string | null;
    created_at: string;
    updated_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    prompt: r.prompt,
    style: r.style,
    pageCount: r.page_count,
    status: r.status,
    progress: r.progress,
    cover: r.cover || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function saveManga(manga: Manga): Manga {
  const updated: Manga = { ...manga, updatedAt: new Date().toISOString() };
  db.prepare(
    `INSERT INTO mangas (id, title, prompt, style, page_count, status, progress, cover, data, created_at, updated_at)
     VALUES (@id, @title, @prompt, @style, @pageCount, @status, @progress, @cover, @data, @createdAt, @updatedAt)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title, status = excluded.status, progress = excluded.progress,
       cover = excluded.cover, data = excluded.data, updated_at = excluded.updated_at`,
  ).run({
    id: updated.id,
    title: updated.title,
    prompt: updated.prompt,
    style: updated.style,
    pageCount: updated.pageCount,
    status: updated.status,
    progress: updated.progress,
    cover: updated.cover ?? null,
    data: JSON.stringify(updated),
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  });
  return updated;
}

export function createManga(input: Pick<Manga, 'title' | 'prompt' | 'style' | 'pageCount'>): Manga {
  const now = new Date().toISOString();
  const manga: Manga = {
    id: crypto.randomUUID(),
    title: input.title,
    prompt: input.prompt,
    style: input.style,
    pageCount: input.pageCount,
    status: 'draft',
    progress: 0,
    message: 'En attente de génération',
    synopsis: '',
    chapters: [],
    pages: [],
    characters: [],
    engineText: '',
    engineImage: '',
    createdAt: now,
    updatedAt: now,
  };
  return saveManga(manga);
}

export function deleteManga(id: string): void {
  db.prepare('DELETE FROM mangas WHERE id = ?').run(id);
  fs.rmSync(mangaDir(id), { recursive: true, force: true });
}

export function mangaFilePath(id: string, file: string): string | undefined {
  const safe = path.basename(file);
  const full = path.join(mangaDir(id), safe);
  return fs.existsSync(full) ? full : undefined;
}
