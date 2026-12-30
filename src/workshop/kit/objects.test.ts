import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { paper } from '../../../test/paper';
import { append, bytes, contents, letters, Pdf, plainly, read, Reader, Ref, sheets, Stream, write, written, type Dict, type Thing } from './objects';

const file = (name: string) => new Uint8Array(readFileSync(new URL(`../../../test/files/${name}`, import.meta.url)));
/** What another program sees: the words on every page. */
async function says(data: Uint8Array): Promise<string[]> {
  const doc = await getDocument({ data: data.slice(), verbosity: 0 }).promise;
  return Promise.all(Array.from({ length: doc.numPages }, async (_, i) => (await (await doc.getPage(i + 1)).getTextContent()).items.map((t) => ('str' in t ? t.str : '')).join(' ')));
}
const one = (text: string) => new Reader(bytes(text)).next()!;
const FONT = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
const page = (contents: string, more = '') => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F 4 0 R >> >> /Contents ${contents} ${more} >>`;
const hello = (word: string) => `BT /F 12 Tf 20 100 Td (${word}) Tj ET`;

describe('reading what a PDF is made of', () => {
  it('knows every kind of thing, and writes it down the same way', () => {
    for (const text of ['<</A 1/B (it \\) (is) so)/C <0aFF>/D [1 0 R 2.5 -3 null true /Name#20x]>>', '[(a\\\\) (b)]', '<</A<</B[[]]>>>>']) expect(written(one(text))).toBe(text.replace(/(\/\w+)(?=<<|\[)/g, '$1 '));
    expect(one('12 0 R')).toEqual(new Ref(12, 0));
    expect(one('12 0 Rest')).toBe(12);
    expect(one('% nothing here\n  7')).toBe(7);
    expect(one('.5')).toBe(0.5);
    // What some programs write, and everybody reads.
    expect(one('--5')).toBe(-5);
    expect(one('5.-3')).toBe(5);
  });

  it('writes no number that another program would not understand', () => {
    expect([1e-7, -1e-9, 0.1 + 0.2, 1234567.5, -0.25, 3].map(plainly)).toEqual(['0', '0', '0.3', '1234567.5', '-0.25', '3']);
  });

  it('opens what is packed inside of something else', async () => {
    const stream = (dict: string, data: Uint8Array) => new Stream(one(dict) as Dict, data);
    const pdf = new Pdf(new Uint8Array());
    const text = async (it: Stream) => letters((await contents(pdf, it))!);
    expect(await text(stream('<</Filter /FlateDecode>>', deflateSync('hello')))).toBe('hello');
    expect(await text(stream('<</Filter [/ASCIIHexDecode /FlateDecode]>>', bytes(`${deflateSync('hello').toString('hex')}>`)))).toBe('hello');
    expect(await text(stream('<</Filter /ASCII85Decode>>', bytes('zBOu!r DZ~>')))).toBe('\0\0\0\0hello');
    // A byte too many at the end does not matter.
    expect(await text(stream('<</Filter /FlateDecode>>', new Uint8Array([...deflateSync('hello'), 13])))).toBe('hello');
    expect(await contents(pdf, stream('<</Filter /DCTDecode>>', bytes('x')))).toBeNull();
  });

  it('gives a page what it has from the ones above it', async () => {
    const pdf = await read(paper(['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources << /Font << /F 4 0 R >> >> >>`, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 9 9] >>', FONT]));
    expect(sheets(pdf).map((s) => [s.ref.n, written(s.resources)])).toEqual([[3, '<</Font <</F 4 0 R>>>>']]);
  });

  it('finds the end of data that lies about its length', async () => {
    const b = paper(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', page('5 0 R'), FONT, { dict: '', data: hello('here') }]);
    const lying = bytes(letters(b).replace(/\/Length \d\d/, '/Length 11'));
    const pdf = await read(lying);
    expect(letters((pdf.get(new Ref(5)) as Stream).data)).toBe(hello('here'));
  });

  it('does not find anything in a file that is damaged or locked, instead of finding something wrong', async () => {
    await expect(read(file('locked.pdf'))).rejects.toThrow('locked');
    await expect(read(bytes('hello'))).rejects.toThrow();
    const all = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', page('5 0 R'), FONT, { dict: '', data: hello('here') }];
    await expect(read(paper(all, { mistake: true }))).rejects.toThrow();
  });
});

