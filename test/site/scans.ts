import type { Page } from '@playwright/test';
import { layout, printJpeg, writePdf } from '../../src/workshop/kit/pdf';

/** Pages that look as if somebody had taken a photo of them. I have written them myself, and the browser draws them. */
export const STORY = [
  'The house stood at the end of a narrow lane, and nobody had opened its shutters since the autumn. Margaret put down her bag, looked for the key under the third flower pot, and found a spider instead. The door gave way at the second push. Inside it smelled of dust, apples and old newspapers, and the clock in the hall had stopped at twenty past six.',
  'In the study everything was where it belonged. There were 348 books on the shelves, a brass lamp with a green shade, and a letter on the desk that nobody had finished. She read it twice, folded it carefully, and put it into the pocket of her coat. Then she wound up the clock, opened the window, and let the evening in.',
];
export const HISTORIA = 'A casa ficava no fim de uma rua estreita, e ninguém abria as janelas desde o outono. Margarida pousou a mala, procurou a chave debaixo do terceiro vaso e encontrou uma aranha. Lá dentro cheirava a pó, a maçãs e a jornais velhos, e o relógio do corredor tinha parado às seis e vinte.';

export interface Camera {
  /** Degrees. */
  turn?: number;
  /** How deep the shadow in one corner is, and how bright all of it, from 0 to 1. */
  shade?: number;
  dark?: number;
  /** In dots. */
  blur?: number;
  wide?: number;
  /** Stands above it, larger. */
  title?: string;
}

export async function page(where: Page, text: string, camera: Camera = {}): Promise<Buffer> {
  const packed = await where.evaluate(async ({ text, camera: { turn = 0, shade = 0, dark = 1, blur = 0, wide = 1500, title = '' } }) => {
    const [W, H] = [1500, 1900];
    const sheet = new OffscreenCanvas(W, H);
    const g = sheet.getContext('2d')!;
    g.fillStyle = '#f4f1ea';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b1a18';
    let y = 240;
    if (title) {
      g.font = '76px Georgia, "Times New Roman", "Liberation Serif", serif';
      g.fillText(title, 200, y);
      y += 150;
    }
    g.font = '38px Georgia, "Times New Roman", "Liberation Serif", serif';
    for (const part of text.split('\n')) {
      let line = '     ';
      for (const word of part.split(' ')) {
        if (g.measureText(line + word).width > W - 400) {
          g.fillText(line, 200, y);
          y += 56;
          line = '';
        }
        line += `${word} `;
      }
      g.fillText(line, 200, y);
      y += 56;
    }
    const rad = (turn * Math.PI) / 180;
    const [c, s, k] = [Math.abs(Math.cos(rad)), Math.abs(Math.sin(rad)), wide / W];
    const photo = new OffscreenCanvas(Math.round((W * c + H * s) * k), Math.round((W * s + H * c) * k));
    const q = photo.getContext('2d')!;
    q.fillStyle = '#f4f1ea';
    q.fillRect(0, 0, photo.width, photo.height);
    q.translate(photo.width / 2, photo.height / 2);
    q.rotate(rad);
    q.scale(k, k);
    q.imageSmoothingQuality = 'high';
    // Safari has no `filter`, so a blur is a few copies next to each other.
    for (const [n, [a, b]] of (blur ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[0, 0]]).entries()) {
      q.globalAlpha = 1 / (n + 1);
      q.drawImage(sheet, -W / 2 + (a! * blur) / k, -H / 2 + (b! * blur) / k);
    }
    q.globalAlpha = 1;
    q.resetTransform();
    const light = q.createLinearGradient(0, 0, photo.width, photo.height * 0.7);
    light.addColorStop(0, `rgb(0 0 0 / ${1 - dark})`);
    light.addColorStop(1, `rgb(0 0 0 / ${1 - dark * (1 - shade)})`);
    q.fillStyle = light;
    q.fillRect(0, 0, photo.width, photo.height);
    const bytes = new Uint8Array(await (await photo.convertToBlob({ type: 'image/jpeg', quality: 0.85 })).arrayBuffer());
    let out = '';
    for (let i = 0; i < bytes.length; i += 30_000) out += String.fromCharCode(...bytes.subarray(i, i + 30_000));
    return btoa(out);
  }, { text, camera });
  return Buffer.from(packed, 'base64');
}

/** The same as a PDF, the way a scanner makes them: there is not a single letter in it. */
export async function inPieces(pages: Buffer[]): Promise<Buffer> {
  const prints = pages.map((it) => printJpeg(new Uint8Array(it), new Blob([new Uint8Array(it)]))!);
  const pdf = writePdf(layout(prints.map(({ width, height }) => ({ w: width, h: height })), { size: 'a4', margin: 0, together: false }), prints);
  return Buffer.from(await pdf.arrayBuffer());
}

/** How many letters of a hundred are wrong, missing or too many. Spaces don't count, because every line has its own. */
export function wrong(is: string, should: string): number {
  const [a, b] = [is, should].map((text) => [...text.replace(/\s+/g, '')]) as [string[], string[]];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const [i, letter] of a.entries()) {
    const next = [i + 1];
    for (const [j, other] of b.entries()) next.push(Math.min(row[j + 1]! + 1, next[j]! + 1, row[j]! + (letter === other ? 0 : 1)));
    row = next;
  }
  return (row.at(-1)! / b.length) * 100;
}
