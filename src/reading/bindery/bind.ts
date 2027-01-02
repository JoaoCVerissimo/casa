import { Crew } from '../../lib/crew';
import { halt, readAll, type Tongue } from '../../lib/scan/scan';
import type { Read } from '../../lib/scan/words';
import type { Words } from '../own/store';
import { complete, nameOf, sortOf, type Sort } from '../text/open';
import type { Went } from '../text/scan';
import type { BinderyJobs, Order } from './bindery.worker';
import type { Plate } from './write';

/** Makes one kind of book into another. Most of it happens in the back room, and all of it on this computer. */

const binders = new Crew<BinderyJobs>(() => new Worker(new URL('./bindery.worker.ts', import.meta.url), { type: 'module' }));
export const warm = (): void => binders.warm();
export const stop = (): void => {
  binders.stop();
  halt();
};

type Report = (share: number) => void;
export type Goal = 'pdf' | 'epub';

/** A book somebody has put on the bench. */
export interface Found {
  /** What the file is called. */
  file: string;
  sort: Sort;
  data: Uint8Array;
  title: string;
  author: string;
  /** What it can become. */
  goals: readonly Goal[];
  pictures: number;
  cover: Blob | null;
  /** Of a PDF: what is in it, and how many pages it has. */
  words?: Words;
  pages?: number;
  drawings: ReadonlyMap<string, Blob>;
}

/** How many pixels wide a page is that is only a picture, and how many a picture on a page has at most. */
const [PAGE, PICTURE] = [1300, 1600];
/** And how many a page needs so that its letters can be read: some 300 to an inch. */
const FINE = 2400;

/** Finds out what kind of book it is. A PDF has to be read for that, from the first page to the last. */
export async function look(file: File, report: Report): Promise<Found> {
  const data = new Uint8Array(await file.arrayBuffer());
  const sort = sortOf(data);
  const base = { file: file.name, data, sort };
  if (sort !== 'pdf') {
    const { title, author, pictures, drawings, cover } = await binders.do('look', [data, file.name, sort]);
    const made = new Map<string, Blob>();
    for (const [src, it] of drawings) {
      const picture = await painted(it).catch(() => null);
      if (picture) made.set(src, picture);
    }
    return { ...base, title, author, pictures, goals: sort === 'epub' ? ['pdf'] : ['pdf', 'epub'], cover: cover && (/svg/.test(cover.type) ? await painted(cover).catch(() => null) : cover), drawings: made };
  }
  const [{ drawn, mozilla }, { pdf }] = await Promise.all([import('../../lib/mozilla'), import('../text/pdf')]);
  const open = await mozilla();
  const name = nameOf(file.name);
  let doc: Awaited<ReturnType<typeof open>> | undefined;
  const { picture: _, cover: __, ...words } = complete(await pdf(data, name, async (it) => (doc = await open(it)), report), name);
  const cover = await drawn(doc!, 1, PAGE);
  const pages = doc!.numPages;
  void doc!.loadingTask.destroy();
  return { ...base, title: words.title, author: words.author, goals: ['epub'], words, pages, cover, drawings: new Map(), pictures: words.scanned ? 0 : words.chapters.flatMap((c) => c.blocks).filter((b) => b.src).length };
}

/**
 * Reads a book that is only pictures of its pages. That takes a few seconds for each of them, so `page` says which one it is.
 * Nobody keeps the pictures: two hundred of them at once would be too much for a phone.
 */
export async function readPages({ data, file, title, author }: Found, tongue: Tongue, page: (n: number, of: number) => void, report: Report, goes: () => boolean): Promise<{ words: Words; went: Went } | null> {
  const [{ mozilla, painted }, { bookOf }] = await Promise.all([import('../../lib/mozilla'), import('../text/scan')]);
  const doc = await (await mozilla())(data);
  const reads: Read[] = [];
  try {
    page(1, doc.numPages);
    await readAll(doc.numPages, async (n) => {
      const canvas = await painted(doc, n + 1, FINE);
      const it = await createImageBitmap(canvas);
      canvas.width = canvas.height = 0;
      return it;
    }, tongue, (_, it) => {
      reads.push(it);
      if (reads.length < doc.numPages) page(reads.length + 1, doc.numPages);
    }, { report, goes });
    return goes() ? bookOf(reads, { title, author }, nameOf(file)) : null;
  } finally {
    void doc.loadingTask.destroy();
  }
}

/** What came out. */
export interface Made {
  blob: Blob;
  /** How many pictures no browser could open. */
  lost: number;
  pages?: number;
}

/** Lays it out, and prints it. */
export async function asPdf({ data, file, sort, drawings, cover }: Found, order: Order, report: Report): Promise<Made> {
  const { file: out, pages, lost } = await binders.do('print', [data, file, sort, order, drawings, cover], report);
  return { blob: new Blob([out as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), pages, lost };
}

const plate = async (it: Blob): Promise<Plate> => ({ type: it.type, data: new Uint8Array(await it.arrayBuffer()) });

export async function asEpub({ data, file, sort, words, cover }: Found, { title, author }: Pick<Order, 'title' | 'author'>, report: Report): Promise<Made> {
  const about = { id: `urn:uuid:${crypto.randomUUID()}`, title, author, made: new Date() };
  let out: Uint8Array;
  let lost = 0;
  if (!words) out = await binders.do('rewrite', [data, file, sort, about]);
  else {
    const all = [...new Set(words.chapters.flatMap((c) => c.blocks).flatMap((b) => b.src ?? []))];
    const pictures = new Map<string, Plate>();
    if (all.length) {
      const [{ cutOut, drawn, mozilla }, { whereIs }] = await Promise.all([import('../../lib/mozilla'), import('../text/figures')]);
      const doc = await (await mozilla())(data);
      for (const [i, src] of all.entries()) {
        const { page, box } = whereIs(src);
        const it = await (box ? cutOut(doc, page, box, PICTURE) : drawn(doc, page, PAGE)).catch(() => null);
        if (it) pictures.set(src, await plate(it));
        else lost++;
        report((0.9 * (i + 1)) / all.length);
      }
      void doc.loadingTask.destroy();
    }
    // The first page of a book is its cover. If all pages are pictures, it is there already, and only has to be called that.
    out = await binders.do('write', [words, { ...about, lang: words.lang || 'und' }, { pictures, ...(cover && { cover: await plate(cover) }) }]);
  }
  report(1);
  return { blob: new Blob([out as Uint8Array<ArrayBuffer>], { type: 'application/epub+zip' }), lost };
}

/** Makes a drawing into a picture. The browser does not run anything that may be in it. */
async function painted(blob: Blob): Promise<Blob | null> {
  const url = URL.createObjectURL(blob);
  try {
    const it = new Image();
    it.src = url;
    await it.decode();
    const [w, h] = [it.naturalWidth || 600, it.naturalHeight || 600];
    // Sharp enough for paper, and not larger than a page needs.
    const scale = Math.min(3, 2400 / Math.max(w, h));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(w * scale), height: Math.round(h * scale) });
    canvas.getContext('2d')!.drawImage(it, 0, 0, canvas.width, canvas.height);
    return await new Promise((done) => canvas.toBlob(done, 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
