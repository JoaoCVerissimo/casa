import { describe, expect, it } from 'vitest';
import { empty, pages } from '../src/versions/teletext/pages';
import { dots, glyph } from '../src/versions/teletext/rom';

describe('teletext', () => {
  it('fits every page on the screen, using only characters that exist', () => {
    const lost = [...pages.values(), empty(123), empty(750)].flatMap((page) =>
      page.sheets.filter((s) => s.lost.length).map((s) => `${page.number}: ${s.lost.join('')}`),
    );
    expect(lost).toEqual([]);
  });

  it('never sends anyone to a page that is not there', () => {
    for (const page of pages.values()) {
      const cells = page.sheets.flatMap((s) => s.cells.map((c) => c.go));
      const said = page.sheets.flatMap((s) => s.said.map((x) => x.go));
      for (const go of [...page.keys.map((k) => k.go), ...cells, ...said]) {
        if (typeof go === 'number') expect(pages.has(go), `${page.number} points at ${go}`).toBe(true);
      }
    }
  });

  it('keeps the coloured keys short enough for the bottom row', () => {
    for (const page of pages.values()) for (const k of page.keys) expect(k.label.length).toBeLessThanOrEqual(9);
  });

  it('leaves exactly one right answer to every question', () => {
    for (const n of [501, 502, 503, 504, 505]) {
      expect(pages.get(n)!.keys.filter((k) => k.go !== null)).toHaveLength(1);
    }
  });

  it('draws accents clear of the letter below them', () => {
    for (const ch of 'ãáéíóçÃÁÉÍÓÇ') {
      expect(dots(ch)).toHaveLength(10);
      if (!'çÇ'.includes(ch)) expect(dots(ch)[2]).toBe('.....');
    }
    expect(glyph('Ã')).toHaveLength(240);
  });
});