describe('writing it down again', () => {
  const two = (a: string, b: string, more: (string | { dict: string; data: string })[] = []) => paper(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>', page('6 0 R'), FONT, page('7 0 R'), { dict: '', data: hello(a) }, { dict: '', data: hello(b) }, ...more]);

  it.each(['alpha.pdf', 'beta.pdf'])('keeps every page, link and bookmark of %s, and makes it smaller', async (name) => {
    const made = await write(await read(file(name)));
    expect(made.length).toBeLessThan(file(name).length);
    expect(await says(made)).toEqual(await says(file(name)));
    const open = (data: Uint8Array) => getDocument({ data: data.slice(), verbosity: 0 }).promise;
    const [was, is] = [await open(file(name)), await open(made)];
    const titles = async (doc: typeof was) => (await doc.getOutline()).map((o) => o.title);
    expect(await titles(is)).toEqual(await titles(was));
    const links = async (doc: typeof was) => (await (await doc.getPage(1)).getAnnotations()).map((a: { url?: string; rect: number[] }) => [a.url, a.rect]);
    expect(await links(is)).toEqual(await links(was));
    // It can be read by itself again, too.
    expect(sheets(await read(made))).toHaveLength(was.numPages);
  });

  it('leaves behind what nothing points at, and has twice what is there twice only once', async () => {
    const long = `${hello('the same words')} ${'% and a long remark '.repeat(40)}`;
    const made = await read(await write(await read(two(long, long, [{ dict: '', data: 'nobody needs me' }, '<< /Nobody /Either >>']))));
    const [a, b] = sheets(made);
    expect(a!.ref.n).not.toBe(b!.ref.n);
    expect(written(a!.dict.get('/Contents')!)).toBe(written(b!.dict.get('/Contents')!));
    expect(letters(await write(made))).not.toContain('nobody needs me');
    // Two blank pages are still two pages.
    expect(await says(await write(await read(two('', ''))))).toEqual(['', '']);
  });

  it('notices that two fonts are the same when what they point at is', async () => {
    const fonts = ['<< /Type /Font /Subtype /TrueType /BaseFont /X /FontDescriptor 5 0 R >>', '<< /Type /FontDescriptor /FontName /X /FontFile2 6 0 R >>', { dict: '', data: 'letters '.repeat(50) }];
    const again = ['<< /Type /Font /Subtype /TrueType /BaseFont /X /FontDescriptor 8 0 R >>', '<< /Type /FontDescriptor /FontName /X /FontFile2 9 0 R >>', { dict: '', data: 'letters '.repeat(50) }];
    const made = await read(await write(await read(paper(['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 9 9] /Resources << /Font << /A 4 0 R /B 7 0 R >> >> >>', ...fonts, ...again]))));
    const names = made.dict(sheets(made)[0]!.resources.get('/Font'))!;
    expect(names.get('/A')).toEqual(names.get('/B'));
  });

  it('puts what is new behind everything else, in files of the old kind and of the new kind', async () => {
    for (const data of [file('alpha.pdf'), await write(await read(file('alpha.pdf')))]) {
      const pdf = await read(data);
      const { ref, dict } = sheets(pdf)[1]!;
      const made = await append(pdf, new Map<number, Thing>([[ref.n, new Map(dict).set('/Rotate', 90)], [pdf.size, '/New']]));
      expect(made.subarray(0, data.length)).toEqual(data);
      const doc = await getDocument({ data: made.slice(), verbosity: 0 }).promise;
      expect((await doc.getPage(2)).rotate).toBe(90);
      expect((await doc.getPage(1)).rotate).toBe(0);
      expect(await says(made)).toEqual(await says(data));
      // And once more, on top of that.
      const again = await read(made);
      expect(sheets(await read(await append(again, new Map([[ref.n, new Map(dict).set('/Rotate', 180)]]))))[1]!.dict.get('/Rotate')).toBe(180);
    }
  });

  it('does not bring back what a newer table has crossed out', async () => {
    const b = two('one', 'two');
    const text = `${letters(b)}xref\n4 1\n0000000000 00001 f \ntrailer\n<< /Size 8 /Root 1 0 R /Prev ${letters(b).lastIndexOf('xref\n0')} >>\nstartxref\n${b.length}\n%%EOF\n`;
    expect((await read(bytes(text))).get(new Ref(4))).toBeNull();
  });
});
