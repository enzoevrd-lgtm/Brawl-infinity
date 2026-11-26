import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import type { Manga } from '../../shared/types';

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function safeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'manga';
}

async function pageBlob(manga: Manga, pageNumber: number): Promise<Blob> {
  const res = await fetch(`/api/mangas/${manga.id}/files/page-${String(pageNumber).padStart(3, '0')}.png`);
  if (!res.ok) throw new Error(`Page ${pageNumber} indisponible`);
  return res.blob();
}

/** Convertit une page PNG en JPG dans le navigateur. */
async function toJpeg(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponible');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('Conversion JPG impossible'))), 'image/jpeg', 0.92);
  });
}

export async function downloadPage(manga: Manga, pageNumber: number, format: 'png' | 'jpeg') {
  const blob = await pageBlob(manga, pageNumber);
  if (format === 'png') {
    download(blob, `${safeName(manga.title)}-page-${pageNumber}.png`);
    return;
  }
  download(await toJpeg(blob), `${safeName(manga.title)}-page-${pageNumber}.jpg`);
}

export async function downloadPdf(manga: Manga, onProgress?: (done: number, total: number) => void) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  for (let i = 0; i < manga.pages.length; i += 1) {
    const blob = await pageBlob(manga, manga.pages[i].number);
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    });
    if (i > 0) pdf.addPage();
    pdf.addImage(dataUrl, 'PNG', 0, 0, width, height, undefined, 'FAST');
    onProgress?.(i + 1, manga.pages.length);
  }
  pdf.save(`${safeName(manga.title)}.pdf`);
}

export async function downloadZip(manga: Manga, onProgress?: (done: number, total: number) => void) {
  const zip = new JSZip();
  const folder = zip.folder(safeName(manga.title)) || zip;
  for (let i = 0; i < manga.pages.length; i += 1) {
    const page = manga.pages[i];
    const blob = await pageBlob(manga, page.number);
    folder.file(`page-${String(page.number).padStart(3, '0')}.png`, blob);
    onProgress?.(i + 1, manga.pages.length);
  }
  folder.file('manga.txt', `Titre : ${manga.title}\nSynopsis : ${manga.synopsis}\nMoteur texte : ${manga.engineText}\nMoteur image : ${manga.engineImage}\n`);
  const content = await zip.generateAsync({ type: 'blob' });
  download(content, `${safeName(manga.title)}.zip`);
}
