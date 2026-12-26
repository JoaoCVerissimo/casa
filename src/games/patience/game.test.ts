import { expect, test } from 'vitest';
import { DEALS } from './deals';
import { Patience } from './game';
import { deal } from './rules';
import { solve } from './solve';

test('Every tenth deal in the list can really be won, with one card at a time and with three.', { timeout: 60_000 }, () => {
  for (const draw of [1, 3] as const) {
    const all = DEALS[draw].split(' ').map(Number);
    expect(all.length).toBeGreaterThan(300);
    expect(new Set(all).size).toBe(all.length);
    for (let i = 5; i < all.length; i += 10) expect(solve(deal(all[i]!, draw), 700)).not.toBe(null);
  }
});

test('Somebody plays a game to its end, takes a few moves back on the way, and has won once.', () => {
  const it = new Patience(() => 0.4);
  const way = solve(it.table, 700)!;
  for (const [i, move] of way.entries()) {
    expect(it.move(move)).toBe(true);
    if (i % 9 || it.won) continue;
    const { table } = it;
    it.back();
    expect(it.moves).toBe(i);
    it.move(move);
    expect(it.table).toEqual(table);
  }
  // The rest goes home by itself.
  it.finish();
  while (it.finishing) it.home();
  expect(it.won).toBe(true);
  expect(it.wins).toBe(1);
  expect(it.news).toContain('You have won');
  it.back();
  expect(it.won).toBe(true);
  it.fresh();
  expect(it.won).toBe(false);
  expect(it.moves).toBe(0);
});
