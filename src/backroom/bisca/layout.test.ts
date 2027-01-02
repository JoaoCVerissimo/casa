import { describe, expect, it } from 'vitest';
import { PAIR } from '../plan';
import { HIGH, type Lies, type Spot } from '../sueca/layout';
import { HELD, own, played, reach, seen, STOCK, taken, theirs, TURNED, under, WIDE } from './layout';

/** The four corners of a card. */
const corners = ({ at: [x, z], tilt }: Lies, wide: number): Spot[] =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
    const [p, q] = [(a * wide) / 2, (b * wide * HIGH) / 2];
    return [x + p * Math.cos(tilt) + q * Math.sin(tilt), z - p * Math.sin(tilt) + q * Math.cos(tilt)];
  });
/** Whether there is a line with one card on each side of it. */
const apart = (a: Spot[], b: Spot[]) =>
  [a, b].some((it) => it.some((p, i) => {
    const q = it[(i + 1) % 4]!;
    const side = ([x, z]: Spot) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
    const inside = Math.sign(side(it[(i + 2) % 4]!));
    return (it === a ? b : a).every((s) => side(s) * inside <= 1e-9);
  }));

describe('where things lie on the table for two', () => {
  for (const tall of [false, true])
    it(`has room for everything ${tall ? 'on a phone' : 'in a wide window'}`, () => {
      const wide = tall ? WIDE.tall : WIDE.own;
      const heap = (ours: boolean) => Array.from({ length: 20 }, (_, i) => corners(taken(ours, i), WIDE.theirs));
      const groups = {
        own: [0, 1, 2].map((i) => corners(own(i, tall), wide)),
        theirs: [0, 1, 2].map((i) => corners(theirs(i), WIDE.theirs)),
        trick: [0, 1].map((i) => corners(played(i), WIDE.played)),
        stock: [corners(STOCK, WIDE.stock), corners(TURNED, WIDE.stock)],
        ours: heap(true),
        others: heap(false),
      };
      const { x, far, near } = reach(tall);
      const all = Object.entries(groups);
      for (const [i, [what, group]] of all.entries())
        for (const a of group) {
          for (const [p, q] of a) {
            expect(Math.abs(p) <= x && q >= far && q <= near, `${what} is in the picture`).toBe(true);
            if (!(tall && what === 'own')) expect(Math.max(Math.abs(p), Math.abs(q)), `${what} is on the table`).toBeLessThan(PAIR.half);
          }
          for (const [other, them] of all.slice(i + 1)) for (const b of them) expect(apart(a, b), `${what} and ${other}`).toBe(true);
        }
      // One's own are next to each other, and both cards of a trick can be seen as a whole.
      for (const group of [groups.own, groups.trick]) for (const [i, a] of group.entries()) for (const b of group.slice(i + 1)) expect(apart(a, b)).toBe(true);
    });

  it('shows enough of the card that says what is trumps', () => {
    const right = Math.max(...corners(TURNED, WIDE.stock).map(([x]) => x));
    expect(right - (STOCK.at[0] + WIDE.stock / 2)).toBeGreaterThan(WIDE.stock * HIGH * 0.55);
  });

  it('holds every hand above the wood around the cloth, and lays everything else on the cloth', () => {
    for (const tall of [false, true]) expect(under(own(1, tall), tall ? WIDE.tall : WIDE.own)).toBe(PAIR.rim);
    expect(HELD).toBeGreaterThan(PAIR.rim);
    for (const place of [0, 1]) expect(under(played(place), WIDE.played)).toBe(0);
    for (const it of [STOCK, TURNED]) expect(under(it, WIDE.stock)).toBe(0);
  });

  it('has whoever looks on the near side, and everybody else who watches behind the first chair', () => {
    expect([0, 1].map((seat) => seen(seat, 1))).toEqual([1, 0]);
    expect([0, 1].map((seat) => seen(seat, -1))).toEqual([0, 1]);
  });
});
