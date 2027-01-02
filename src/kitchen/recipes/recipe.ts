/** What a recipe is, in this house: lines the way somebody has written them. What they mean is worked out every time, in `sums/`. */
import { bare } from '../sums/words';

export interface Recipe {
  id: string;
  title: string;
  /** How many of `makes`: 4 people, 12 pieces. */
  serves: number;
  makes: string;
  /** From the beginning to the table. Nought means that nobody knows. */
  minutes: number;
  lines: string[];
  steps: string[];
  note: string;
  /** Who has told me: a name, or an address. */
  source: string;
  /** A few words to find it by. */
  words: string[];
  /** When somebody has written something into it, in milliseconds. Nought is one of mine, as it came with the house. */
  changed: number;
}

const text = (it: unknown, most: number): string => (typeof it === 'string' || typeof it === 'number' ? String(it) : '').replace(/\r\n?/g, '\n').trim().slice(0, most);
const list = (it: unknown, most: number): string[] => (Array.isArray(it) ? it : []).map((one) => text(one, 2000).replace(/\s+/g, ' ')).filter(Boolean).slice(0, most);
const between = (n: unknown, low: number, high: number, or: number): number => (Number.isFinite(Number(n)) && Number(n) > 0 ? Math.min(high, Math.max(low, Number(n))) : or);

/** Whatever somebody has sent me, or an old trunk: afterwards it is a recipe, and nothing that could break the page. */
export function tidy(it: Partial<Record<keyof Recipe, unknown>>): Recipe {
  return {
    id: text(it.id, 80),
    title: text(it.title, 200).replace(/\s+/g, ' ') || 'Without a name',
    serves: Math.round(between(it.serves, 1, 999, 4) * 2) / 2,
    makes: text(it.makes, 40).replace(/\s+/g, ' ') || 'people',
    minutes: Math.round(between(it.minutes, 0, 60 * 24 * 14, 0)),
    lines: list(it.lines, 200),
    steps: list(it.steps, 200),
    note: text(it.note, 4000),
    source: text(it.source, 500).replace(/\s+/g, ' '),
    words: [...new Set(list(it.words, 20).map((w) => w.toLowerCase().slice(0, 40)))],
    changed: between(it.changed, 0, 1e14, 0),
  };
}

/** These two mean something else in the address. */
const MEANT = ['new', 'bring'];
/** A name for the address of the page that nobody else has yet. */
export function idFor(title: string, taken: (id: string) => boolean): string {
  const it = bare(title).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'recipe';
  for (let i = 1; ; i++) {
    const id = i === 1 ? it : `${it}-${i}`;
    if (!taken(id) && !MEANT.includes(id)) return id;
  }
}

/** Whether it has all of the words somebody is looking for, no matter where. */
export function fits(it: Recipe, asked: string): boolean {
  const all = bare([it.title, it.note, it.source, ...it.words, ...it.lines].join(' '));
  return bare(asked).split(/\s+/).every((word) => all.includes(word));
}

export const hours = (minutes: number): string => {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ');
};
