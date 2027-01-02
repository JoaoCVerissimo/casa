/** Keeps the recipes: the ones that came with the house, the ones of whoever lives here, and the bin. Only this computer has them, unless there is a trunk. */
import { keep, whenever } from '../../casa/keep';
import { HOUSE, type House } from './house';
import { fits, idFor, type Recipe, tidy } from './recipe';

interface Kept {
  mine: Record<string, Recipe>;
  /** What somebody has thrown away, and when. */
  bin: Record<string, Recipe & { thrown: number }>;
}
const kept = keep<Kept>('recipes', { mine: {}, bin: {} }, 'kitchen');
const ears = new Set<() => void>();
/** Calls somebody whenever there is another recipe, or one less, even if that was in another window. */
export const changes = (ear: () => void): unknown => ears.add(ear);
const changed = () => ears.forEach((ear) => ear());
whenever('kitchen:recipes', changed);

const DAY = 86_400_000;
/** So long there is a way back. */
export const DAYS = 30;

const house = new Map(HOUSE.map((it) => [it.id, it]));
/** What the house knows about one of its own, no matter what somebody has made of it. */
export const ofHouse = (id: string): House | undefined => house.get(id);
export const isMine = (id: string): boolean => Object.hasOwn(kept.mine, id);

/** All of them, by name. */
export function all(): Recipe[] {
  const mine = Object.entries(kept.mine).map(([id, it]) => tidy({ ...it, id }));
  return [...mine, ...HOUSE.filter((it) => !isMine(it.id))].sort((a, b) => a.title.localeCompare(b.title));
}
export const recipe = (id: string): Recipe | undefined => (isMine(id) ? tidy({ ...kept.mine[id]!, id }) : house.get(id));
export const search = (asked: string): Recipe[] => all().filter((it) => fits(it, asked));

/** Writes one down. Without a name for its address it gets one. */
export function write(it: Recipe): Recipe {
  const id = it.id || idFor(it.title, (id) => house.has(id) || isMine(id) || Object.hasOwn(kept.bin, id));
  const neat = tidy({ ...it, id, changed: Date.now() });
  kept.mine = { ...kept.mine, [id]: neat };
  changed();
  return neat;
}

/** Into the bin with it. One of the house's comes back the way it was, without what somebody has changed. */
export function throwAway(id: string): void {
  const { [id]: gone, ...rest } = kept.mine;
  if (!gone) return;
  const old = Date.now() - DAYS * DAY;
  kept.bin = { ...Object.fromEntries(Object.entries(kept.bin).filter(([, it]) => it.thrown > old)), [id]: { ...gone, thrown: Date.now() } };
  kept.mine = rest;
  changed();
}
export const bin = (): (Recipe & { thrown: number })[] =>
  Object.entries(kept.bin).map(([id, it]) => ({ ...tidy({ ...it, id }), thrown: it.thrown })).filter((it) => it.thrown > Date.now() - DAYS * DAY).sort((a, b) => b.thrown - a.thrown);
/** Out of the bin again. */
export function back(id: string): void {
  const { [id]: it, ...rest } = kept.bin;
  if (!it) return;
  kept.mine = { ...kept.mine, [id]: tidy({ ...it, id, changed: Date.now() }) };
  kept.bin = rest;
  changed();
}
