import sharp from 'sharp';
import type { Character, MangaStyle, Page } from '../../shared/types.js';
import { escapeXml, isMono, panelArt, shade } from './art.js';
import { coverSvg, pageSvg } from './page.js';

async function toImage(svg: string, file: string, mono: boolean, format: 'png' | 'jpeg' = 'png'): Promise<void> {
  let pipeline = sharp(Buffer.from(svg), { density: 144 });
  if (mono) pipeline = pipeline.grayscale();
  if (format === 'jpeg') pipeline = pipeline.jpeg({ quality: 92 });
  else pipeline = pipeline.png({ compressionLevel: 6 });
  await pipeline.toFile(file);
}

export async function renderPageFile(
  file: string,
  page: Page,
  mangaTitle: string,
  style: MangaStyle,
  cast: Character[],
  panelImages?: Record<string, string>,
): Promise<void> {
  await toImage(pageSvg({ page, mangaTitle, style, cast, panelImages }), file, isMono(style));
}

export async function renderCoverFile(
  file: string,
  title: string,
  style: MangaStyle,
  cast: Character[],
  seed: number,
): Promise<void> {
  await toImage(coverSvg({ title, style, cast, seed }), file, isMono(style));
}

export async function renderPanelFile(
  file: string,
  panel: Page['panels'][number],
  style: MangaStyle,
  cast: Character[],
  seed: number,
): Promise<void> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
    <rect width="1000" height="1000" fill="#ffffff"/>
    ${panelArt({
      style,
      background: panel.art.background,
      effects: panel.art.effects,
      emotion: panel.art.emotion,
      shot: panel.art.shot,
      characters: cast,
      seed,
    })}
  </svg>`;
  await toImage(svg, file, isMono(style));
}

/** Planche de référence d'un personnage : garantit la cohérence visuelle. */
export async function renderCharacterSheet(file: string, c: Character): Promise<void> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#171129"/><stop offset="100%" stop-color="#241a45"/></linearGradient></defs>
    <rect width="900" height="1200" fill="url(#bg)"/>
    <rect x="40" y="40" width="820" height="1120" fill="none" stroke="#6d5bd0" stroke-width="3"/>
    <g transform="translate(0 140)">${panelArt({
      style: 'manga-color',
      background: 'interior',
      effects: '',
      emotion: 'determined',
      shot: 'medium',
      characters: [c],
      seed: c.seed,
    })}</g>
    <text x="60" y="120" font-family="DejaVu Sans, Verdana, sans-serif" font-size="40" font-weight="700" fill="#ffffff">${escapeXml(
      `${c.firstName} ${c.lastName}`,
    )}</text>
    <text x="60" y="165" font-family="DejaVu Sans, Verdana, sans-serif" font-size="22" fill="#b6aee8">${escapeXml(
      c.role || 'Personnage',
    )}</text>
    <g transform="translate(60 960)">
      ${[
        ['Cheveux', c.palette.hair],
        ['Tenue', c.palette.outfit],
        ['Peau', c.palette.skin],
        ['Pouvoir', c.palette.accent],
      ]
        .map(
          ([label, color], i) =>
            `<g transform="translate(${i * 190} 0)"><rect width="70" height="70" rx="10" fill="${color}" stroke="${shade(
              String(color),
              -0.4,
            )}" stroke-width="3"/><text x="0" y="100" font-family="DejaVu Sans" font-size="18" fill="#ded9ff">${escapeXml(
              String(label),
            )}</text></g>`,
        )
        .join('')}
    </g>
    <text x="60" y="1110" font-family="DejaVu Sans, Verdana, sans-serif" font-size="20" fill="#cfc8f5">${escapeXml(
      [c.appearance, c.hairstyle, c.outfit, c.powers].filter(Boolean).join(' · ').slice(0, 120),
    )}</text>
  </svg>`;
  await toImage(svg, file, false);
}
