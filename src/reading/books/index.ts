import { bring } from '../../lib/bring';

/** What is written down about a book, in `book.json`. */
export interface Written {
  title: string;
  /** For the back of it, if there is no room for all of that. */
  short?: string;
  /** What stands below the title. */
  more?: string;
  author: string;
  /** Who has put it into another language. */
  by?: string;
  year: string;
  /** Like `en-GB`. It says which voice reads it. */
  lang: string;
  /** The day it came into the house. The newest ones come first. */
  added: string;
  /** What there is to say about it. */
  text: string;
  /** What it is bound in, and what the title is printed with. */
  cloth: string;
  foil: string;
  /** The picture on it: a few lines in a square of 100 by 100. */
  stamp: string;
  /** How many letters are in it. That is how long it takes. */
  letters?: number;
  /** There is no copy of it in here. Whoever wants to read it brings their own. */
  bring?: true;
  /** Who put it here, and why that is allowed. */
  from: string;
  rights: string;
  source?: string;
}

/** A recording of a part of a book. */
export interface Part {
  /** Where it is, below `https://archive.org/download/`. */
  file: string;
  seconds: number;
  /** The first and the last letter that are said in it, counted from the beginning of the book. */
  from: number;
  to: number;
  /** When each line begins: how many letters and how many tenths of a second further it is than the one before. The last pair is the end of it. */
  says?: number[];
}

/** Somebody has read it aloud, and gives that away. */
export interface Heard {
  by: string;
  /** Where to find out more about them. */
  from: string[];
  parts: Part[];
}

export interface Book extends Written {
  /** The folder it is in, and also its address: `/reading/book/#franklin`. */
  id: string;
  /** Where the words are. */
  file: string;
  /** True if somebody reads it aloud. */
  heard: boolean;
}

const written = import.meta.glob<Written>('./*/book.json', { eager: true, import: 'default' });
const files = import.meta.glob<string>('./*/book.epub', { eager: true, query: '?url', import: 'default' });
/** These are long, and nobody needs them before they listen. */
const heard = import.meta.glob<Heard>('./*/heard.json', { import: 'default' });

/** Every folder in here is a book. CONTRIBUTING.md says how to add one. */
export const BOOKS: readonly Book[] = Object.entries(written)
  .map(([path, it]): Book => {
    const id = path.split('/')[1]!;
    return { ...it, id, file: files[`./${id}/book.epub`] ?? '', heard: `./${id}/heard.json` in heard };
  })
  .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));

/** The one that lies open on the table when somebody comes in for the first time. */
export const FIRST = 'a-christmas-carol';

export const heardOf = (id: string): Promise<Heard> | null => heard[`./${id}/heard.json`]?.() ?? null;
export const wordsOf = async ({ file }: Book): Promise<Uint8Array> => new Uint8Array(await (await bring(file)).arrayBuffer());
