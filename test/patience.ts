import { deal, hint, may, moves, open, play, won, type Move, type Table } from '../src/games/patience/rules';

/** Games of patience for the tests, played by somebody who is not very clever, and looked at by somebody who has all the time in the world. */

const mark = (t: Table) => `${t.homes}|${t.stock.length}|${t.waste.length}|${t.piles.map((p) => `${p.down}:${p.cards}`).sort().join('/')}`;
/** Every table of a game in which somebody does nothing but follow the plain hints, until they are where they have been before. */
export function circles(seed: number, draw: 1 | 3): Table[] {
  const past = [deal(seed, draw)];
  for (const been = new Set<string>(); !been.has(mark(past.at(-1)!)); past.push(play(past.at(-1)!, hint(past.at(-1)!)!))) been.add(mark(past.at(-1)!));
  return past;
}
/** Tries everything that the rules allow, one after the other and without any shortcut. */
export function anyWay(start: Table): boolean {
  const seen = new Set([mark(start)]);
  const todo = [start];
  for (let t; (t = todo.pop()); ) {
    if (won(t) || open(t)) return true;
    const back = t.homes.flatMap((_, s) => t!.piles.map((_, i): Move => ({ from: `home ${s}`, to: `pile ${i}`, many: 1 })));
    for (const m of [...moves(t), ...back.filter((m) => may(t!, m))]) {
      const next = play(t, m);
      if (seen.has(mark(next))) continue;
      seen.add(mark(next));
      todo.push(next);
    }
  }
  return false;
}
