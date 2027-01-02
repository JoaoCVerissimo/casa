/** Keeps the shopping list: which recipes are on it and for how many, what somebody has added, and what is in the basket already. */
import { keep, whenever } from '../casa/keep';
import type { Recipe } from './recipes/recipe';
import { type Batch, gather, type Wanted } from './sums/gather';
import { type Aisle, aisleOf } from './sums/words';
import type { Way } from './sums/write';

/** A recipe the way it was when somebody put it on the list. Whatever happens to it afterwards, the list stays what it is. */
export interface On {
  title: string;
  serves: number;
  /** How many the lines are for. */
  base: number;
  lines: string[];
}
export interface Kept {
  recipes: Record<string, On>;
  own: Record<string, { text: string; at: number }>;
  /** What is ticked off, and how much of it that was. If it becomes more, somebody has to go back to the shelf. */
  ticked: Record<string, string>;
}
export interface Entry extends Pick<Wanted, 'what' | 'much' | 'for'> {
  key: string;
  aisle: Aisle;
  done: boolean;
  own?: boolean;
}

/** Everything there is to buy, in the order of a shop. */
export function entries({ recipes, own, ticked }: Kept, way: Way = 'as'): Entry[] {
  const batches = Object.values(recipes).map(({ title, serves, base, lines }): Batch => ({ title, lines, times: serves / (base || 1) }));
  const wanted = gather(batches, way).map((w): Entry => ({ key: w.id, what: w.what, much: w.much, aisle: w.aisle, for: w.for, done: ticked[w.id] === w.much }));
  const mine = Object.entries(own).sort(([, a], [, b]) => a.at - b.at).map(([id, { text }]): Entry => ({ key: `own:${id}`, what: text, much: '', aisle: aisleOf(text), for: [], own: true, done: `own:${id}` in ticked }));
  const order = new Map<Aisle, Entry[]>();
  for (const it of [...wanted, ...mine]) order.set(it.aisle, [...(order.get(it.aisle) ?? []), it]);
  // What somebody has added can be in an aisle that no recipe goes to.
  return ORDER.flatMap((aisle) => order.get(aisle) ?? []);
}
const ORDER: readonly Aisle[] = ['greens', 'bread', 'meat', 'fish', 'dairy', 'dry', 'spices', 'tins', 'drinks', 'frozen', 'rest'];

const kept = keep<Kept>('list', { recipes: {}, own: {}, ticked: {} }, 'kitchen');
const ears = new Set<() => void>();
export const changes = (ear: () => void): unknown => ears.add(ear);
const changed = () => ears.forEach((ear) => ear());
whenever('kitchen:list', changed);
const set = (it: Partial<Kept>) => {
  Object.assign(kept, it);
  changed();
};

export const now = (): Kept => ({ recipes: kept.recipes, own: kept.own, ticked: kept.ticked });
/** Puts a recipe on it, or changes for how many it is. */
export const put = ({ id, title, serves: base, lines }: Recipe, serves: number): void => set({ recipes: { ...kept.recipes, [id]: { title, serves, base, lines } } });
export const change = (id: string, serves: number): void => (kept.recipes[id] ? set({ recipes: { ...kept.recipes, [id]: { ...kept.recipes[id], serves } } }) : undefined);
export const off = (id: string): void => {
  const { [id]: _, ...recipes } = kept.recipes;
  set({ recipes });
};
/** Something that is in no recipe. Several lines are several things. */
export function also(text: string): void {
  const at = Date.now();
  const lines = text.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim().slice(0, 200)).filter(Boolean);
  set({ own: { ...kept.own, ...Object.fromEntries(lines.map((text, i) => [(at + i).toString(36) + Math.random().toString(36).slice(2, 4), { text, at: at + i }])) } });
}
export function tick({ key, much }: Entry, done: boolean): void {
  const { [key]: _, ...rest } = kept.ticked;
  set({ ticked: done ? { ...rest, [key]: much } : rest });
}
export const drop = (key: string): void => {
  const { [key.slice(4)]: _, ...own } = kept.own;
  set({ own });
};
/** Begins a new one. What comes back is the old one, for whoever did not mean it. */
export function clear(): Kept {
  const old = now();
  set({ recipes: {}, own: {}, ticked: {} });
  return old;
}
export const restore = (it: Kept): void => set(it);
