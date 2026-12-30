import { describe, expect, it } from 'vitest';
import { FIELD } from '../plan';
import { CARD, CHIP, DECK, PAIR, PILES, POT, reach, seats, seen, SPOTS, type Size, type Spot } from './layout';

interface Patch {
  what: string;
  x: readonly [number, number];
  z: readonly [number, number];
}
const patch = (what: string, [x, z]: Spot, wide: number, high: number): Patch => ({ what, x: [x - wide / 2, x + wide / 2], z: [z - high / 2, z + high / 2] });
const cards = (what: string, at: Spot, size: Size, apart = 0) => patch(what, at, CARD[size][0] + apart, CARD[size][1]);

const [across, deep] = [0, 1].map((k) => (Math.max(...PILES.map((p) => p[k]!)) + CHIP.r) * 2) as [number, number];
const chips = (what: string, at: Spot) => patch(what, at, across, deep);

describe('where things lie on the poker table', () => {
  for (const tall of [false, true])
    it(`has room for everything ${tall ? 'on a phone' : 'in a wide window'}, and nothing lies on top of anything else`, () => {
      const all = [
        ...SPOTS.map((at, i) => cards(`card ${i}`, at, 'board')),
        cards('pack', DECK, 'theirs'),
        chips('pot', POT),
        ...seats(tall).flatMap((s, i) => [
          cards(`cards of ${i}`, s.cards, i ? 'theirs' : 'own', i ? PAIR.shown : PAIR.own),
          chips(`chips of ${i}`, s.chips),
          // Nobody puts in all kinds at once, so there is hardly ever anything in the second row.
          patch(`bet of ${i}`, s.bet, across, deep * 0.8),
          patch(`button of ${i}`, s.button, 0.045, 0.045),
        ]),
      ];
      for (const [i, a] of all.entries())
        for (const b of all.slice(i + 1)) {
          const apart = a.x[1] <= b.x[0] + 1e-9 || b.x[1] <= a.x[0] + 1e-9 || a.z[1] <= b.z[0] + 1e-9 || b.z[1] <= a.z[0] + 1e-9;
          expect(apart, `${a.what} and ${b.what}`).toBe(true);
        }
      const { x, far, near } = reach(tall);
      for (const { what, x: [a, b], z: [c, d] } of all) {
        expect(a >= -x && b <= x && c >= far && d <= near, `${what} is in the picture`).toBe(true);
        // The table is round at both ends.
        const end = Math.max(0, Math.max(-a, b) - (FIELD.x - FIELD.r));
        expect(Math.hypot(end, Math.max(-c, d)), `${what} is on the cloth`).toBeLessThan(FIELD.r + 0.055);
      }
    });

  it('goes around clockwise from whoever looks', () => {
    expect([0, 1, 2, 3, 4, 5].map((i) => seen(i, 2))).toEqual([4, 5, 0, 1, 2, 3]);
    expect([0, 1, 2, 3, 4, 5].map((i) => seen(i, -1))).toEqual([0, 1, 2, 3, 4, 5]);
    const [, left, , top, , right] = seats(false);
    expect(left!.name[0]).toBeLessThan(0);
    expect(top!.name[1]).toBeLessThan(0);
    expect(right!.name).toEqual([-left!.name[0], left!.name[1]]);
  });
});
