import { keep } from '../casa/keep';

/** Where somebody has stopped, in every book they have opened. It is only written down in their own browser. */

export interface Place {
  /** Counted from the beginning of the book. */
  letter: number;
  /** How many there were. If a book gets bound again it may have a few more, or less. */
  of: number;
  /** When that was, in milliseconds. */
  when: number;
}

const kept = keep('places', { all: {} as Record<string, Place>, open: '' }, 'reading');

/** The letter somebody has stopped at, if they have ever been in there. */
export function placeIn(id: string, of: number): number | null {
  const it = kept.all[id];
  if (!it || !(it.of > 0) || !Number.isFinite(it.letter)) return null;
  return Math.min(of, Math.max(0, it.of === of ? it.letter : Math.round((it.letter / it.of) * of)));
}
export const placeOf = (id: string): Place | undefined => kept.all[id];
export function remember(id: string, letter: number, of: number, when = Date.now()): void {
  kept.all = { ...kept.all, [id]: { letter: Math.round(letter), of, when } };
}
export function forget(id: string): void {
  const { [id]: _, ...rest } = kept.all;
  kept.all = rest;
  if (kept.open === id) kept.open = '';
}

/** How much of a book has to be behind somebody before they have begun it, and how little is left once they are through. */
export const inside = (share: number): boolean => share > 0.004 && share < 0.995;
/** The book somebody has read in last, if they are in the middle of it. */
export function lately(): string | null {
  const begun = Object.entries(kept.all).filter(([, { letter, of }]) => inside(letter / of));
  return begun.sort(([, a], [, b]) => b.when - a.when)[0]?.[0] ?? null;
}

/** The book that lies on the table. */
export const lying = {
  get id(): string {
    return kept.open;
  },
  set id(to) {
    kept.open = to;
  },
};
