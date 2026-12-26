import { expect, test } from 'vitest';
import { CARD, EDGE, laid, pointed } from './layout';
import { deal, moves, play, type Table } from './rules';

test('Every card lies on the table, and whoever points at what can be seen of one gets that one.', () => {
  let dice = 3;
  const roll = (n: number) => (dice = (dice * 16807) % 2147483647) % n;
  // The longest pile there can be: six on their back, and a whole suit on top of them.
  const longest: Table = { ...deal(4), piles: [{ cards: Array.from({ length: 19 }, (_, i) => i), down: 6 }, ...deal(4).piles.slice(1).map(() => ({ cards: [], down: 0 }))], stock: [], waste: [] };
  const tables = [longest];
  for (const draw of [1, 3] as const) {
    let t = deal(20 + draw, draw);
    for (let i = 0; i < 80; i++) {
      tables.push(t);
      const some = moves(t);
      if (some.length) t = play(t, some[roll(some.length)]!);
    }
  }
  for (const t of tables) {
    const all = laid(t);
    for (const l of all) {
      expect(Math.abs(l.x) + CARD.wide / 2).toBeLessThan(EDGE.x);
      expect(Math.abs(l.z) + CARD.high / 2).toBeLessThan(EDGE.z);
      if (!l.spot.startsWith('pile') || !l.up) continue;
      // Its upper edge is what the next one leaves of it, and there has to be enough of it for a finger to read.
      const under = all.find((o) => o.spot === l.spot && o.over === l.over + 1);
      if (under) expect(under.z - l.z).toBeGreaterThan(0.017);
      expect(pointed(t, l.x, l.z - CARD.high / 2 + 0.004)?.card?.card).toBe(l.card);
    }
  }
  expect(pointed(longest, 0, 0.36)).toBe(null);
  expect(pointed(longest, ...([0.094, -0.15] as const))).toMatchObject({ spot: 'pile 4', card: null });
});
