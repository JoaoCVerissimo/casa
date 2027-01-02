/** Makes one shopping list out of many lines: the same thing only once, added up, and where it is in a shop. */
import { dense } from './dense';
import { read, without } from './read';
import { type Aisle, AISLES, aisleOf, bare, core, idOf, named, type Tongue, unitOf } from './words';
import { counted, figure, type Way } from './write';

export interface Batch {
  title: string;
  lines: readonly string[];
  /** How many times as much as it says. */
  times: number;
}
export interface Wanted {
  /** The same for onions and for `cebola picada`. */
  id: string;
  what: string;
  much: string;
  aisle: Aisle;
  /** What it is for. */
  for: readonly string[];
}

interface Heap {
  what: string;
  tongue: Tongue;
  weight: number;
  volume: number;
  own: Map<string, number>;
  units: Set<string>;
  for: Set<string>;
}

/** `For the topping:` is not for sale. */
export const heading = (text: string): boolean => /[:：]\s*$/.test(text) && read(text).from === null;
const TIN = /^(?:x\s*)?\(?\d+\s*(?:g|kg|ml|oz)\)?\s+(?:tins?|cans?|latas?)(?![\p{L}])/iu;
const SPOONS = ['tsp', 'dsp', 'tbsp'];
const ABROAD = ['cup', 'oz', 'lb', 'floz'];
/** What is bought as a whole, so half of it is one. */
const up = (n: number) => Math.ceil(n - 1e-6);

/** Nobody has to buy water. */
export const fromTheTap = (what: string): boolean => idOf(what) === 'water';

export function gather(batches: readonly Batch[], way: Way = 'as'): Wanted[] {
  const heaps = new Map<string, Heap>();
  for (const { title, lines, times } of batches)
    for (const text of lines) {
      const line = read(text);
      if (!line.raw || heading(text)) continue;
      const said = without(line.what) || line.what;
      // Two peppers are vegetables. A pinch of pepper, or some of it to taste, is not.
      const what = bare(core(said)) === 'pepper' && (line.from === null || (line.unit && line.unit.kind !== 'weight')) ? 'black pepper' : said;
      const id = idOf(what);
      if (id === 'water') continue;
      let heap = heaps.get(id);
      if (!heap) heaps.set(id, (heap = { what: core(what), tongue: line.tongue, weight: 0, volume: 0, own: new Map(), units: new Set(), for: new Set() }));
      heap.for.add(title);
      if (line.from === null) continue;
      // If it is three or four of them, somebody needs four at home.
      const n = (line.to ?? line.from) * times;
      const unit = line.unit ?? (TIN.test(what) ? unitOf('tin') : null);
      if (unit?.kind === 'weight') heap.weight += n * unit.size;
      else if (unit?.kind === 'volume') heap.volume += n * unit.size;
      else heap.own.set(unit?.id ?? '', (heap.own.get(unit?.id ?? '') ?? 0) + n);
      if (unit && unit.kind !== 'own') heap.units.add(unit.id);
    }
  const order = Object.keys(AISLES);
  return [...heaps]
    .map(([id, heap]) => written(id, heap, way))
    .sort((a, b) => order.indexOf(a.aisle) - order.indexOf(b.aisle) || a.what.localeCompare(b.what));
}

function written(id: string, { what, tongue, weight, volume, own, units, for: whom }: Heap, way: Way): Wanted {
  const much: string[] = [];
  const thick = dense(id);
  let about = false;
  // Both of them only become one if somebody has weighed it. Otherwise it says both.
  if (weight && volume && thick) {
    weight += volume * thick;
    volume = 0;
    about = true;
  }
  const only = (ids: readonly string[]) => [...units].every((u) => ids.includes(u));
  const say = (n: number, base: string) => {
    const unit = unitOf(base);
    const it = figure(n / unit.size, unit, tongue, way, id);
    much.push(`${about || it.about ? (tongue === 'pt' ? 'cerca de ' : 'about ') : ''}${it.text}`);
  };
  if (weight) say(weight, only([...ABROAD, ...SPOONS]) ? 'oz' : 'g');
  if (volume) say(volume, only(SPOONS) ? 'tbsp' : only([...ABROAD, ...SPOONS]) ? 'cup' : 'ml');
  const count = own.get('');
  for (const [unit, n] of own) if (unit) much.push(figure(up(n), unitOf(unit), tongue).text);
  if (count) much.unshift(String(up(count)));
  const name = named(what);
  // One says `2 onions`, but `500 g onions` as well.
  const called = name?.good.some ? counted(what, !count || up(count) > 1 || much.length > 1) : what;
  return { id, what: own.has('tin') ? called.replace(/^tinned /, '') : called, much: much.join(' + '), aisle: aisleOf(what), for: [...whom] };
}
