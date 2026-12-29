import { readFileSync } from 'node:fs';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { form, paper } from '../../../test/paper';
import { read, sheets, write } from './objects';
import { ordinary, press, type Look, type Mark } from './onto';
import { TICK } from './pen';
import { tidy } from './tidy';

const file = (name: string) => new Uint8Array(readFileSync(new URL(`../../../test/files/${name}`, import.meta.url)));
const open = (data: Uint8Array, password?: string) => getDocument({ data: data.slice(), password, verbosity: 0 }).promise;
type Doc = Awaited<ReturnType<typeof open>>;
/** The words on a page, and where they stand when somebody looks at it, from the top left. */
async function places(doc: Doc, n: number) {
  const page = await doc.getPage(n);
  const view = page.getViewport({ scale: 1 });
  return (await page.getTextContent()).items.flatMap((t) => ('str' in t && t.str.trim() ? [{ text: t.str, at: view.convertToViewportPoint(t.transform[4], t.transform[5]).map(Math.round) }] : []));
}
const words = (text: string): Look => ({ sort: 'words', colour: [0, 0, 0], w: 120, h: 30, lines: text.split('\n'), size: 11, lead: 13, base: 11 });
/** Puts it on a page where somebody sees it: from the top left. */
async function mark(doc: Doc, page: number, look: Look, x: number, y: number): Promise<Mark> {
  const view = (await doc.getPage(page + 1)).getViewport({ scale: 1 });
  const at = (x: number, y: number) => view.convertToPdfPoint(x, y) as [number, number];
  return { page, look, corners: [at(x, y + look.h), at(x + look.w, y + look.h), at(x, y)] };
}

describe('writing on a page', () => {
  it('puts words where somebody wants them, on a page that lies on its side as well', async () => {
    for (const turn of [0, 90, 180, 270]) {
      const data = paper(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', `<< /Type /Page /Parent 2 0 R /MediaBox [10 20 310 420] /Rotate ${turn} >>`]);
      const doc = await open(data);
      const made = await open(await press(await read(data), [await mark(doc, 0, words('Olá, João (é) \\o/\n20 €'), 40, 60)]));
      expect(await places(made, 1), `turned by ${turn}`).toEqual([{ text: 'Olá, João (é) \\o/', at: [40, 71] }, { text: '20 €', at: [40, 84] }]);
    }
  });

  it('leaves everything that was there where it was, and counts from there', async () => {
    // Somebody has moved the whole page, and has not put it back.
    const data = paper(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents [4 0 R] /Resources << /Font << /F 5 0 R >> >> >>', { dict: '', data: '2 0 0 2 100 100 cm BT /F 10 Tf (old) Tj ET' }, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']);
    const doc = await open(data);
    const made = await press(await read(data), [await mark(doc, 0, words('new'), 50, 50)]);
    expect(made.subarray(0, data.length)).toEqual(data);
    expect(await places(await open(made), 1)).toEqual([...(await places(doc, 1)), { text: 'new', at: [50, 61] }]);
  });

  it('writes in files of the new kind too, and on every page with one drawing', async () => {
    const data = await write(await read(file('alpha.pdf')));
    const doc = await open(data);
    const tick: Look = { sort: 'drawing', colour: [0, 0, 0.5], ...TICK };
    const made = await press(await read(data), await Promise.all([0, 1, 2, 3].map((page) => mark(doc, page, tick, 20, 20))));
    const after = await open(made);
    for (let n = 1; n <= 4; n++) {
      const list = await (await after.getPage(n)).getOperatorList();
      expect(list.fnArray.filter((f) => f === OPS.paintFormXObjectBegin)).toHaveLength(1);
      expect(await places(after, n)).toEqual(await places(doc, n));
    }
    expect(made.length - data.length).toBeLessThan(4000);
  });

  it('puts ink on it without the paper', async () => {
    const data = file('beta.pdf');
    const ink: Look = { sort: 'ink', colour: [0, 0, 1], w: 4, h: 2, mask: Uint8Array.from([0, 255, 255, 0, 0, 128, 128, 0]) };
    const made = await open(await press(await read(data), [await mark(await open(data), 0, ink, 20, 20)]));
    const list = await (await made.getPage(1)).getOperatorList();
    expect(list.fnArray).toContain(OPS.paintImageXObject);
  });

  it('knows which letters every program has', () => {
    expect(ordinary('Conceição, 12 € – “sim”\nœuvre')).toBe(true);
    for (const text of ['Łódź', '東京', '🙂', 'a\0']) expect(ordinary(text), text).toBe(false);
  });
});

describe('a file that somebody has to tidy up first', () => {
  it('gives a locked one without its lock, with the same pages', async () => {
    const data = file('locked.pdf');
    const doc = await open(data, 'secret');
    const { pdf, anew } = await tidy(data, doc);
    expect(anew).toBe(true);
    expect(sheets(pdf)).toHaveLength(4);
    const made = await open(await press(pdf, [await mark(doc, 3, words('mine'), 100, 200)]));
    expect(made.numPages).toBe(4);
    expect((await places(made, 1))[0]!.text).toBe((await places(doc, 1))[0]!.text);
    expect(await places(made, 4)).toContainEqual({ text: 'mine', at: [100, 211] });
  });

  it('repairs one with a mistake in its table', async () => {
    const all = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R /Resources << /Font << /F 5 0 R >> >> >>', { dict: '', data: 'BT /F 10 Tf 20 20 Td (still here) Tj ET' }, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    const data = paper(all, { mistake: true });
    const doc = await open(data);
    const { pdf, anew } = await tidy(data, doc);
    expect(anew).toBe(true);
    expect((await places(await open(await press(pdf, [await mark(doc, 0, words('new'), 0, 0)])), 1)).map((p) => p.text)).toEqual(['still here', 'new']);
  });

  it('does not touch one that is fine', async () => {
    const { pdf, anew } = await tidy(form(), await open(form()));
    expect(anew).toBe(false);
    expect(sheets(pdf)).toHaveLength(2);
  });
});

it('fills in a form the way other programs read it', async () => {
  const doc = await open(form());
  const fields = await doc.getFieldObjects();
  expect([...(fields instanceof Map ? fields.keys() : Object.keys(fields!))].sort()).toEqual(['agree', 'country', 'else', 'name', 'sign', 'street', 'way']);
  for (const n of [1, 2]) expect((await (await doc.getPage(n)).getAnnotations()).length).toBe(n === 1 ? 8 : 1);
});
