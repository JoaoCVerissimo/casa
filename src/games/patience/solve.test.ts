import { expect, test } from 'vitest';
import { anyWay, circles } from '../../../test/patience';
import { deal, may, play, won } from './rules';
import { look, solve, turning } from './solve';

test('Nobody hears that a game is lost if it only takes a card back from home to win it.', () => {
  // This is where the plain hints end with some of the deals in this house. The quick search runs out of tables there.
  for (const seed of [24, 512, 663, 1222]) {
    const table = circles(seed, 3).at(-1)!;
    expect(solve(table), `${seed}`).toBe(null);
    const { way, lost } = look(table);
    expect(lost, `${seed}`).toBe(false);
    expect(way!.some((m) => m.from.startsWith('home')), `${seed}`).toBe(true);
    let t = table;
    for (const m of way!) {
      expect(may(t, m)).toBe(true);
      t = play(t, m);
    }
    expect(won(t)).toBe(true);
  }
});

test('When it says that a game is lost, nobody could win it by trying everything either.', () => {
  for (const [seed, draw] of [[570, 3], [656, 3], [687, 3], [31, 1], [113, 1], [150, 1]] as const) {
    const table = circles(seed, draw).at(-1)!;
    expect(look(table), `${seed}`).toEqual({ way: null, lost: true });
    expect(anyWay(table), `${seed}`).toBe(false);
  }
});

test('It says neither one nor the other if there is too much to look at.', () => {
  expect(look(deal(570, 3), 5)).toEqual({ way: null, lost: false });
});

test('Whoever goes back to where it says can still win, and it knows of no later place.', () => {
  const past = circles(570, 3);
  const at = turning(past)!;
  expect(at).toBeGreaterThan(0);
  expect(at).toBeLessThan(past.length - 1);
  expect(solve(past[at]!)).not.toBe(null);
  expect(solve(past[at + 1]!, 1000)).toBe(null);
});
