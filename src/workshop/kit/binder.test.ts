import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { apart, bind, places, type Bound } from './binder';
import { layout, printJpeg, writePdf } from './pdf';

const file = (name: string) => new Uint8Array(readFileSync(new URL(`../../../test/files/${name}`, import.meta.url)));
const open = async (data: Uint8Array, password?: string): Promise<Bound> => ({ data, password, doc: await getDocument({ data: data.slice(), password, verbosity: 0 }).promise });
/** The first line on every page. */
async function lines(data: Uint8Array, password?: string): Promise<string[]> {
  const { doc } = await open(data, password);
  return Promise.all(Array.from({ length: doc.numPages }, async (_, i) => (await (await doc.getPage(i + 1)).getTextContent()).items.map((it) => ('str' in it ? it.str : '')).find(Boolean) ?? ''));
}

describe('a new PDF out of old ones', () => {
  it('has the pages somebody wants, in the order they want', async () => {
    const [alpha, beta] = [await open(file('alpha.pdf')), await open(file('beta.pdf'))];
    const made = await bind([{ from: alpha, page: 3 }, { from: beta, page: 1 }, { from: alpha, page: 0 }, { from: beta, page: 0 }]);
    expect(await lines(made)).toEqual(['alpha page 4', 'beta page 2', 'alpha page 1', 'beta page 1']);
  });

  it('keeps the bookmarks, the links and the sizes', async () => {
    const [alpha, beta] = [await open(file('alpha.pdf')), await open(file('beta.pdf'))];
    const { doc } = await open(await bind([{ from: beta, page: 2 }, { from: alpha, page: 1 }, { from: alpha, page: 0 }]));
    expect((await doc.getPage(1)).view.slice(2).map(Math.round)).toEqual([792, 612]);
    expect((await doc.getPage(2)).view.slice(2).map(Math.round)).toEqual([596, 843]);
    const marks = await Promise.all((await doc.getOutline()).map(async ({ title, dest }) => [title, (await doc.getPageIndex((typeof dest === 'string' ? await doc.getDestination(dest) : dest)![0])) + 1]));
    expect(Object.fromEntries(marks)).toEqual({ 'beta page 3': 1, 'alpha page 2': 2, 'alpha page 1': 3 });
    const links = await (await doc.getPage(2)).getAnnotations();
    expect(links.map((l: { url?: string }) => l.url).filter(Boolean)).toEqual(['https://example.com/2']);
  });

  it('does not touch the pictures on the pages', async () => {
    const photo = await sharp({ create: { width: 320, height: 200, channels: 3, background: '#8a5a2b', noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).jpeg().toBuffer();
    const print = printJpeg(new Uint8Array(photo), new Blob([new Uint8Array(photo)]))!;
    const pdf = writePdf(layout([{ w: 320, h: 200 }], { size: 'a4', margin: 0, together: false }), [print]);
    const [album, beta] = [await open(new Uint8Array(await pdf.arrayBuffer())), await open(file('beta.pdf'))];
    const made = Buffer.from(await bind([{ from: beta, page: 0 }, { from: album, page: 0 }]));
    // From its beginning to its end, byte by byte.
    expect(made.includes(photo)).toBe(true);
  });

  it('still needs the password if it comes out of one file, and loses it if it comes out of two', async () => {
    const [locked, beta] = [await open(file('locked.pdf'), 'secret'), await open(file('beta.pdf'))];
    const alone = await bind([{ from: locked, page: 1 }, { from: locked, page: 0 }]);
    await expect(open(alone)).rejects.toMatchObject({ name: 'PasswordException' });
    expect(await lines(alone, 'secret')).toEqual(['alpha page 2', 'alpha page 1']);
    // No matter which of them comes first.
    expect(await lines(await bind([{ from: locked, page: 0 }, { from: beta, page: 0 }]))).toEqual(['alpha page 1', 'beta page 1']);
    expect(await lines(await bind([{ from: beta, page: 0 }, { from: locked, page: 0 }]))).toEqual(['beta page 1', 'alpha page 1']);
  });
});

it('understands which pages somebody means', () => {
  for (const [text, all] of [['3', [3]], ['1-3, 7', [1, 2, 3, 7]], ['8-', [8, 9, 10]], ['-2', [1, 2]], ['3, 1', [3, 1]], ['5-3', [5, 4, 3]], ['1 - 2 , 2-3', [1, 2, 3]], ['1–2; 9', [1, 2, 9]], ['4 6', [4, 6]]] as const) expect(places(text, 10), text).toEqual(all);
  for (const text of ['', '0', '11', '2-12', 'all', '-', '1,x']) expect(places(text, 10), text).toBeNull();
});

it('takes a row apart where somebody wants it', () => {
  expect(apart([1, 2, 3, 4, 5], [2, 4])).toEqual([[1, 2], [3, 4], [5]]);
  expect(apart([1, 2, 3], [3, 1, 1, 9])).toEqual([[1], [2, 3]]);
  expect(apart([1, 2], [])).toEqual([[1, 2]]);
});
