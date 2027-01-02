import { readFileSync } from 'node:fs';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Print, printPixels } from '../../workshop/kit/pdf';
import { blocksOf, textOf } from '../text/blocks';
import { chaptered, headings, type Text } from '../text/chapters';
import { epub } from '../text/epub';
import { DOES, whereIs } from '../text/figures';
import { markup } from '../text/markup';
import { pdf } from '../text/pdf';
import { Case, type Draws, lettersIn } from './case';
import { type Laid, MORE, type Paper, PAPERS, Setter, type Size, SIZES } from './pages';
import { press } from './press';
import { Type } from './type';

const gets = async (file: string) => new Uint8Array(readFileSync(new URL(`./letters/${file}.woff`, import.meta.url)));
/** No browser in here could draw a letter, so all of them are a black square. */
const square: Draws = () => ({ wide: 900, left: 50, right: 850, top: 800, bottom: 0, w: 8, h: 8, ink: new Uint8Array(8).fill(255) });
const words = (html: string, title = 'A book', author = 'Nobody'): Text => {
  const strip = blocksOf(markup(html), 'x');
  return { ...chaptered(strip, headings(strip.blocks)), title, author, lang: 'en-GB' } as Text;
};
const open = (data: Uint8Array) => getDocument({ data: data.slice(), verbosity: 0 }).promise;
const house = (id: string) => epub(new Uint8Array(readFileSync(new URL(`../books/${id}/book.epub`, import.meta.url))));

interface Bound {
  text: Text;
  laid: Laid;
  file: Uint8Array;
}
async function bound(text: Text, { paper = 'a5', size = 'medium', prints = new Map(), cover, draws = square }: { paper?: Paper; size?: Size; prints?: ReadonlyMap<string, Print>; cover?: string; draws?: Draws } = {}): Promise<Bound> {
  const type = await Case.of(lettersIn(text, MORE), gets, draws);
  const laid = new Setter(type, { paper, size, pictures: prints, cover }).book(text, text);
  return { text, laid, file: await press(laid, type, prints, text) };
}
interface Seen {
  text: string;
  x: number;
  y: number;
  right: number;
  size: number;
}
/** What somebody else's reader finds on each page, from the top down. */
async function seen(file: Uint8Array): Promise<Seen[][]> {
  const doc = await open(file);
  const all: Seen[][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const lines: Seen[] = [];
    for (const it of (await (await doc.getPage(n)).getTextContent()).items) {
      if (!('str' in it) || !it.str.trim()) continue;
      const [x, y, size] = [it.transform[4] as number, it.transform[5] as number, it.height];
      const same = lines.find((l) => Math.abs(l.y - y) < 1);
      if (same) Object.assign(same, { text: same.text + it.str, x: Math.min(same.x, x), right: Math.max(same.right, x + it.width) });
      else lines.push({ text: it.str, x, y, right: x + it.width, size });
    }
    all.push(lines.sort((a, b) => b.y - a.y));
  }
  await doc.loadingTask.destroy();
  return all;
}
const LONG = 'It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, and everybody had read about it in the newspaper long before breakfast. ';
const paragraphs = (n: number, each = 2) => Array.from({ length: n }, (_, i) => `<p>${i + 1}. ${LONG.repeat(each)}</p>`).join('');

describe('the letters', () => {
  let type: Type;
  beforeAll(async () => void (type = new Type(await gets('eb-garamond-latin-400-normal'))));
  const wide = (text: string) => type.set(text).reduce((sum, g) => sum + g.wide, 0);

  it('know what they are, and what they are not', () => {
    expect([...'Azé“’—€'].every((c) => type.has(c))).toBe(true);
    expect(type.has('猫') || type.has('Ж')).toBe(false);
  });
  it('move closer together where there would be a hole', () => {
    expect(wide('AV')).toBeLessThan(wide('A') + wide('V') - 30);
    expect(wide('nn')).toBe(wide('n') * 2);
  });
  it('melt into one where a printer would do that, and still say what they were', () => {
    const office = type.set('office');
    expect(office.length).toBeLessThan(6);
    expect(office.map((g) => g.text).join('')).toBe('office');
  });
  it('only come along if somebody needs them', async () => {
    const all = (await gets('eb-garamond-latin-400-normal')).length;
    const some = type.only(type.set('Hello').map((g) => g.id));
    expect(some.length).toBeLessThan(all / 3);
    // A font for paper begins like this, and its parts add up to one number that Adobe has picked.
    const view = new DataView(some.buffer);
    expect(view.getUint32(0)).toBe(0x00010000);
    let sum = 0;
    for (let i = 0; i < some.length; i += 4) sum = (sum + view.getUint32(i)) >>> 0;
    expect(sum).toBe(0xb1b0afba);
  });
  it('get fetched one alphabet at a time', async () => {
    const asked = async (html: string) => {
      const files: string[] = [];
      await Case.of(lettersIn(words(html), {}), (file) => (files.push(file), gets(file)), square);
      return files.sort();
    };
    expect(await asked('<p>Plain English.</p>')).toEqual(['eb-garamond-latin-400-normal']);
    expect(await asked('<p>Война и <i>мир</i>.</p>')).toEqual(['eb-garamond-cyrillic-400-italic', 'eb-garamond-cyrillic-400-normal', 'eb-garamond-latin-400-normal']);
    expect(await asked('<p>λόγος</p>')).toContain('eb-garamond-greek-400-normal');
  });
});

