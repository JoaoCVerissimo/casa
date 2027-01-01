import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { RECIPES } from './bind/recipes.ts';
import { type Imprint, written } from '../src/reading/bindery/write.ts';
import { textOf } from '../src/reading/text/blocks.ts';
import { begins, type Text } from '../src/reading/text/chapters.ts';
import { epub } from '../src/reading/text/epub.ts';
import { opened } from '../src/reading/text/open.ts';

/**
 * Makes a book for the reading room: an EPUB with nothing in it but the words.
 *
 *   pnpm bind <file> <name>                 an EPUB, a web page or a plain text, for `src/reading/books/<name>/`
 *   pnpm bind --first <folder> [name]…      the first ones, see `bind/recipes.ts`
 */

/** What still has to be written by somebody who knows the book. */
const EMPTY = { year: '', text: '', cloth: '#3d3a52', foil: '#d4b36a', stamp: 'M50 14V86M14 50H86', from: '', rights: '' };

async function bound(name: string, text: Pick<Text, 'chapters' | 'places' | 'start'>, about: Imprint): Promise<void> {
  const file = written(text, about);
  const home = join('src/reading/books', name);
  mkdirSync(home, { recursive: true });
  writeFileSync(join(home, 'book.epub'), file);
  // Only what comes out in the end counts.
  const back = await epub(file);
  const letters = begins(back).at(-1)!;
  const card = join(home, 'book.json');
  const was = existsSync(card) ? (JSON.parse(readFileSync(card, 'utf8')) as Record<string, unknown>) : { title: about.title, author: about.author, ...EMPTY, lang: about.lang, added: new Date().toISOString().slice(0, 10) };
  const order = ['title', 'short', 'more', 'author', 'by', 'year', 'lang', 'added', 'text', 'cloth', 'foil', 'stamp', 'letters', 'bring', 'from', 'rights', 'source'];
  const it: Record<string, unknown> = { ...was, letters };
  writeFileSync(card, `${JSON.stringify(Object.fromEntries(order.filter((key) => key in it).map((key) => [key, it[key]])), null, 2)}\n`);
  console.log(`${name}: ${back.chapters.length} chapters, ${letters.toLocaleString('en')} letters, ${Math.round(file.length / 1024)} kB`);
}

const [how, what, ...names] = process.argv.slice(2);
if (!how || !what) {
  console.log('pnpm bind <file> <name of the folder>\npnpm bind --first <folder with the sources> [name of a book]…');
  process.exit(1);
}
if (how === '--first') {
  for (const [name, recipe] of Object.entries(RECIPES)) if (!names.length || names.includes(name)) await bound(name, ...(await recipe(what)));
} else {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(what)) throw new Error('The name is also the address: small letters, numbers and hyphens');
  const text = await opened(readFileSync(how), basename(how));
  const pictures = text.chapters.flatMap((c) => c.blocks).filter((b) => b.kind === 'picture').length;
  await bound(what, text, { id: `casa:${what}`, title: text.title, author: text.author, lang: text.lang || 'en', source: basename(how), about: ['This copy was bound for the reading room of a house. It only has the words: the cover, the page numbers and the pictures of the copy it was made from were left out.'] });
  const first = text.chapters.slice(text.start).flatMap((c) => c.blocks).map(textOf).find((t) => t.length > 40) ?? '';
  console.log(`It begins with “${first.slice(0, 80)}…”${pictures ? `, and ${pictures} pictures were left out` : ''}.\nNow fill in what is empty in src/reading/books/${what}/book.json, and run pnpm test.`);
}
