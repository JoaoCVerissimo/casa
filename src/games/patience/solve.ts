import { may, moves, open, play, rank, safe, suit, taken, won, type Move, type Table } from './rules.ts';

/**
 * Looks for a way to win, and knows every card, which nobody else does. That is how it is sure that a game can be won.
 * Null means that it has not found one, not that there is none.
 */
export const solve = (start: Table, most = 20_000): Move[] | null => search(start, most, false).way;

/** What somebody finds out who looks for a way to win. If there is no way and it is not lost either, there was too much to look at. */
export interface Look {
  way: Move[] | null;
  /** There is no way. That is not a guess: it has tried everything somebody could still do. */
  lost: boolean;
}
/**
 * Looks for a way the quick one does not find, and leaves nothing out, not even taking a card back from home. So if it
 * runs out of tables, there is no way. The quick one goes first, because most games can be won.
 */
export function look(start: Table, most = 10_000): Look {
  const way = solve(start, Math.min(QUICK, most));
  return way ? { way, lost: false } : search(start, most, true);
}
/** That many tables are enough for nearly every game that can be won. */
const QUICK = 1000;

/**
 * All the tables of a game, and the last one is lost: which is the latest that it knows a way from? Whatever is lost once
 * stays lost, so it can halve them. Null if it does not know of any.
 */
export function turning(past: readonly Table[]): number | null {
  let [good, bad] = [-1, past.length - 1];
  while (bad - good > 1) {
    const at = (good + bad) >> 1;
    if (solve(past[at]!, QUICK)) good = at;
    else bad = at;
  }
  return good < 0 ? null : good;
}

/** Nobody is ever going to miss a card that goes home now, so there is no need to try anything else first. */
function sure(table: Table, { from, to }: Move, whole: boolean): boolean {
  if (!to.startsWith('home')) return false;
  const card = taken(table, from)[0]!;
  if (!safe(table, card) || !whole) return safe(table, card);
  // With three at a time, whoever takes one card from the waste gets to see others the next time around. That can be too early.
  if (from === 'waste' && table.draw === 3) return false;
  // Cards can come back from home, and somebody may want that for the other suit of the same colour.
  return rank(card) < 2 || table.homes[3 - suit(card)]! >= rank(card) - 1;
}
/** Takes a card back from home, and puts it on a pile. An ace or a two is of no use there. */
const back = (table: Table): Move[] =>
  table.homes.flatMap((n, s) => (n < 3 ? [] : table.piles.map((_, i): Move => ({ from: `home ${s}`, to: `pile ${i}`, many: 1 })).filter((m) => may(table, m))));

function search(start: Table, most: number, whole: boolean): Look {
  /** The same table, whichever pile is where. */
  const mark = (t: Table) => `${t.homes}|${t.stock.length}|${t.waste.length}|${t.piles.map((p) => `${p.down}:${p.cards}`).sort().join('/')}`;
  /** How far it is from the end, more or less. */
  const far = (t: Table) => {
    let n = 0;
    for (const { cards, down } of t.piles) {
      n += down * 6;
      // Whoever lies on top of a lower card of its own suit is in its way.
      for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) if (suit(cards[i]!) === suit(cards[j]!) && rank(cards[i]!) < rank(cards[j]!)) n += 2;
    }
    return n + (52 - t.homes.reduce((a, b) => a + b)) * 3 + (t.stock.length + t.waste.length) * 0.6;
  };
  interface Node {
    table: Table;
    before: Node | null;
    move: Move | null;
    deep: number;
  }
  const seen = new Set([mark(start)]);
  // The most promising ones first, in boxes, because sorting them would take longer than looking at them.
  const boxes: Node[][] = [];
  const put = (it: Node) => (boxes[Math.floor(far(it.table) + it.deep * 0.05)] ??= []).push(it);
  put({ table: start, before: null, move: null, deep: 0 });
  for (let n = 0; n < most; n++) {
    const box = boxes.find((b) => b?.length);
    if (!box) return { way: null, lost: whole };
    const it = box.pop()!;
    if (won(it.table) || open(it.table)) {
      const way: Move[] = [];
      let table = it.table;
      for (let at: Node | null = it; at?.move; at = at.before) way.unshift(at.move);
      while (!won(table)) {
        const next = moves(table).find((m) => m.to.startsWith('home'))!;
        way.push(next);
        table = play(table, next);
      }
      return { way, lost: false };
    }
    const all = moves(it.table);
    // If a card can go home and nobody will miss it, there is no need to think.
    const one = all.find((m) => sure(it.table, m, whole));
    for (const move of one ? [one] : whole ? [...all, ...back(it.table)] : all) {
      const table = play(it.table, move);
      const name = mark(table);
      if (seen.has(name)) continue;
      seen.add(name);
      put({ table, before: it, move, deep: it.deep + 1 });
    }
  }
  return { way: null, lost: false };
}
