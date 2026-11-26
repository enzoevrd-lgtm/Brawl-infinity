// Géométrie des planches, partagée entre le rendu serveur et l'éditeur client.

export const PAGE_WIDTH = 1240;
export const PAGE_HEIGHT = 1754;
export const MARGIN = 56;
export const GUTTER = 16;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Répartition des cases en lignes, selon leur nombre. */
export function rowsFor(count: number): number[] {
  const table: Record<number, number[]> = {
    1: [1],
    2: [1, 1],
    3: [1, 2],
    4: [2, 2],
    5: [1, 2, 2],
    6: [2, 2, 2],
    7: [1, 2, 2, 2],
    8: [2, 2, 2, 2],
    9: [3, 3, 3],
  };
  if (table[count]) return table[count];
  const rows = Math.ceil(count / 3);
  return Array.from({ length: rows }, (_, i) => (i === 0 ? count - (rows - 1) * 3 || 3 : 3));
}

export function panelRects(count: number, layout: string): Rect[] {
  const innerW = PAGE_WIDTH - MARGIN * 2;
  const innerH = PAGE_HEIGHT - MARGIN * 2;
  const rows = rowsFor(Math.max(1, count));
  const rowCount = rows.length;
  const gaps = GUTTER * (rowCount - 1);
  let weights = rows.map(() => 1);
  if (layout === 'cinematic' && rowCount >= 3) weights = rows.map((_, i) => (i === 0 ? 1.35 : i === rowCount - 1 ? 1.2 : 1));
  if (layout === 'splash') weights = rows.map((_, i) => (i === 0 ? 2 : 1));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const usableH = innerH - gaps;

  const rects: Rect[] = [];
  let y = MARGIN;
  rows.forEach((cols, rowIndex) => {
    const h = (usableH * weights[rowIndex]) / totalWeight;
    const colsGap = GUTTER * (cols - 1);
    const w = (innerW - colsGap) / cols;
    for (let c = 0; c < cols; c += 1) {
      rects.push({ x: MARGIN + c * (w + GUTTER), y, w, h });
    }
    y += h + GUTTER;
  });
  return rects.slice(0, Math.max(1, count));
}

/** Rects exprimés en pourcentage de la page, pour les surcouches de l'éditeur. */
export function panelRectsPercent(count: number, layout: string): Rect[] {
  return panelRects(count, layout).map((r) => ({
    x: (r.x / PAGE_WIDTH) * 100,
    y: (r.y / PAGE_HEIGHT) * 100,
    w: (r.w / PAGE_WIDTH) * 100,
    h: (r.h / PAGE_HEIGHT) * 100,
  }));
}