describe('the pages', () => {
  const STORY = `<h2>The first one</h2>${paragraphs(14)}<h3>A part of it</h3>${paragraphs(9, 3)}<h2>The second one</h2>${paragraphs(20, 1)}`;

  for (const paper of Object.keys(PAPERS) as Paper[])
    for (const size of Object.keys(SIZES[paper]) as Size[])
      it(`have even margins on ${paper} with ${size} letters`, async () => {
        const { laid, file } = await bound(words(STORY), { paper, size });
        const pages = await seen(file);
        expect(pages.length).toBe(laid.pages.length);
        const [wide, high] = PAPERS[paper];
        const body = pages.slice(1).flatMap((lines) => lines.slice(0, -1)).filter((l) => l.text.length > 30);
        const [left, right] = [Math.min(...body.map((l) => l.x)), Math.max(...body.map((l) => l.right))];
        expect(Math.abs(left - (wide - right))).toBeLessThan(0.6);
        expect(left).toBeGreaterThan(wide * 0.08);
        for (const { x, right: end, y } of pages.flat()) {
          expect(x).toBeGreaterThan(left - 0.2);
          expect(end).toBeLessThan(right + 0.2);
          expect(y > high * 0.02 && y < high * 0.98).toBe(true);
        }
        // Whatever is not the end of a paragraph goes all the way to the right.
        const full = body.filter((l) => Math.abs(l.right - right) < 0.3).length;
        expect(full / body.length).toBeGreaterThan(0.6);
      });
  it('never leave a line alone', async () => {
    const pages = (await seen((await bound(words(STORY))).file)).slice(1);
    const left = Math.min(...pages.flat().map((l) => l.x));
    const begins = (l: Seen) => /^\d+\. /.test(l.text) && l.x > left + 5;
    for (const lines of pages) {
      const text = lines.slice(0, -1).filter((l) => l.size < 12);
      expect(begins(text.at(-1)!)).toBe(false);
      expect(text.at(-1)!.text).not.toBe('A part of it');
    }
  });
  it('say on top which book it is, and which chapter, and count from the first one on', async () => {
    const pages = await seen((await bound(words(STORY, 'The whole story'))).file);
    // The first page only has the title and whoever wrote it.
    expect(pages[0]!.map((l) => l.text)).toEqual(['The whole story', 'Nobody']);
    pages.slice(1).forEach((lines, i) => expect(lines.at(-1)!.text).toBe(String(i + 2)));
    expect(pages[1]![0]!.text).toBe('The first one');
    expect(pages[2]![0]!.text).toBe('The first one');
    expect(pages[3]![0]!.text).toBe('The whole story');
    const second = pages.findIndex((lines) => lines[0]!.text === 'The second one');
    expect(pages[second]![1]!.text).toMatch(/^1\. It was/);
  });
  it('leave the title alone if the book has a page for it', async () => {
    const pages = await seen((await bound(words(`<h1>My book</h1><p>Somebody</p><h1>One</h1>${paragraphs(3)}`, 'My book', 'Somebody'))).file);
    expect(pages[0]!.map((l) => l.text)).toEqual(['My book', 'Somebody']);
    expect(pages[1]!.map((l) => l.text)[0]).toBe('One');
    expect(pages[1]!.at(-1)!.text).toBe('2');
  });
  it('keep a poem in lines, a table in columns, and a list in order', async () => {
    const all = (await seen((await bound(words('<h2>Things</h2><blockquote><p>Tyger, tyger,<br/>burning bright</p></blockquote><ol><li><p>one</p></li><li><p>two</p></li></ol><table><tr><td>1636</td><td>5,200</td></tr><tr><td>1637</td><td>50</td></tr></table><pre>a  b  c\n   d  e</pre>'))).file))[1]!;
    const at = (text: string) => all.find((l) => l.text.replace(/\s/g, '') === text.replace(/\s/g, ''))!;
    expect(at('Tyger, tyger,').y).toBeGreaterThan(at('burning bright').y);
    expect(at('1. one').y).toBeGreaterThan(at('2. two').y);
    expect(at('1636 5,200').y).toBeGreaterThan(at('1637 50').y);
    // In code, every space counts.
    expect(at('abc').y).toBeGreaterThan(at('de').y);
    expect(Math.abs(at('de').right - at('abc').right)).toBeLessThan(0.1);
  });
  it('turn around what is written from right to left, and nothing else', async () => {
    const order = async (html: string) => {
      const { laid } = await bound(words(html));
      const line = laid.pages[1]!.lines[0]!;
      return line.words.map(({ inks, gap }) => inks.map((i) => i.set.pieces.flatMap((p) => p.glyphs.map((g) => g.text)).join('')).join('') + (gap ? ' ' : '')).join('');
    };
    expect(await order('<p>In Hebrew (חתול קטן), they say.</p>')).toBe('In Hebrew (קטן חתול), they say.');
    expect(await order('<p>We say חתול, they say cat.</p>')).toBe('We say חתול, they say cat.');
    // There, a comma belongs to its word, and whoever draws it knows where it goes.
    expect(await order('<p>היה חתול, בן 12 שנים.</p>')).toBe('שנים. 12 בן חתול, היה');
  });
  it('put up with a word that is longer than a line', async () => {
    const pages = await seen((await bound(words(`<p>${'x'.repeat(400)} and https://example.org/${'a-very-long-way/'.repeat(12)}</p>`))).file);
    const [wide] = PAPERS.a5;
    for (const l of pages.flat()) expect(l.right).toBeLessThan(wide);
    expect(pages.flat().map((l) => l.text).join('').match(/x(?!a)/g)!.length).toBe(400);
  });
});

