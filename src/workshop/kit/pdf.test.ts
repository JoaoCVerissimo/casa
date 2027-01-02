import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { bareJpeg } from './jpeg';
import { layout, placed, printJpeg, printPng, SHEETS, writePdf, type Paper } from './pdf';

const paper = (it: Partial<Paper> = {}): Paper => ({ size: 'picture', margin: 0, together: false, ...it });
const [WIDE, HIGH] = SHEETS.a4;
const photo = { w: 4000, h: 3000 };
const tall = { w: 1000, h: 2000 };

describe('where pictures go', () => {
  it('makes the page as large as the picture', () => {
    const [page] = layout([photo], paper());
    expect(page!.w / page!.h).toBeCloseTo(4 / 3);
    expect(page!.items).toEqual([{ i: 0, x: 0, y: 0, w: page!.w, h: page!.h }]);
  });
  it('turns the paper for a wide picture', () => {
    expect(layout([photo], paper({ size: 'a4' }))[0]).toMatchObject({ w: HIGH, h: WIDE });
    expect(layout([tall], paper({ size: 'letter' }))[0]).toMatchObject({ w: 612, h: 792 });
  });
  it('never cuts, never stretches, and keeps the margin', () => {
    for (const size of ['picture', 'a4', 'letter'] as const)
      for (const together of [true, false])
        for (const margin of [0, 10, 25])
          for (let n = 1; n <= 9; n++) {
            const pictures = Array.from({ length: n }, (_, i) => (i % 3 ? photo : tall));
            const pages = layout(pictures, paper({ size, together, margin }));
            expect(pages).toHaveLength(together ? 1 : n);
            const m = (margin * 72) / 25.4 - 1e-6;
            const items = pages.flatMap((p) => p.items.map((it) => ({ ...it, p })));
            expect(items.map((it) => it.i)).toEqual(pictures.map((_, i) => i));
            for (const { i, x, y, w, h, p } of items) {
              expect(w / h).toBeCloseTo(pictures[i]!.w / pictures[i]!.h);
              expect(Math.min(x, y, p.w - x - w, p.h - y - h)).toBeGreaterThanOrEqual(m);
            }
            // Nobody sits on top of somebody else.
            for (const a of items) for (const b of items) if (a.i < b.i && a.p === b.p) expect(a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6).toBe(true);
          }
  });
  it('stays within what readers can open', () => {
    const [page] = layout(Array.from({ length: 60 }, () => tall), paper({ together: true }));
    expect(page!.h).toBeLessThan(14_400);
  });
});

describe('the file', () => {
  it('knows where everything is, and holds the JPEG as it was', async () => {
    const jpeg = new Uint8Array(await sharp({ create: { width: 60, height: 40, channels: 3, background: '#a63' } }).withMetadata().jpeg().toBuffer());
    const png = new Uint8Array(await sharp({ create: { width: 30, height: 40, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 0.5 } } }).png().toBuffer());
    const prints = [printJpeg(jpeg, new Blob([jpeg]))!, (await printPng(png))!];
    const pages = layout(prints.map((p) => ({ w: p.width, h: p.height })), paper({ size: 'a4' }));
    const file = Buffer.from(await writePdf(pages, prints).arrayBuffer());
    const text = file.toString('latin1');
    expect(file.includes(Buffer.from(bareJpeg(jpeg)))).toBe(true);
    const table = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(table, table + 4)).toBe('xref');
    const places = [...text.slice(table).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(places.length).toBeGreaterThan(8);
    places.forEach((at, i) => expect(text.slice(at, at + 12)).toContain(`${i + 1} 0 obj`));
    for (const m of text.matchAll(/\/Length (\d+) >>\nstream\n/g)) expect(text.slice(m.index + m[0].length + Number(m[1]), m.index + m[0].length + Number(m[1]) + 10)).toBe('\nendstream');
    expect(text).toContain('/Count 2');
    expect(text).toContain('/SMask');
  });
  it('turns a picture the right way up', () => {
    // Where the corners of a picture that was stored lying down end up: its first row is the right side.
    const [a, b, c, d, e, f] = placed(6, 0, 0, 30, 40) as [number, number, number, number, number, number];
    const at = (x: number, y: number) => [a * x + c * y + e, b * x + d * y + f];
    expect([at(0, 1), at(1, 1), at(0, 0)]).toEqual([[30, 40], [30, 0], [0, 40]]);
  });
});
