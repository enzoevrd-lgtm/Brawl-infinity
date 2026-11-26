import type { Character, MangaStyle } from '../../shared/types.js';

/** Générateur pseudo-aléatoire déterministe : même graine = même dessin. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const MONO_STYLES: MangaStyle[] = ['manga-bw', 'seinen'];

export function isMono(style: MangaStyle): boolean {
  return MONO_STYLES.includes(style);
}

interface Tint {
  sky: string;
  sky2: string;
  warm: string;
  accent: string;
}

function tint(style: MangaStyle, night: boolean): Tint {
  const color = !['manga-bw', 'seinen'].includes(style);
  if (!color) {
    return {
      sky: night ? '#2b2b33' : '#f4f4f6',
      sky2: night ? '#4a4a55' : '#d9d9de',
      warm: night ? '#6b6b78' : '#ffffff',
      accent: '#9a9aa6',
    };
  }
  return {
    sky: night ? '#151b3d' : '#e6f0ff',
    sky2: night ? '#2c2a63' : '#a9c8ff',
    warm: night ? '#4a3f7a' : '#ffe3a8',
    accent: '#7b6cff',
  };
}

function gradient(id: string, from: string, to: string, vertical = true): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">
    <stop offset="0%" stop-color="${from}"/><stop offset="100%" stop-color="${to}"/></linearGradient>`;
}

function background(kind: string, style: MangaStyle, seed: number): string {
  const night = /night|nuit/i.test(kind);
  const t = tint(style, night);
  const r = rng(seed);
  const defs: string[] = [gradient('sky', t.sky, t.sky2)];
  let shapes = `<rect width="1000" height="1000" fill="url(#sky)"/>`;

  const sun = night
    ? `<circle cx="790" cy="180" r="70" fill="#f7f4d8" opacity="0.9"/><circle cx="770" cy="160" r="68" fill="${t.sky}" opacity="0.55"/>`
    : `<circle cx="800" cy="170" r="85" fill="${t.warm}" opacity="0.9"/>`;
  const clouds = Array.from({ length: 4 }, (_, i) => {
    const cx = 120 + i * 240 + r() * 90;
    const cy = 90 + r() * 160;
    const s = 0.7 + r() * 0.7;
    return `<g opacity="${night ? 0.25 : 0.65}" fill="#ffffff" transform="translate(${cx} ${cy}) scale(${s})">
      <ellipse cx="0" cy="0" rx="95" ry="34"/><ellipse cx="-55" cy="12" rx="55" ry="24"/><ellipse cx="55" cy="10" rx="62" ry="26"/></g>`;
  }).join('');

  const buildings = (fill: string, base: number, h: number) =>
    Array.from({ length: 12 }, (_, i) => {
      const w = 60 + r() * 70;
      const x = i * 88 - 20;
      const bh = base + r() * h;
      return `<rect x="${x.toFixed(0)}" y="${(1000 - bh).toFixed(0)}" width="${w.toFixed(0)}" height="${bh.toFixed(0)}" fill="${fill}"/>`;
    }).join('');

  const trees = Array.from({ length: 7 }, (_, i) => {
    const x = 40 + i * 145 + r() * 40;
    const h = 260 + r() * 220;
    return `<g><rect x="${x}" y="${1000 - h}" width="26" height="${h}" fill="${night ? '#1b1f33' : '#6b4a32'}"/>
      <circle cx="${x + 13}" cy="${1000 - h - 30}" r="${70 + r() * 40}" fill="${night ? '#1f2740' : '#3f7d4f'}"/>
      <circle cx="${x - 30}" cy="${1000 - h + 30}" r="${50 + r() * 30}" fill="${night ? '#232c48' : '#4a8f5b'}"/></g>`;
  }).join('');

  switch (kind) {
    case 'city':
    case 'city-night':
      shapes += buildings(night ? '#101528' : '#9fb0cc', 220, 380);
      if (night) shapes += Array.from({ length: 40 }, () => {
        const x = r() * 1000;
        const y = 520 + r() * 460;
        return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="8" height="12" fill="#ffe9a8" opacity="0.85"/>`;
      }).join('');
      break;
    case 'forest':
      shapes += trees + `<rect y="880" width="1000" height="120" fill="${night ? '#141a2c' : '#4d7a4f'}"/>`;
      break;
    case 'village':
      shapes += `<g fill="${night ? '#151a2e' : '#b46a4a'}">
        <path d="M120 880 L200 760 L280 880 Z"/><path d="M320 880 L400 745 L480 880 Z"/>
        <path d="M620 880 L710 750 L800 880 Z"/><rect x="150" y="880" width="120" height="90"/><rect x="650" y="880" width="140" height="90"/></g>`;
      shapes += `<rect y="900" width="1000" height="100" fill="${night ? '#0e1324' : '#6f8f5c'}"/>`;
      break;
    case 'school':
      shapes += `<rect x="140" y="420" width="720" height="480" fill="${night ? '#1b2138' : '#d9d2c4'}"/>
        <rect x="140" y="420" width="720" height="480" fill="none" stroke="${night ? '#0d1122' : '#8f887a'}" stroke-width="10"/>
        ${Array.from({ length: 12 }, (_, i) => {
          const x = 190 + (i % 4) * 165;
          const y = 480 + Math.floor(i / 4) * 130;
          return `<rect x="${x}" y="${y}" width="100" height="80" fill="${night ? '#ffe9a8' : '#9fc4e8'}" opacity="0.9"/>`;
        }).join('')}
        <rect y="900" width="1000" height="100" fill="${night ? '#0d1122' : '#8e9a86'}"/>`;
      break;
    case 'interior':
      shapes += `<rect width="1000" height="1000" fill="${night ? '#20263c' : '#efe6d8'}"/>
        <rect y="720" width="1000" height="280" fill="${night ? '#171c2e' : '#cbb99f'}"/>
        <rect x="640" y="220" width="280" height="300" fill="${night ? '#3a4470' : '#bcd8f2'}" stroke="${night ? '#12172a' : '#8a7a63'}" stroke-width="12"/>
        <line x1="780" y1="220" x2="780" y2="520" stroke="${night ? '#12172a' : '#8a7a63'}" stroke-width="10"/>`;
      break;
    case 'arena':
      shapes += `<ellipse cx="500" cy="930" rx="520" ry="150" fill="${night ? '#171d33' : '#b7a58d'}"/>
        ${Array.from({ length: 60 }, (_, i) => {
          const x = 20 + i * 17;
          return `<circle cx="${x}" cy="${700 + (i % 5) * 14}" r="12" fill="${night ? '#2b3452' : '#7c6f60'}"/>`;
        }).join('')}`;
      break;
    case 'void':
      shapes = `<rect width="1000" height="1000" fill="#0b0f22"/>
        ${Array.from({ length: 90 }, () => `<circle cx="${(r() * 1000).toFixed(0)}" cy="${(r() * 1000).toFixed(0)}" r="${(r() * 2.5).toFixed(1)}" fill="#dbe3ff" opacity="${(0.3 + r() * 0.7).toFixed(2)}"/>`).join('')}`;
      break;
    default:
      shapes += sun + clouds + `<rect y="820" width="1000" height="180" fill="${night ? '#131829' : '#7fa86a'}"/>`;
  }
  return `<defs>${defs.join('')}</defs>${shapes}`;
}

function hairShape(hairstyle: string, r: number, cx: number, cy: number, color: string, dark: string): string {
  const s = hairstyle.toLowerCase();
  if (s.includes('pique') || s.includes('spiky')) {
    return `<path d="M${cx - r * 1.1} ${cy - r * 0.1} L${cx - r * 1.35} ${cy - r * 1.1} L${cx - r * 0.7} ${cy - r * 0.85}
      L${cx - r * 0.5} ${cy - r * 1.6} L${cx + r * 0.1} ${cy - r * 1.05} L${cx + r * 0.55} ${cy - r * 1.65}
      L${cx + r * 0.85} ${cy - r * 0.9} L${cx + r * 1.3} ${cy - r * 1.15} L${cx + r * 1.05} ${cy - r * 0.1}
      Q${cx} ${cy - r * 0.75} ${cx - r * 1.1} ${cy - r * 0.1} Z" fill="${color}"/>`;
  }
  if (s.includes('long') || s.includes('long')) {
    return `<path d="M${cx - r * 1.05} ${cy - r * 0.6} Q${cx - r * 1.35} ${cy + r * 1.6} ${cx - r * 0.8} ${cy + r * 2.2}
      L${cx - r * 0.55} ${cy + r * 0.4} Q${cx} ${cy - r * 1.1} ${cx + r * 0.55} ${cy + r * 0.4}
      L${cx + r * 0.8} ${cy + r * 2.2} Q${cx + r * 1.35} ${cy + r * 1.6} ${cx + r * 1.05} ${cy - r * 0.6}
      Q${cx} ${cy - r * 1.7} ${cx - r * 1.05} ${cy - r * 0.6} Z" fill="${color}"/>`;
  }
  if (s.includes('queue') || s.includes('ponytail')) {
    return `<path d="M${cx + r * 0.9} ${cy - r * 0.3} Q${cx + r * 2.1} ${cy + r * 0.5} ${cx + r * 1.5} ${cy + r * 2.4}
      Q${cx + r * 0.9} ${cy + r * 1.2} ${cx + r * 0.7} ${cy + r * 0.4} Z" fill="${color}"/>
      <path d="M${cx - r * 1.1} ${cy - r * 0.2} Q${cx} ${cy - r * 1.75} ${cx + r * 1.1} ${cy - r * 0.2}
      Q${cx + r * 0.6} ${cy - r * 0.85} ${cx - r * 0.6} ${cy - r * 0.85} Z" fill="${color}"/>`;
  }
  if (s.includes('bob') || s.includes('court')) {
    return `<path d="M${cx - r * 1.1} ${cy - r * 0.15} Q${cx - r * 1.2} ${cy + r * 0.95} ${cx - r * 0.85} ${cy + r * 1.05}
      Q${cx - r * 0.95} ${cy - r * 0.35} ${cx} ${cy - r * 0.45} Q${cx + r * 0.95} ${cy - r * 0.35} ${cx + r * 0.85} ${cy + r * 1.05}
      Q${cx + r * 1.2} ${cy + r * 0.95} ${cx + r * 1.1} ${cy - r * 0.15} Q${cx} ${cy - r * 1.8} ${cx - r * 1.1} ${cy - r * 0.15} Z" fill="${color}"/>`;
  }
  return `<path d="M${cx - r * 1.08} ${cy - r * 0.2} Q${cx - r * 1.2} ${cy - r * 1.6} ${cx} ${cy - r * 1.6}
    Q${cx + r * 1.2} ${cy - r * 1.6} ${cx + r * 1.08} ${cy - r * 0.2} Q${cx + r * 0.5} ${cy - r * 0.9} ${cx - r * 0.5} ${cy - r * 0.9} Z" fill="${color}"/>
    <path d="M${cx - r * 0.5} ${cy - r * 1.05} Q${cx} ${cy - r * 1.45} ${cx + r * 0.5} ${cy - r * 1.0}" stroke="${dark}" stroke-width="${r * 0.08}" fill="none"/>`;
}

function face(emotion: string, r: number, cx: number, cy: number, ink: string): string {
  const e = emotion.toLowerCase();
  const eyeY = cy + r * 0.12;
  const ex = r * 0.42;
  const brow = (dir: number) =>
    `<line x1="${cx - ex + dir * r * 0.18}" y1="${eyeY - r * 0.42}" x2="${cx - ex + r * 0.3}" y2="${eyeY - r * 0.5}" stroke="${ink}" stroke-width="${r * 0.11}" stroke-linecap="round"/>`;
  const brows = `${brow(0)}<line x1="${cx + ex - r * 0.3}" y1="${eyeY - r * 0.5}" x2="${cx + ex - r * 0.18}" y2="${eyeY - r * 0.42}" stroke="${ink}" stroke-width="${r * 0.11}" stroke-linecap="round"/>`;

  if (e.includes('surpris') || e.includes('fear') || e.includes('peur')) {
    return `${brows}
      <ellipse cx="${cx - ex}" cy="${eyeY}" rx="${r * 0.19}" ry="${r * 0.24}" fill="#fff" stroke="${ink}" stroke-width="${r * 0.07}"/>
      <ellipse cx="${cx + ex}" cy="${eyeY}" rx="${r * 0.19}" ry="${r * 0.24}" fill="#fff" stroke="${ink}" stroke-width="${r * 0.07}"/>
      <circle cx="${cx - ex}" cy="${eyeY}" r="${r * 0.1}" fill="${ink}"/><circle cx="${cx + ex}" cy="${eyeY}" r="${r * 0.1}" fill="${ink}"/>
      <ellipse cx="${cx}" cy="${cy + r * 0.6}" rx="${r * 0.14}" ry="${r * 0.18}" fill="${ink}"/>`;
  }
  if (e.includes('colère') || e.includes('angry') || e.includes('determined') || e.includes('détermin')) {
    return `<line x1="${cx - ex - r * 0.12}" y1="${eyeY - r * 0.3}" x2="${cx - ex + r * 0.26}" y2="${eyeY - r * 0.52}" stroke="${ink}" stroke-width="${r * 0.13}" stroke-linecap="round"/>
      <line x1="${cx + ex + r * 0.12}" y1="${eyeY - r * 0.3}" x2="${cx + ex - r * 0.26}" y2="${eyeY - r * 0.52}" stroke="${ink}" stroke-width="${r * 0.13}" stroke-linecap="round"/>
      <path d="M${cx - ex - r * 0.18} ${eyeY + r * 0.02} q${r * 0.18} ${-r * 0.16} ${r * 0.36} 0" stroke="${ink}" stroke-width="${r * 0.1}" fill="none" stroke-linecap="round"/>
      <path d="M${cx + ex - r * 0.18} ${eyeY + r * 0.02} q${r * 0.18} ${-r * 0.16} ${r * 0.36} 0" stroke="${ink}" stroke-width="${r * 0.1}" fill="none" stroke-linecap="round"/>
      <path d="M${cx - r * 0.22} ${cy + r * 0.62} q${r * 0.22} ${-r * 0.12} ${r * 0.44} 0" stroke="${ink}" stroke-width="${r * 0.09}" fill="none" stroke-linecap="round"/>`;
  }
  if (e.includes('triste') || e.includes('sad')) {
    return `${brows}
      <ellipse cx="${cx - ex}" cy="${eyeY}" rx="${r * 0.15}" ry="${r * 0.2}" fill="${ink}"/>
      <ellipse cx="${cx + ex}" cy="${eyeY}" rx="${r * 0.15}" ry="${r * 0.2}" fill="${ink}"/>
      <path d="M${cx - r * 0.2} ${cy + r * 0.66} q${r * 0.2} ${r * 0.12} ${r * 0.4} 0" stroke="${ink}" stroke-width="${r * 0.09}" fill="none" stroke-linecap="round"/>`;
  }
  if (e.includes('joie') || e.includes('happy') || e.includes('sourire')) {
    return `<path d="M${cx - ex - r * 0.16} ${eyeY} q${r * 0.16} ${-r * 0.22} ${r * 0.32} 0" stroke="${ink}" stroke-width="${r * 0.1}" fill="none" stroke-linecap="round"/>
      <path d="M${cx + ex - r * 0.16} ${eyeY} q${r * 0.16} ${-r * 0.22} ${r * 0.32} 0" stroke="${ink}" stroke-width="${r * 0.1}" fill="none" stroke-linecap="round"/>
      <path d="M${cx - r * 0.24} ${cy + r * 0.55} q${r * 0.24} ${r * 0.26} ${r * 0.48} 0" stroke="${ink}" stroke-width="${r * 0.1}" fill="none" stroke-linecap="round"/>`;
  }
  return `${brows}
    <ellipse cx="${cx - ex}" cy="${eyeY}" rx="${r * 0.16}" ry="${r * 0.21}" fill="${ink}"/>
    <ellipse cx="${cx + ex}" cy="${eyeY}" rx="${r * 0.16}" ry="${r * 0.21}" fill="${ink}"/>
    <circle cx="${cx - ex + r * 0.06}" cy="${eyeY - r * 0.07}" r="${r * 0.05}" fill="#fff"/>
    <circle cx="${cx + ex + r * 0.06}" cy="${eyeY - r * 0.07}" r="${r * 0.05}" fill="#fff"/>
    <path d="M${cx - r * 0.14} ${cy + r * 0.6} q${r * 0.14} ${r * 0.1} ${r * 0.28} 0" stroke="${ink}" stroke-width="${r * 0.08}" fill="none" stroke-linecap="round"/>`;
}

function figure(c: Character, x: number, feetY: number, height: number, emotion: string, flip: boolean): string {
  const H = height;
  const r = H * 0.105;
  const headCy = feetY - H + r;
  const shoulderY = headCy + r * 1.75;
  const hipY = feetY - H * 0.45;
  const ink = '#1b1b22';
  const pal = c.palette;
  const darkOutfit = shade(pal.outfit, -0.28);
  const flipAttr = flip ? ` transform="translate(${2 * x} 0) scale(-1 1)"` : '';

  return `<g${flipAttr}>
    <ellipse cx="${x}" cy="${feetY + 10}" rx="${H * 0.2}" ry="${H * 0.03}" fill="#000" opacity="0.18"/>
    <path d="M${x - r * 0.9} ${hipY} L${x - r * 0.75} ${feetY} L${x - r * 0.2} ${feetY} L${x - r * 0.25} ${hipY} Z" fill="${darkOutfit}"/>
    <path d="M${x + r * 0.25} ${hipY} L${x + r * 0.2} ${feetY} L${x + r * 0.75} ${feetY} L${x + r * 0.9} ${hipY} Z" fill="${darkOutfit}"/>
    <path d="M${x - r * 1.15} ${shoulderY} L${x + r * 1.15} ${shoulderY} L${x + r * 0.85} ${hipY + r * 0.1} L${x - r * 0.85} ${hipY + r * 0.1} Z" fill="${pal.outfit}"/>
    <path d="M${x + r * 0.2} ${shoulderY} L${x + r * 1.15} ${shoulderY} L${x + r * 0.85} ${hipY + r * 0.1} L${x + r * 0.3} ${hipY + r * 0.1} Z" fill="${shade(pal.outfit, -0.16)}"/>
    <path d="M${x - r * 1.1} ${shoulderY + r * 0.1} L${x - r * 1.5} ${shoulderY + r * 1.1} L${x - r * 1.35} ${hipY - r * 0.1}" stroke="${pal.outfit}" stroke-width="${r * 0.34}" fill="none" stroke-linecap="round"/>
    <path d="M${x + r * 1.1} ${shoulderY + r * 0.1} L${x + r * 1.5} ${shoulderY + r * 1.1} L${x + r * 1.3} ${hipY - r * 0.1}" stroke="${shade(pal.outfit, -0.12)}" stroke-width="${r * 0.34}" fill="none" stroke-linecap="round"/>
    <circle cx="${x - r * 1.36}" cy="${hipY - r * 0.15}" r="${r * 0.17}" fill="${pal.skin}"/>
    <circle cx="${x + r * 1.31}" cy="${hipY - r * 0.15}" r="${r * 0.17}" fill="${pal.skin}"/>
    <rect x="${x - r * 0.22}" y="${headCy + r * 0.72}" width="${r * 0.44}" height="${r * 0.5}" fill="${shade(pal.skin, -0.1)}"/>
    <circle cx="${x}" cy="${headCy}" r="${r}" fill="${pal.skin}"/>
    <circle cx="${x}" cy="${headCy}" r="${r}" fill="none" stroke="${ink}" stroke-width="${r * 0.045}"/>
    <path d="M${x - r} ${headCy - r * 0.05} q${r * 0.25} ${r * 0.55} ${r * 0.1} ${r * 0.95}" stroke="${shade(pal.skin, -0.18)}" stroke-width="${r * 0.06}" fill="none"/>
    ${face(emotion, r, x, headCy, ink)}
    ${hairShape(c.hairstyle, r, x, headCy, pal.hair, shade(pal.hair, -0.3))}
    ${
      c.powers && c.powers.trim()
        ? `<circle cx="${x}" cy="${headCy + r * 2.4}" r="${r * 2.6}" fill="${pal.accent}" opacity="0.13"/>`
        : ''
    }
  </g>`;
}

export function shade(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((ch) => ch + ch).join('') : clean;
  const num = parseInt(full || '888888', 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 255) * (1 + amount));
  const g = clamp(((num >> 8) & 255) * (1 + amount));
  const b = clamp((num & 255) * (1 + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function effects(kind: string, accent: string, seed: number): string {
  const r = rng(seed);
  const k = kind.toLowerCase();
  if (k.includes('feu') || k.includes('fire') || k.includes('flamme')) {
    return Array.from({ length: 14 }, (_, i) => {
      const x = 120 + r() * 760;
      const y = 300 + r() * 620;
      const s = 0.5 + r() * 1.2;
      return `<path d="M${x} ${y} q${18 * s} ${-50 * s} ${4 * s} ${-88 * s} q${44 * s} ${34 * s} ${26 * s} ${86 * s} q${-6 * s} ${28 * s} ${-30 * s} ${30 * s} q${-30 * s} ${-2 * s} ${-30 * s} ${-30 * s} Z"
        fill="${i % 2 ? '#ff8a3d' : '#ffd166'}" opacity="${(0.55 + r() * 0.4).toFixed(2)}"/>`;
    }).join('');
  }
  if (k.includes('vitesse') || k.includes('speed')) {
    return Array.from({ length: 46 }, () => {
      const y = r() * 1000;
      const x1 = r() * 1000;
      const len = 120 + r() * 420;
      return `<line x1="${x1.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x1 + len).toFixed(0)}" y2="${y.toFixed(0)}" stroke="#1b1b22" stroke-width="${(2 + r() * 5).toFixed(1)}" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`;
    }).join('');
  }
  if (k.includes('impact') || k.includes('explosion')) {
    return `<circle cx="500" cy="500" r="240" fill="#fff" opacity="0.85"/>
      ${Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        const len = 260 + r() * 200;
        return `<line x1="500" y1="500" x2="${(500 + Math.cos(a) * len).toFixed(0)}" y2="${(500 + Math.sin(a) * len).toFixed(0)}" stroke="${accent}" stroke-width="${(8 + r() * 16).toFixed(0)}" opacity="0.55"/>`;
      }).join('')}`;
  }
  if (k.includes('pluie') || k.includes('rain')) {
    return Array.from({ length: 90 }, () => {
      const x = r() * 1000;
      const y = r() * 1000;
      return `<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x - 26).toFixed(0)}" y2="${(y + 70).toFixed(0)}" stroke="#cfe0ff" stroke-width="3" opacity="0.6"/>`;
    }).join('');
  }
  if (k.includes('vent') || k.includes('wind')) {
    return Array.from({ length: 16 }, () => {
      const y = r() * 1000;
      return `<path d="M0 ${y.toFixed(0)} q250 ${-40 + r() * 80} 520 0 t480 0" stroke="#ffffff" stroke-width="4" fill="none" opacity="0.35"/>`;
    }).join('');
  }
  if (k.includes('etincelle') || k.includes('spark') || k.includes('magie')) {
    return Array.from({ length: 40 }, () => {
      const x = r() * 1000;
      const y = r() * 1000;
      const s = 4 + r() * 12;
      return `<path d="M${x} ${y - s} L${x + s * 0.3} ${y} L${x} ${y + s} L${x - s * 0.3} ${y} Z" fill="${accent}" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
    }).join('');
  }
  return '';
}

/**
 * Trame de manga : points réguliers dessinés en un seul chemin.
 * (Un motif SVG <pattern> répété dans chaque case faisait chuter le rendu.)
 */
