import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Plainly } from '../../lib/plainly';

/** A PDF that lies open on the bench. */
export interface Bound {
  data: Uint8Array;
  doc: PDFDocumentProxy;
  password?: string;
}
/** One page out of it. The first one is 0. */
export interface Leaf {
  from: Bound;
  page: number;
}

/** The files that some pages come from. */
export const sources = (leaves: readonly Leaf[]): Bound[] => [...new Set(leaves.map((l) => l.from))];

/**
 * A new PDF out of these pages, in this order. Nothing on them gets drawn again: PDF.js copies what belongs to them,
 * and the links and bookmarks that still lead somewhere. If they all come from one file, its password stays as well.
 */
export async function bind(leaves: readonly Leaf[]): Promise<Uint8Array<ArrayBuffer>> {
  const all = sources(leaves);
  const parts = all.map((from, i) => {
    // It wants to hear which pages, from the first to the last, and then where each of them goes.
    const its = leaves.map((leaf, at) => ({ ...leaf, at })).filter((l) => l.from === from).sort((a, b) => a.page - b.page);
    return { document: i ? from.data.slice() : null, ...(i && from.password ? { password: from.password } : {}), includePages: its.map((l) => l.page), pageIndices: its.map((l) => l.at) };
  });
  // Instead of an error it returns nothing.
  const made = (await all[0]!.doc.extractPages(parts)) as Uint8Array<ArrayBuffer> | null;
  if (!made?.length) throw new Plainly('These pages did not want to come out. The PDF may be damaged.');
  return made;
}

/** Reads what somebody has typed: "1-3, 7, 10-" and so on. Null if there is no such page, or if I do not understand it. */
export function places(text: string, most: number): number[] | null {
  const out = new Set<number>();
  for (const word of text.replace(/\s*[-–]\s*/g, '-').split(/[,;\s]+/).filter(Boolean)) {
    const m = /^(\d*)(-?)(\d*)$/.exec(word);
    if (!m || (!m[1] && !m[3])) return null;
    const from = m[1] ? Number(m[1]) : 1;
    const to = m[2] ? (m[3] ? Number(m[3]) : most) : from;
    if (from < 1 || to < 1 || from > most || to > most) return null;
    for (let n = from; from <= to ? n <= to : n >= to; n += from <= to ? 1 : -1) out.add(n);
  }
  return out.size ? [...out] : null;
}

/** Takes a row apart after these places. */
export function apart<T>(row: readonly T[], after: readonly number[]): T[][] {
  const ends = [...new Set([...after.filter((n) => n > 0 && n < row.length), row.length])].sort((a, b) => a - b);
  return ends.map((end, i) => row.slice(ends[i - 1] ?? 0, end));
}
