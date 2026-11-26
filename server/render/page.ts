import type { Bubble, Character, MangaStyle, Page } from '../../shared/types.js';
import { MARGIN, PAGE_HEIGHT, PAGE_WIDTH, panelRects, type Rect } from '../../shared/layout.js';
import { escapeXml, isMono, panelArt } from './art.js';

export { PAGE_HEIGHT, PAGE_WIDTH };
export { panelRects };

const FONT = 'DejaVu Sans, Verdana, sans-serif';

function estimateWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.54;
}

function wrapText(text: string, maxWidth: number, fontSize: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateWidth(candidate, fontSize) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  });
  if (current) lines.push(current);
  return lines;
}

function fitText(text: string, maxWidth: number, maxHeight: number): { fontSize: number; lines: string[] } {
  for (let size = 26; size >= 11; size -= 1) {
    const lines = wrapText(text, maxWidth, size);
    if (lines.length * size * 1.22 <= maxHeight) return { fontSize: size, lines };
  }
  return { fontSize: 11, lines: wrapText(text, maxWidth, 11) };
}

function bubbleShape(b: Bubble, rect: Rect): string {
  const x = rect.x;
  const y = rect.y;
  const w = rect.w;
  const h = rect.h;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ink = '#14141a';

  if (b.type === 'narration') {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fffef7" stroke="${ink}" stroke-width="4"/>
      <rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="none" stroke="${ink}" stroke-width="1.5"/>`;
  }
  if (b.type === 'thought') {
    const puffs = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return `<circle cx="${(cx + Math.cos(a) * w * 0.42).toFixed(1)}" cy="${(cy + Math.sin(a) * h * 0.42).toFixed(1)}" r="${(Math.min(w, h) * 0.16).toFixed(1)}" fill="#fff"/>`;
    }).join('');
    return `${puffs}<ellipse cx="${cx}" cy="${cy}" rx="${w * 0.42}" ry="${h * 0.4}" fill="#fff" stroke="${ink}" stroke-width="3" stroke-dasharray="9 7"/>`;
  }
  const tailX = b.x < 50 ? x + w * 0.22 : x + w * 0.78;
  const tail = `<path d="M${tailX} ${y + h - 6} L${tailX - 26} ${y + h + 34} L${tailX + 18} ${y + h - 14} Z" fill="#fff" stroke="${ink}" stroke-width="4"/>`;
  return `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" fill="#fff" stroke="${ink}" stroke-width="4"/>${tail}`;
}

function starburst(cx: number, cy: number, rx: number, ry: number): string {
  const points: string[] = [];
  const spikes = 14;
  for (let i = 0; i < spikes * 2; i += 1) {
    const angle = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const factor = i % 2 === 0 ? 1 : 0.82;
    points.push(`${(cx + Math.cos(angle) * rx * factor).toFixed(1)},${(cy + Math.sin(angle) * ry * factor).toFixed(1)}`);
  }
  return `<polygon points="${points.join(' ')}" fill="#fff" stroke="#14141a" stroke-width="4"/>`;
}

function bubbleSvg(b: Bubble, panel: Rect): string {
  const x = panel.x + (b.x / 100) * panel.w;
  const y = panel.y + (b.y / 100) * panel.h;
  const w = (b.w / 100) * panel.w;
  const h = (b.h / 100) * panel.h;
  const rect: Rect = { x, y, w, h };
  const pad = Math.min(w, h) * 0.16;
  const shape = b.type === 'shout' ? starburst(x + w / 2, y + h / 2, w / 2, h / 2) : bubbleShape(b, rect);
  const { fontSize, lines } = fitText(b.text, w - pad * 2, h - pad * 2);
  const lineHeight = fontSize * 1.22;
  const startY = y + h / 2 - ((lines.length - 1) * lineHeight) / 2;
  const text = lines
    .map(
      (line, i) =>
        `<text x="${(x + w / 2).toFixed(1)}" y="${(startY + i * lineHeight).toFixed(1)}" font-family="${FONT}" font-size="${fontSize}" font-weight="${b.type === 'shout' ? 700 : 500}" fill="#14141a" text-anchor="middle" dominant-baseline="middle">${escapeXml(line)}</text>`,
    )
    .join('');
  return `<g>${shape}${text}</g>`;
}

export interface PageRenderInput {
  page: Page;
  mangaTitle: string;
  style: MangaStyle;
  cast: Character[];
  /** images générées par un modèle de diffusion, indexées par identifiant de case */
  panelImages?: Record<string, string>;
}

export function pageSvg({ page, mangaTitle, style, cast, panelImages }: PageRenderInput): string {
  const rects = panelRects(page.panels.length, page.layout);
  const panels = page.panels
    .map((panel, i) => {
      const rect = rects[i] ?? rects[rects.length - 1];
      const castForPanel = panel.characters
        .map((name) => cast.find((c) => `${c.firstName} ${c.lastName}`.toLowerCase() === name.toLowerCase() || c.firstName === name))
        .filter((c): c is Character => Boolean(c));
      const proceduralArt = panelArt({
        style,
        background: panel.art.background,
        effects: panel.art.effects,
        emotion: panel.art.emotion,
        shot: panel.art.shot,
        characters: castForPanel.length ? castForPanel : cast.slice(0, 1),
        seed: panel.seed ?? (panel.index + 1) * 977 + page.number * 31,
      });
      const scale = Math.max(rect.w / 1000, rect.h / 1000);
      const tx = rect.x - ((1000 * scale - rect.w) / 2);
      const ty = rect.y - ((1000 * scale - rect.h) / 2);
      const clipId = `clip-${page.number}-${i}`;
      const generated = panelImages?.[panel.id];
      const art = generated
        ? `<image href="${generated}" x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" preserveAspectRatio="xMidYMid slice"/>`
        : `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${scale.toFixed(4)})">${proceduralArt}</g>`;
      return `<defs><clipPath id="${clipId}"><rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}"/></clipPath></defs>
        <g clip-path="url(#${clipId})">${art}</g>
        <rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" fill="none" stroke="#14141a" stroke-width="7"/>
        ${panel.dialogue.map((b) => bubbleSvg(b, rect)).join('')}`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" viewBox="0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}">
    <rect width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" fill="#ffffff"/>
    ${panels}
    <text x="${PAGE_WIDTH / 2}" y="${PAGE_HEIGHT - 20}" font-family="${FONT}" font-size="24" fill="#6b6b7a" text-anchor="middle">${escapeXml(mangaTitle)} — page ${page.number}</text>
  </svg>`;
}

export interface CoverRenderInput {
  title: string;
  style: MangaStyle;
  cast: Character[];
  seed: number;
}

export function coverSvg({ title, style, cast, seed }: CoverRenderInput): string {
  const accent = cast[0]?.palette.accent || '#7b6cff';
  const mono = isMono(style);
  const bgTop = mono ? '#111116' : '#120b2b';
  const bgBottom = mono ? '#2c2c38' : '#2b1a5e';
  const art = panelArt({
    style,
    background: mono ? 'void' : 'city-night',
    effects: 'etincelles',
    emotion: 'determined',
    shot: 'medium',
    characters: cast.slice(0, 2),
    seed,
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" viewBox="0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${bgTop}"/><stop offset="100%" stop-color="${bgBottom}"/></linearGradient></defs>
    <rect width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" fill="url(#bg)"/>
    <g opacity="0.9" transform="translate(0 260) scale(1.24)">${art}</g>
    <rect y="${PAGE_HEIGHT - 520}" width="${PAGE_WIDTH}" height="520" fill="#08060f" opacity="0.72"/>
    <text x="${MARGIN}" y="${PAGE_HEIGHT - 330}" font-family="${FONT}" font-size="34" letter-spacing="8" fill="${accent}" font-weight="700">MANGA AI STUDIO</text>
    <text x="${MARGIN}" y="${PAGE_HEIGHT - 200}" font-family="${FONT}" font-size="88" font-weight="800" fill="#ffffff">${escapeXml(
      title.length > 22 ? `${title.slice(0, 21)}…` : title,
    )}</text>
    <text x="${MARGIN}" y="${PAGE_HEIGHT - 120}" font-family="${FONT}" font-size="28" fill="#c9c4e8">${escapeXml(cast.map((c) => `${c.firstName} ${c.lastName}`).slice(0, 3).join(' · '))}</text>
    <rect x="${MARGIN}" y="${PAGE_HEIGHT - 88}" width="120" height="6" fill="${accent}"/>
  </svg>`;
}
