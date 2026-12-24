import { Plainly } from '../../lib/plainly';
import type { Text } from '../text/chapters';

/** The books somebody has brought along. They live in this browser, and nowhere else. */

/** What is in a book, without what has to be asked for. */
export type Words = Omit<Text, 'picture' | 'cover'>;

/** One of the chapters of a book somebody listens to. */
export interface Track {
  title: string;
  seconds: number;
  /** It is in the same file as the one before. If not, it has a file of its own. */
  more?: true;
}

/** What stands on the card of a book. */
export interface Card {
  id: string;
  title: string;
  author: string;
  lang: string;
  /** The day it came here, like `2026-12-24`. */
  added: string;
  /** How many letters are in it. For something to listen to, how many would take that long. */
  letters: number;
  /** Something to read, or something to listen to. */
  kind: 'words' | 'sound';
  tracks?: Track[];
  /** Only pictures of pages. */
  scanned?: true;
  /** Which kind of file it came in. */
  sort: string;
  bytes: number;
  /** What the words were read with. If I get better at that, they are read again. */
  made: number;
}

const TABLES = ['cards', 'words', 'files'] as const;
/** How long a browser may think about which books there are, in milliseconds. */
const PATIENCE = 5_000;
type Table = (typeof TABLES)[number];

const asked = <T>(it: IDBRequest<T>): Promise<T> =>
  new Promise((done, fail) => {
    it.onsuccess = () => done(it.result);
    it.onerror = () => fail(it.error ?? new Error('No answer'));
  });

let coming: Promise<IDBDatabase> | null = null;
const opened = (): Promise<IDBDatabase> =>
  (coming ??= new Promise<IDBDatabase>((done, fail) => {
    const it = indexedDB.open('casa-books', 1);
    it.onupgradeneeded = () => TABLES.forEach((name) => it.result.createObjectStore(name));
    it.onsuccess = () => {
      // Another window has a newer version of this page. It should not have to wait for this one.
      it.result.onversionchange = () => {
        it.result.close();
        coming = null;
      };
      done(it.result);
    };
    it.onerror = () => fail(it.error ?? new Error('No answer'));
  }).catch((e: unknown) => {
    coming = null;
    throw e;
  }));

/** Some browsers do not keep anything, private windows for example. Then it is gone when the page closes. */
const passing: Record<Table, Map<string, unknown>> = { cards: new Map(), words: new Map(), files: new Map() };

async function get<T>(table: Table, id: string): Promise<T | undefined> {
  if (passing[table].has(id)) return passing[table].get(id) as T;
  try {
    return await asked<T>((await opened()).transaction(table).objectStore(table).get(id));
  } catch {
    return undefined;
  }
}

/** Tells everybody who shows them. */
const heard = new Set<() => void>();
export const changed = (hear: () => void): (() => void) => {
  heard.add(hear);
  return () => heard.delete(hear);
};
const tell = () => heard.forEach((hear) => hear());

export const wordsIn = (id: string): Promise<Words | undefined> => get<Words>('words', id);
export const filesIn = async (id: string): Promise<Blob[]> => (await get<Blob[]>('files', id)) ?? [];
export const cardOf = (id: string): Promise<Card | undefined> => get<Card>('cards', id);
/** True if it is gone when the page closes. */
export const isPassing = (id: string): boolean => passing.cards.has(id);

export async function cards(): Promise<Card[]> {
  let all: Card[] = [];
  try {
    // A browser that does not answer has none. Nobody should stand in front of the shelf forever.
    const late = new Promise<never>((_, fail) => setTimeout(fail, PATIENCE, new Error('No answer')));
    all = await Promise.race([opened().then((db) => asked<Card[]>(db.transaction('cards').objectStore('cards').getAll())), late]);
  } catch {
    // Nothing gets kept in here.
  }
  return [...(passing.cards.values() as Iterable<Card>), ...all.filter(({ id }) => !passing.cards.has(id))].sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));
}

/** Puts a book away. All of it, or nothing. */
export async function put(card: Card, words: Words | null, files: Blob[]): Promise<void> {
  // A private window of Safari does not take any files. If it hears that first, it says so. If not, it never answers again.
  const all: [Table, unknown][] = [['files', files], ['words', words], ['cards', card]];
  try {
    const db = await opened();
    // Browsers throw things away when a disk is full. Books they were asked to keep go last.
    void navigator.storage?.persist?.().catch(() => false);
    await new Promise<void>((done, fail) => {
      const work = db.transaction(TABLES, 'readwrite');
      for (const [table, it] of all) {
        if (it === null) work.objectStore(table).delete(card.id);
        else work.objectStore(table).put(it, card.id);
      }
      work.oncomplete = () => done();
      work.onabort = work.onerror = () => fail(work.error ?? new Error('No answer'));
    });
    for (const table of TABLES) passing[table].delete(card.id);
  } catch (e) {
    // It does not fit, or this browser keeps nothing. For today it does.
    console.info('This book is gone when the page closes:', e);
    for (const [table, it] of all) {
      if (it !== null) passing[table].set(card.id, it);
      else passing[table].delete(card.id);
    }
  }
  tell();
}

export async function drop(id: string): Promise<void> {
  for (const table of TABLES) passing[table].delete(id);
  try {
    const work = (await opened()).transaction(TABLES, 'readwrite');
    await Promise.all(TABLES.map((table) => asked(work.objectStore(table).delete(id))));
  } catch (e) {
    console.info(e);
    throw new Plainly('This browser does not let go of it. Closing the other windows of this page may help.');
  } finally {
    tell();
  }
}
