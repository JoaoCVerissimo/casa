import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrast } from '../../../test/contrast';
import { textOf } from '../text/blocks';
import { begins, blockAt } from '../text/chapters';
import { epub } from '../text/epub';
import { linesOf } from '../text/sentences';
import type { Heard, Written } from './index';

/**
 * Whoever adds a book finds out in here whether something is missing, before anybody opens it. Every folder gets the
 * same questions. CONTRIBUTING.md says how to add one.
 */
const here = fileURLToPath(new URL('.', import.meta.url));
const folders = readdirSync(here, { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name);

describe('the books', () => {
  it('has the one that lies open on the table at first', () => {
    const index = readFileSync(`${here}index.ts`, 'utf8');
    expect(folders).toContain(/FIRST = '(.+)'/.exec(index)![1]);
  });
});

describe.each(folders)('%s', (id) => {
  const folder = `${here}${id}/`;
  const files = readdirSync(folder).filter((f) => !f.startsWith('.'));
  const it_ = JSON.parse(readFileSync(`${folder}book.json`, 'utf8')) as Written;
  const read = () => epub(readFileSync(`${folder}book.epub`));

  it('says what it is', () => {
    // The folder is also the address.
    expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const key of ['title', 'author', 'year', 'text', 'from'] as const) expect(it_[key], key).toMatch(/\S/);
    expect(it_.title.length).toBeLessThanOrEqual(80);
    expect((it_.short ?? it_.title).length, 'It has to fit on the back of the book').toBeLessThanOrEqual(42);
    expect(it_.lang).toMatch(/^[a-z]{2}(-[A-Z]{2})?$/);
    expect(it_.added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(it_.added).toISOString().slice(0, 10)).toBe(it_.added);
    const known = ['title', 'short', 'more', 'author', 'by', 'year', 'lang', 'added', 'text', 'cloth', 'foil', 'stamp', 'letters', 'bring', 'from', 'rights', 'source'];
    expect(Object.keys(it_).filter((key) => !known.includes(key))).toEqual([]);
  });

  it('says why it may be here', () => {
    // Books belong to somebody for a very long time. One sentence is enough, but there has to be one.
    expect(it_.rights.length).toBeGreaterThan(25);
    if (it_.source) expect(it_.source).toMatch(/^https:\/\//);
    // Whatever still belongs to somebody else is not in here, only its place on the shelf.
    expect(files.toSorted()).toEqual((it_.bring ? ['book.json'] : ['book.epub', 'book.json', ...(files.includes('heard.json') ? ['heard.json'] : [])]).toSorted());
  });

  it('has a title that can be read', () => {
    for (const key of ['cloth', 'foil'] as const) expect(it_[key], key).toMatch(/^#[0-9a-f]{6}$/i);
    expect(contrast(it_.cloth, it_.foil)).toBeGreaterThan(3);
    expect(it_.stamp).toMatch(/^M[\d.\sMLHVCSQTAZ-]+$/i);
  });

  it.skipIf(it_.bring)('opens, and is as long as it says', async () => {
    expect(statSync(`${folder}book.epub`).size, 'Without pictures it is a lot smaller').toBeLessThan(1024 * 1024);
    const text = await read();
    expect(text.title).toBe(it_.title);
    expect(text.lang).toBe(it_.lang);
    expect(it_.letters).toBe(begins(text).at(-1));
    // It opens where the story begins, and there is something to read in every chapter.
    expect(text.start).toBeLessThan(6);
    for (const c of text.chapters) expect(c.blocks.map(textOf).join('').length, c.title).toBeGreaterThan(20);
    // And every number of a note leads to one.
    for (const { runs } of text.chapters.flatMap((c) => c.blocks)) {
      for (const { to } of runs) if (to && !to.startsWith('http')) expect(text.places.has(to.replace(/^\w+:/, '')), to).toBe(true);
    }
  });

  it.skipIf(!existsSync(`${folder}heard.json`))('is read aloud from the beginning to the end', async () => {
    const heard = JSON.parse(readFileSync(`${folder}heard.json`, 'utf8')) as Heard;
    const text = await read();
    const at = begins(text);
    const starts = new Set(text.chapters.flatMap((c, i) => linesOf(c).map((l) => at[i]! + l.from)));
    expect(heard.by).toMatch(/\S/);
    for (const from of heard.from) expect(from).toMatch(/^https:\/\/librivox\.org\//);
    let last = 0;
    for (const { file, seconds, from, to, says } of heard.parts) {
      expect(file).toMatch(/^[\w.-]+\/[\w.-]+\.mp3$/);
      expect(from, file).toBeGreaterThanOrEqual(last);
      expect(to, file).toBeGreaterThan(from);
      last = to;
      // Nobody reads faster than that, or slower. Every part begins and ends with a few words that are not in the book.
      expect((to - from) / seconds, file).toBeLessThan(22);
      expect((to - from) / Math.max(1, seconds - 50), file).toBeGreaterThan(9);
      if (!says) continue;
      let [letter, tenths] = [0, 0];
      for (let i = 0; i < says.length; i += 2) {
        letter += says[i]!;
        tenths += says[i + 1]!;
        expect(says[i + 1], file).toBeGreaterThanOrEqual(0);
        if (i < says.length - 2) expect(starts.has(letter), `${file}: no line begins at ${letter}`).toBe(true);
      }
      expect(letter).toBe(to);
      expect(tenths / 10).toBeLessThan(seconds);
    }
    // The last chapter with something in it that is not a note.
    expect(blockAt(at, last - 1)).toBeGreaterThanOrEqual(text.chapters.findLastIndex((c) => !c.notes));
  });
});
