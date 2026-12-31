import { describe, expect, it } from 'vitest';
import { SMALL } from '../plan';
import { covers, HELD, HIGH, own, played, reach, seen, sorted, taken, theirs, turned, under, WIDE, type Lies, type Spot } from './layout';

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
const cards = (what: string, all: Lies[], wide: number) => all.map((it) => ({ what, at: corners(it, wide) }));

describe('where things lie on the small table', () => {
  for (const tall of [false, true])
    it(`has room for everything ${tall ? 'on a phone' : 'in a wide window'}`, () => {
      for (let many = 1; many <= 10; many++) {
        const mine = cards('own', own(many, tall), tall ? WIDE.tall : WIDE.own);
        const groups = [
          mine,
          ...[1, 2, 3].map((k) => cards(`cards of ${k}`, theirs(k, many), WIDE.theirs)),
          cards('trick', [0, 1, 2, 3].map(played), WIDE.played),
          ...[true, false].map((ours) => cards(ours ? 'ours' : 'theirs', Array.from({ length: 10 }, (_, i) => taken(ours, i, tall)), WIDE.theirs)),
        ];
        const { x, far, near } = reach(tall);
        for (const [i, group] of groups.entries())
          for (const a of group) {
            for (const [p, q] of a.at) expect(Math.abs(p) <= x && q >= far && q <= near, `${a.what} is in the picture, with ${many}`).toBe(true);
            // Cards of one kind may lie on top of each other, and what has been won gets close to one's own at the end of a round.
            for (const other of groups.slice(i + 1)) for (const b of other) if (!(tall && [a, b].some((it) => it.what === 'ours'))) expect(apart(a.at, b.at), `${a.what} and ${b.what}, with ${many}`).toBe(true);
          }
        // All of them are on the table, apart from one's own on a phone. Those are in somebody's hand.
        for (const { what, at } of groups.slice(tall ? 1 : 0).flat()) for (const [p, q] of at) expect(Math.max(Math.abs(p), Math.abs(q)), what).toBeLessThan(SMALL.half);
      }
      // The one that says what is trumps lies in front of whoever has dealt, and nobody plays a card on top of it.
      for (const k of [1, 2, 3]) for (const a of cards('turned', [turned(k)], WIDE.trump)) for (const b of cards('trick', [0, 1, 2, 3].map(played), WIDE.played)) expect(apart(a.at, b.at), `${k}`).toBe(true);
    });

  it('knows which cards lie on the wood, and holds every hand above that', () => {
    for (const tall of [false, true])
      for (let many = 1; many <= 10; many++) {
        const hands = [...own(many, tall).map((it) => [it, tall ? WIDE.tall : WIDE.own] as const), ...[1, 2, 3].flatMap((k) => theirs(k, many).map((it) => [it, WIDE.theirs] as const))];
        for (const [it, wide] of hands) {
          const out = Math.max(...corners(it, wide).flat().map(Math.abs));
          expect(under(it, wide), `${out}`).toBe(out > SMALL.cloth ? SMALL.rim : 0);
          expect(HELD).toBeGreaterThan(under(it, wide));
        }
      }
    // Everything else is on the cloth.
    for (const place of [0, 1, 2, 3]) for (const [it, wide] of [[played(place), WIDE.played], [turned(place), WIDE.trump]] as const) expect(under(it, wide)).toBe(0);
    for (const tall of [false, true]) for (const ours of [false, true]) for (let i = 0; i < 10; i++) expect(under(taken(ours, i, tall), WIDE.theirs)).toBe(0);
  });

  it('shows the corner of every card somebody has, and enough of it for a finger', () => {
    // On a phone, a metre is about 410 pixels. Nothing smaller than 44 is easy to touch.
    for (const { at: [x, z] } of own(10, true)) expect(own(10, true).filter((it) => it.at[1] === z && it.at[0] > x).every((it) => it.at[0] - x > 44 / 410)).toBe(true);
    const wide = own(10, false);
    for (let i = 1; i < 10; i++) expect(wide[i]!.at[0] - wide[i - 1]!.at[0]).toBeGreaterThan(WIDE.own * 0.4);
  });

  it('goes around to the right from whoever looks', () => {
    expect([0, 1, 2, 3].map((i) => seen(i, 2))).toEqual([2, 3, 0, 1]);
    expect([0, 1, 2, 3].map((i) => seen(i, -1))).toEqual([0, 1, 2, 3]);
    expect(theirs(1, 1)[0]!.at[0]).toBeGreaterThan(0.2);
    expect(theirs(2, 1)[0]!.at[1]).toBeLessThan(-0.2);
    expect(theirs(3, 1)[0]!.at[0]).toBeLessThan(-0.2);
  });

  it('knows which card somebody points at, also if it is not straight', () => {
    const it = { at: [0.1, 0.3], tilt: 0.4 } as const;
    for (const [x, z] of corners(it, 0.1)) {
      const to = (k: number): Spot => [0.1 + (x - 0.1) * k, 0.3 + (z - 0.3) * k];
      expect(covers(it, 0.1, to(0.97))).toBe(true);
      expect(covers(it, 0.1, to(1.03))).toBe(false);
    }
    expect(covers({ at: [0, 0], tilt: 0 }, 0.1, [0, -0.09])).toBe(false);
    expect(covers({ at: [0, 0], tilt: 0 }, 0.1, [0, -0.09], 0.03)).toBe(true);
    expect(covers({ at: [0, 0], tilt: 0 }, 0.1, [0, 0.09], 0.03)).toBe(false);
  });
});

it('sorts a hand with the trumps first, and the strong ones to the left', () => {
  // Hearts are trumps: ace, seven and two of them, then a club, a diamond, and the king and jack of spades.
  expect(sorted([12, 14, 13, 26, 10, 19, 40], 1)).toEqual([13, 19, 14, 40, 26, 12, 10]);
});
