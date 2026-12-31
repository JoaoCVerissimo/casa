/** How to find what is in the house. What that is gets written down in `everything.ts`, and comes from there once somebody looks for something. */
import { findable, search, type Findable } from '../lib/search';
import { sent } from '../lib/sent';

export interface Thing extends Findable {
  /** Its address, without the slash in front. Whatever is outside of the house has all of it. */
  to: string;
  name: string;
  /** Where it is, for whoever sees two of the same name. */
  where: string;
}

/** How a thing travels: its address, its name, where it is, and what else people call it. */
export type Line = readonly [to: string, name: string, where: string, more: string];

export const read = (lines: readonly Line[]): Thing[] => lines.map(([to, name, where, more]) => ({ to, name, where, ...findable(name, more) }));
export const look = (all: readonly Thing[], text: string, most: number): Thing[] => search(all, text, most);

/** Everything there is, from `src/pages/everything.json.ts`. */
export const everything = (base: string): (() => Promise<Thing[]>) => sent(() => `${base}everything.json`, async (it) => read((await it.json()) as Line[]));
