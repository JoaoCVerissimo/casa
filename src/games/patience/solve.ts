import { moves, open, play, rank, safe, suit, taken, won, type Move, type Table } from './rules.ts';

/**
 * Looks for a way to win, and knows every card, which nobody else does. That is how it is sure that a game can be won.
 * Null means that it has not found one, not that there is none.
 */
export function solve(start: Table, most = 20_000): Move[] | null {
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
    if (!box) return null;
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
      return way;
    }
    const all = moves(it.table);
    // If a card can go home and nobody will miss it, there is no need to think.
    const sure = all.find((m) => m.to.startsWith('home') && safe(it.table, taken(it.table, m.from)[0]!));
    for (const move of sure ? [sure] : all) {
      const table = play(it.table, move);
      const name = mark(table);
      if (seen.has(name)) continue;
      seen.add(name);
      put({ table, before: it, move, deep: it.deep + 1 });
    }
  }
  return null;
}