function screentone(style: MangaStyle): string {
  if (!isMono(style)) return '';
  const step = 26;
  const radius = 2.4;
  let path = '';
  let row = 0;
  for (let y = 8; y < 1000; y += step, row += 1) {
    const offset = row % 2 === 0 ? 0 : step / 2;
    for (let x = 8 + offset; x < 1000; x += step) {
      path += `M${x} ${y}m-${radius} 0a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0`;
    }
  }
  return `<path d="${path}" fill="#1b1b22" opacity="0.2"/>`;
}

export interface ArtInput {
  style: MangaStyle;
  background: string;
  effects: string;
  emotion: string;
  shot: string;
  characters: Character[];
  seed: number;
}

/** Dessine l'intérieur d'une case dans un repère 1000×1000. */
export function panelArt(input: ArtInput): string {
  const scale = input.shot === 'close' ? 1.55 : input.shot === 'wide' ? 0.85 : 1.15;
  const cast = input.characters.slice(0, 3);
  const positions =
    cast.length === 1 ? [500] : cast.length === 2 ? [320, 690] : [230, 500, 770];
  const feet = input.shot === 'close' ? 1120 : 980;
  const height = 620 * scale;
  const accent = cast[0]?.palette.accent || '#ff8a3d';

  const figures = cast
    .map((c, i) =>
      figure(c, positions[i], feet + (i % 2 === 0 ? 0 : 14), height * (cast.length > 1 ? 0.92 : 1), input.emotion, i % 2 === 1),
    )
    .join('');

  return `<g>
    ${background(input.background, input.style, input.seed)}
    ${effects(input.effects, accent, input.seed + 7)}
    ${figures}
    ${screentone(input.style)}
    <rect width="1000" height="1000" fill="none" stroke="#1b1b22" stroke-width="10"/>
  </g>`;
}
