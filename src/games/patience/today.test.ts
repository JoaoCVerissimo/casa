import { expect, it } from 'vitest';
import { deal, play, won } from './rules';
import { solve } from './solve';
import { after, dayOf, dealOfDay, isDay, read, seedOfDay, solved, written } from './today';

const DAY = '2026-12-26';

it('is the same for everybody on one day, and different on every day of a year', () => {
  expect(dealOfDay(DAY)).toEqual(deal(seedOfDay(DAY), 1));
  const year = Array.from({ length: 365 }, (_, i) => seedOfDay(dayOf(Date.UTC(2027, 0, 1 + i))));
  expect(new Set(year).size).toBe(365);
  expect(dayOf(Date.UTC(2026, 11, 26, 23, 59))).toBe(DAY);
  expect([isDay(DAY), isDay('2026-02-31x'), isDay('2026-13-01'), isDay('today')]).toEqual([true, false, false, false]);
});

it('writes a move in three letters, and only reads what is one', () => {
  for (const move of [{ from: 'stock', to: 'waste', many: 1 }, { from: 'pile 6', to: 'pile 0', many: 12 }, { from: 'waste', to: 'home 3', many: 1 }] as const) expect(read(written(move))).toEqual(move);
  for (const bad of ['', 'sw', 'sw0', 'sww1', 'x01', '071', 'SW1']) expect(read(bad), bad).toBeNull();
});

it('believes nobody who says that they have won, and plays it again', { timeout: 30_000 }, () => {
  const moves = solve(dealOfDay(DAY), 400_000)!;
  const proof = moves.map(written);
  expect(won(moves.reduce(play, dealOfDay(DAY)))).toBe(true);
  expect(solved(DAY, proof)).toBe(proof.length);
  expect(solved('2026-12-27', proof)).toBeNull();
  expect(solved(DAY, proof.slice(0, -1))).toBeNull();
  expect(solved(DAY, [...proof, 'sw1'])).toBeNull();
  expect(solved(DAY, ['ad1', ...proof])).toBeNull();
  expect(solved(DAY, [])).toBeNull();
});

it('knows how the cards lie after a few moves', () => {
  const [first, second] = solve(dealOfDay(DAY), 400_000)!;
  expect(after(DAY, [])).toEqual(dealOfDay(DAY));
  expect(after(DAY, [written(first!), written(second!)])).toEqual(play(play(dealOfDay(DAY), first!), second!));
  expect(after(DAY, ['ad1'])).toBeNull();
});
