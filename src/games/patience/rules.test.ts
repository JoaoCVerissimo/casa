import { expect, it } from 'vitest';
import { best, deal, hint, may, moves, open, play, taken, won, type Table } from './rules';
import { solve } from './solve';

/** Every card there is, once each. */
const whole = (t: Table) => [...t.stock, ...t.waste, ...t.piles.flatMap((p) => p.cards), ...t.homes.flatMap((n, s) => Array.from({ length: n }, (_, i) => s * 13 + i))].sort((a, b) => a - b);
const all = Array.from({ length: 52 }, (_, i) => i);
const [SPADES, HEARTS, , CLUBS] = [0, 13, 26, 39];
const table = (it: Partial<Table>): Table => ({ stock: [], waste: [], homes: [0, 0, 0, 0], piles: Array.from({ length: 7 }, () => ({ cards: [], down: 0 })), draw: 1, ...it });
const piles = (...some: number[][]) => Array.from({ length: 7 }, (_, i) => ({ cards: some[i] ?? [], down: 0 }));

it('deals seven piles, and the same ones for the same number', () => {
  const t = deal(7);
  expect(t.piles.map((p) => [p.cards.length, p.down])).toEqual([[1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5], [7, 6]]);
  expect(t.stock).toHaveLength(24);
  expect(whole(t)).toEqual(all);
  expect(deal(7)).toEqual(t);
  expect(deal(8)).not.toEqual(t);
});

it('lets a card go onto the next one of the other colour, a king into a gap, and an ace home', () => {
  // The nine of hearts, the eight of spades, the eight of hearts, a king, an ace.
  const t = table({ piles: piles([HEARTS + 8], [SPADES + 7], [HEARTS + 7], [CLUBS + 12], [SPADES]) });
  expect(may(t, { from: 'pile 1', to: 'pile 0', many: 1 })).toBe(true);
  expect(may(t, { from: 'pile 2', to: 'pile 0', many: 1 })).toBe(false);
  expect(may(t, { from: 'pile 0', to: 'pile 1', many: 1 })).toBe(false);
  expect(may(t, { from: 'pile 3', to: 'pile 6', many: 1 })).toBe(true);
  expect(may(t, { from: 'pile 0', to: 'pile 6', many: 1 })).toBe(false);
  expect(may(t, { from: 'pile 4', to: 'home 0', many: 1 })).toBe(true);
  expect(may(t, { from: 'pile 4', to: 'home 1', many: 1 })).toBe(false);
  // It comes back from there as well, if somebody needs it.
  const two = play(table({ piles: piles([HEARTS + 1], [SPADES]) }), { from: 'pile 1', to: 'home 0', many: 1 });
  expect(play(two, { from: 'home 0', to: 'pile 0', many: 1 }).piles[0]!.cards).toEqual([HEARTS + 1, SPADES]);
});

it('moves several at once, and turns over what was under them', () => {
  const t = table({ piles: [{ cards: [5, HEARTS + 8, SPADES + 7], down: 1 }, { cards: [CLUBS + 9], down: 0 }, ...piles().slice(2)] });
  expect(taken(t, 'pile 0', 3)).toEqual([]);
  const after = play(t, { from: 'pile 0', to: 'pile 1', many: 2 });
  expect(after.piles[1]).toEqual({ cards: [CLUBS + 9, HEARTS + 8, SPADES + 7], down: 0 });
  expect(after.piles[0]).toEqual({ cards: [5], down: 0 });
});

it('turns over one card or three, and begins again after the last', () => {
  let t = deal(3, 3);
  const top = t.stock.at(-3);
  t = play(t, { from: 'stock', to: 'waste', many: 1 });
  expect([t.waste.length, t.waste.at(-1)]).toEqual([3, top]);
  const first = t.waste[0];
  for (let i = 0; i < 7; i++) t = play(t, { from: 'stock', to: 'waste', many: 1 });
  expect(may(t, { from: 'stock', to: 'waste', many: 1 })).toBe(false);
  t = play(t, { from: 'waste', to: 'stock', many: 1 });
  expect([t.stock.length, t.waste.length, t.stock.at(-1)]).toEqual([24, 0, first]);
});

it('never loses a card, whatever somebody does', () => {
  let t = deal(20);
  let dice = 5;
  for (let i = 0; i < 600; i++) {
    const some = moves(t);
    if (!some.length) break;
    dice = (dice * 16807) % 2147483647;
    t = play(t, some[dice % some.length]!);
    expect(whole(t)).toEqual(all);
  }
});

it('sends a card where it belongs when somebody only touches it', () => {
  const t = table({ piles: piles([HEARTS + 8], [SPADES + 7], [SPADES]) });
  expect(best(t, 'pile 2')?.to).toBe('home 0');
  expect(best(t, 'pile 1')?.to).toBe('pile 0');
  expect(best(t, 'pile 0')).toBeNull();
  expect(hint(t)?.to).toBe('home 0');
});

it('finds a way to win, and that is one', () => {
  let found = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const way = solve(deal(seed), 3000);
    if (!way) continue;
    found++;
    let t = deal(seed);
    for (const m of way) {
      expect(may(t, m), `${seed}`).toBe(true);
      t = play(t, m);
    }
    expect(won(t)).toBe(true);
  }
  expect(found).toBeGreaterThan(3);
});

it('knows when the rest is only work', () => {
  expect(open(table({ piles: piles([HEARTS + 12], [CLUBS + 11]) }))).toBe(true);
  expect(open(deal(1))).toBe(false);
  expect(open(table({ homes: [13, 13, 13, 13] }))).toBe(false);
});
