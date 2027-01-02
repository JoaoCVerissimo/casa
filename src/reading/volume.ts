import { Plainly } from '../lib/plainly';
import { BOOKS, type Heard, heardOf, type Part, wordsOf } from './books';
import { MADE } from './own/bring';
import { read } from './own/opener';
import { type Card, cardOf, filesIn, put, type Words, wordsIn } from './own/store';
import { begins, type Chapter } from './text/chapters';
import { PACE } from './text/sentences';

/** A book that somebody has opened, no matter where it comes from. Letters are counted from its beginning to its end. */
export interface Volume {
  id: string;
  title: string;
  author: string;
  lang: string;
  chapters: readonly Chapter[];
  /** Where each chapter begins, and where the last one ends. */
  at: readonly number[];
  /** Where the story begins, after the title and the small print. */
  start: number;
  places: Words['places'];
  /** Somebody has recorded it. */
  heard: Heard | null;
  /** Where one of those recordings is. */
  where(file: string): string;
  /** There is nothing to read in it, only something to listen to. */
  sound: boolean;
  /** Only pictures of pages, so there is nothing to read aloud. */
  scanned: boolean;
  /** Somebody has brought it along. */
  own: boolean;
  /** One of the pictures in it, about that many pixels wide if it can choose. */
  picture(src: string, wide: number): Promise<Blob | null>;
  /** Nobody needs it any more. */
  close(): void;
}

const GONE = 'This book is not here. Whoever brings a book along keeps it in their own browser, and in this one there is none.';

/** Opens one of the books that belong to the house. */
async function ours(id: string): Promise<Volume> {
  const book = BOOKS.find((b) => b.id === id)!;
  const zip = await wordsOf(book).catch(() => {
    throw new Plainly('The book did not arrive. Are you online?');
  });
  const [{ words }, heard] = await Promise.all([read(zip, `${id}.epub`), heardOf(id)?.catch(() => null) ?? null]);
  const at = begins(words);
  return {
    id,
    title: book.title,
    author: book.author,
    lang: book.lang,
    chapters: words.chapters,
    at,
    start: at[words.start]!,
    places: words.places,
    heard,
    where: (file) => `https://archive.org/download/${file}`,
    sound: false,
    scanned: false,
    own: false,
    picture: async (src) => (await import('./text/epub')).pictureIn(zip, src),
    close: () => {},
  };
}

/** Something to listen to. Its letters are not real ones, but there are as many as somebody could say in that time. */
async function spoken(card: Card): Promise<Volume> {
  const files = await filesIn(card.id);
  const tracks = card.tracks ?? [];
  const at = [0];
  const parts: (Part & { says: number[] })[] = [];
  for (const { seconds, more } of tracks) {
    const from = at.at(-1)!;
    const to = from + Math.round(seconds * PACE);
    at.push(to);
    if (!more || !parts.length) parts.push({ file: String(parts.length), seconds: 0, from, to, says: [from, 0] });
    const part = parts.at(-1)!;
    const begins = Math.floor(part.seconds * 10);
    part.seconds += seconds;
    part.says.push(to - from, Math.floor(part.seconds * 10) - begins);
    part.to = to;
  }
  const addresses = new Map<string, string>();
  return {
    id: card.id,
    title: card.title,
    author: card.author,
    lang: card.lang,
    chapters: tracks.map(({ title }) => ({ title, blocks: [], marks: [] })),
    at,
    start: 0,
    places: new Map(),
    heard: { by: card.author, from: [], parts },
    where(file) {
      let address = addresses.get(file);
      if (!address) addresses.set(file, (address = URL.createObjectURL(files[Number(file)] ?? new Blob())));
      return address;
    },
    sound: true,
    scanned: false,
    own: true,
    picture: async () => null,
    close: () => {
      for (const address of addresses.values()) URL.revokeObjectURL(address);
      addresses.clear();
    },
  };
}

/** Opens one that somebody has brought along. */
async function theirs(card: Card): Promise<Volume> {
  let words = await wordsIn(card.id);
  if (!words || card.made < MADE) {
    const [file] = await filesIn(card.id);
    if (!file) throw new Plainly(GONE);
    // I have learned to read files better since then.
    ({ words } = await read(new Uint8Array(await file.arrayBuffer()), `${card.title}.${card.sort}`));
    await put({ ...card, letters: begins(words).at(-1)!, made: MADE }, words, [file]);
  }
  const at = begins(words);
  let zip: Promise<Uint8Array> | null = null;
  const bytes = () => (zip ??= filesIn(card.id).then(async ([file]) => new Uint8Array(await file!.arrayBuffer())));
  let scan: Promise<(src: string, wide: number) => Promise<Blob | null>> | null = null;
  return {
    id: card.id,
    title: card.title,
    author: card.author,
    lang: card.lang,
    chapters: words.chapters,
    at,
    start: at[words.start]!,
    places: words.places,
    heard: null,
    where: (file) => file,
    sound: false,
    scanned: !!words.scanned,
    own: true,
    async picture(src, wide) {
      if (card.sort === 'epub') return (await import('./text/epub')).pictureIn(await bytes(), src);
      if (card.sort !== 'pdf') return null;
      scan ??= Promise.all([import('../lib/mozilla'), import('./text/figures'), bytes()]).then(async ([{ cutOut, drawn, mozilla }, { whereIs }, data]) => {
        const doc = await (await mozilla())(data);
        return (src: string, w: number) => {
          const { page, box } = whereIs(src);
          return box ? cutOut(doc, page, box, w) : drawn(doc, page, w);
        };
      });
      return (await scan)(src, wide);
    },
    close: () => {},
  };
}

/** Opens any of them. What somebody has brought along comes first: that way their own copy fills an empty place. */
export async function volume(id: string): Promise<Volume> {
  const card = await cardOf(id);
  const book = BOOKS.find((b) => b.id === id);
  if (card) {
    const it = await (card.kind === 'sound' ? spoken(card) : theirs(card));
    // Files are often called something odd. If the house knows the book, it knows its name.
    return book ? Object.assign(it, { title: book.title, author: book.author }) : it;
  }
  if (book && !book.bring) return ours(id);
  throw new Plainly(book ? 'There is no copy of this one in the house. If you have one of your own, it opens right here.' : GONE);
}
