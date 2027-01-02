/** How to find what is in the house. What that is gets written down in `everything.ts`, and comes from there once somebody looks for something. */
import { findable, search, type Findable } from '../lib/search';
import { sent } from '../lib/sent';

export interface Thing extends Findable {
  /** Its address, without the slash in front. Whatever is outside of the house has all of it. */
  to: string;
  name: string;
  /** Where it is, for whoever sees two of the same name. */
  where: string;
  /** What it is for, in the words of its own page. Only pages have that. */
  text: string;
}

/** How a thing travels: its address, its name, where it is, what else people call it, and what it is for. */
export type Line = readonly [to: string, name: string, where: string, more: string, text?: string];

export const read = (lines: readonly Line[]): Thing[] => lines.map(([to, name, where, more, text = '']) => ({ to, name, where, text, ...findable(name, more) }));
export const look = (all: readonly Thing[], text: string, most: number): Thing[] => search(all, text, most);

/** Everything there is, from `src/pages/everything.json.ts`. */
export const everything = (base: string): (() => Promise<Thing[]>) => sent(() => `${base}everything.json`, async (it) => read((await it.json()) as Line[]));

/** A drawer of the card catalogue: what it says on the front, and the cards in it. */
export interface Drawer {
  name: string;
  cards: Thing[];
}

/**
 * All of it, for whoever does not know what to look for: a drawer for each room, and one for the exercises, or nobody would
 * see the rest of the gym for them. What is in no room is in the drawer of the library.
 *
 * The back room has none. It is there to be found in the games room, or by its name, and not by leafing.
 */
export function drawers(all: readonly Thing[]): Drawer[] {
  const first = ({ to }: Thing) => (to.startsWith('https:') ? '' : to.split('/')[0]!);
  const shown = all.filter((it) => first(it) !== 'backroom');
  const exercise = (it: Thing) => it.where === 'an exercise';
  const rooms = shown.filter((it) => it.where === 'a room');
  const ids = rooms.map(first);
  const room = (it: Thing) => (ids.includes(first(it)) ? first(it) : '');
  return [
    ...rooms.map((it) => ({ name: it.name.replace(/^The (.)/, (_, letter: string) => letter.toUpperCase()), cards: [it, ...shown.filter((other) => other !== it && !exercise(other) && room(other) === first(it))] })),
    // The coach has an order of his own for these, and nobody else would find anything in it.
    { name: 'Exercises', cards: shown.filter(exercise).sort((a, b) => a.name.localeCompare(b.name)) },
  ];
}