describe('on paper', () => {
  it('can be found with every letter, even the ones no font has', async () => {
    const asked: string[] = [];
    const { file } = await bound(words('<p>A cat is 猫, or <b>γάτα</b>, or <i>кот</i>, or 🐈, and office work is Łódź.</p>'), { draws: (text, face) => (asked.push(text), square(text, face)) });
    const all = (await seen(file)).slice(1).flat().map((l) => l.text).join(' ');
    for (const word of ['猫', 'γάτα', 'кот', '🐈', 'office', 'Łódź']) expect(all).toContain(word);
    expect(asked.sort()).toEqual(['猫', '🐈'].sort());
  });
  it('says what it is called, who wrote it, and in which language', async () => {
    const doc = await open((await bound(words('<p>Hello.</p>', 'Ein Bär & “mehr”', 'José Saramago'))).file);
    const { info } = (await doc.getMetadata()) as { info: Record<string, unknown> };
    expect([info.Title, info.Author, info.Language]).toEqual(['Ein Bär & “mehr”', 'José Saramago', 'en-GB']);
  });
  it('has links that lead somewhere, and a table of contents', async () => {
    const { file } = await bound(words(`<h2>One</h2><p>See <a href="https://example.org/?a=1&amp;b=2">there</a>, and <a href="#here">here</a>.</p>${paragraphs(12)}<h3>Inside</h3>${paragraphs(4)}<h2>Two</h2>${paragraphs(3)}<p id="here">Here.</p>`));
    const doc = await open(file);
    const outline = await doc.getOutline();
    expect(outline.map((o) => [o.title, o.items.map((i) => i.title)])).toEqual([['One', ['Inside']], ['Two', []]]);
    const pages = await seen(file);
    const page = async (dest: unknown) => doc.getPageIndex((dest as [{ num: number; gen: number }])[0]);
    expect(pages[await page(outline[1]!.dest)]![0]!.text).toBe('Two');
    const links = (await (await doc.getPage(2)).getAnnotations()) as { url?: string; dest?: unknown }[];
    expect(links.map((l) => l.url).filter(Boolean)).toEqual(['https://example.org/?a=1&b=2']);
    expect(pages[await page(links.find((l) => l.dest)!.dest)]!.some((l) => l.text === 'Here.')).toBe(true);
  });
  it('never takes a link that could do something', async () => {
    const doc = await open((await bound(words('<p><a href="javascript:alert(1)">this</a> and <a href="file:///etc/passwd">that</a></p>'))).file);
    expect(await (await doc.getPage(2)).getAnnotations()).toEqual([]);
  });
  it('comes out the same every time', async () => {
    const [a, b] = await Promise.all([1, 2].map(async () => (await bound(words(paragraphs(5)))).file));
    expect(Buffer.from(a!).equals(Buffer.from(b!))).toBe(true);
  });
});

describe('there and back', () => {
  /** Without spaces, hyphens, and signs that only tell a browser where a line may not end. */
  const plain = (text: string) => text.replace(/[\s\u00ad\u2011\u2060-]+/g, '');
  const all = ({ chapters }: Pick<Text, 'chapters'>) => chapters.flatMap((c) => c.blocks).map(textOf);

  for (const id of ['a-christmas-carol', 'banqueiro-anarquista'])
    it(`brings back every word of ${id}`, async () => {
      const book = await house(id);
      const { file } = await bound(book);
      const back = await pdf(file, 'file.pdf', open);
      expect([back.title, back.author]).toEqual([book.title, book.author]);
      expect(plain(all(back).join(''))).toBe(plain(all(book).join('')));
      // Most paragraphs begin and end where they did.
      const before = new Set(all(book).map(plain));
      const same = all(back).filter((p) => before.has(plain(p))).length;
      expect(same / before.size).toBeGreaterThan(0.95);
      expect(back.chapters.map((c) => c.title).filter(Boolean)).toEqual(book.chapters.map((c) => c.title).filter(Boolean));
    }, 30_000);

  it('brings the pictures back, where they were', async () => {
    const colours = new Uint8ClampedArray(300 * 200 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 251));
    const print = await printPixels(colours, 300, 200);
    const { file, laid } = await bound(words(`<p>Before. ${LONG}</p><img src="a.png" alt=""/><p>After. ${LONG}</p>`), { prints: new Map([['x/a.png', print], ['a.png', print]]) });
    const placed = laid.pages.flatMap((p, i) => p.pictures.map((it) => ({ page: i + 1, ...it })));
    expect(placed.length).toBe(1);
    const back = await pdf(file, 'file.pdf', open);
    const blocks = back.chapters.flatMap((c) => c.blocks);
    const at = blocks.findIndex((b) => b.kind === 'picture');
    expect(textOf(blocks[at - 1]!)).toMatch(/^Before/);
    expect(textOf(blocks[at + 1]!)).toMatch(/^After/);
    const { page, box } = whereIs(blocks[at]!.src!);
    const { page: n, x, y, w, h } = placed[0]!;
    expect(page).toBe(n);
    for (const [is, was] of [[box!.x, x], [box!.wide, w], [box!.high, h], [laid.high - box!.y - box!.high, y]] as const) expect(Math.abs(is - was)).toBeLessThan(3);
  });
});

describe('the cover', () => {
  it('has the first page for itself, and is not there twice', async () => {
    const print = await printPixels(new Uint8ClampedArray(200 * 300 * 4).fill(200), 200, 300);
    const prints = new Map([['cover', print], ['x/front.jpg', print], ['front.jpg', print]]);
    const type = await Case.of(lettersIn(words('<p>Hello</p>'), MORE), gets, square);
    for (const [html, pages] of [
      // On a page with the title, on a page of its own, and not at all.
      [`<img src="front.jpg" alt=""/><h1>A book</h1><p>Nobody</p><h1>One</h1>${paragraphs(2)}`, ['A book', 'One']],
      [`<h1>A book</h1><p>Nobody</p><h1>One</h1>${paragraphs(2)}`, ['A book', 'One']],
    ] as const) {
      const text = words(html);
      const src = text.chapters[0]!.blocks.find((b) => b.kind === 'picture')?.src;
      const laid = new Setter(type, { paper: 'a5', size: 'medium', pictures: prints, cover: 'cover', front: src }).book(text, text);
      expect(laid.pages.map((p) => p.pictures.length)).toEqual([1, ...pages.map(() => 0)]);
      const [{ x, y, w, h }] = laid.pages[0]!.pictures as [(typeof laid.pages)[0]['pictures'][0]];
      expect([x, x + w].map(Math.round)).toEqual([x, laid.wide - x].map(Math.round));
      expect(Math.min(x, y)).toBeCloseTo(0);
      expect(h / w).toBeCloseTo(1.5);
    }
  });
});

describe('the pictures in somebody else’s PDF', () => {
  it('are a photograph and a chart, but not a table', async () => {
    const text = await pdf(new Uint8Array(readFileSync(new URL('../../../test/files/tulips.pdf', import.meta.url))), 'x', open);
    const blocks = text.chapters.flatMap((c) => c.blocks);
    const found = blocks.filter((b) => b.kind === 'picture').map((b) => whereIs(b.src!).box!);
    expect(found.length).toBe(2);
    // The photograph is 300 by 200 pixels, and a pixel of a website is three quarters of a point.
    expect(Math.abs(found[0]!.wide - 225) + Math.abs(found[0]!.high - 150)).toBeLessThan(6);
    const words = blocks.map(textOf).join(' ');
    for (const word of ['Figure 1', 'Year', '5,200', '1637']) expect(words).toContain(word);
    // What is written on the chart is part of it.
    expect(words).not.toContain('January');
  });
  it('are found by numbers that still mean the same', () => {
    for (const [name, number] of Object.entries(DOES)) expect([name, (OPS as Record<string, number>)[name]]).toEqual([name, number]);
  });
});
