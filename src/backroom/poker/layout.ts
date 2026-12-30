import { FIELD, place, TABLE } from '../plan.ts';

/**
 * Where everything lies on the table, in metres from its middle: x to the right, z towards whoever looks. They always sit
 * at the near side, no matter which chair they have, and the others follow clockwise, the way the game goes around.
 */

export type Spot = readonly [x: number, z: number];

/** Larger than cards are, or nobody could read them from up here: the ones in the middle, one's own, and those of the others. */
export const CARD = { board: [0.136, 0.1907], own: [0.15, 0.2104], theirs: [0.1, 0.1402], thick: 0.0006 } as const;
export type Size = 'board' | 'own' | 'theirs';
const ROW = -0.035;
/** For the five cards that belong to everybody. */
export const SPOTS: readonly Spot[] = [-2, -1, 0, 1, 2].map((i) => [i * 0.149, ROW]);
/** Where cards come from and go to, and where the chips end up. */
export const DECK: Spot = [-0.48, ROW];
export const POT: Spot = [0.485, ROW];
/** How far apart the two cards of somebody are: one's own, those of the others, and those once everybody can see them. */
export const PAIR = { own: 0.156, theirs: 0.066, shown: 0.084 } as const;

export const CHIP = { r: 0.0245, high: 0.0062 } as const;
/** Chips stand in four piles, two next to each other and two behind them. */
export const PILES: readonly Spot[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [x! * CHIP.r * 1.06, z! * CHIP.r * 0.98]);

export interface Seat {
  cards: Spot;
  /** What they have, and what they have put in front of them. */
  chips: Spot;
  bet: Spot;
  /** Their name. */
  name: Spot;
  /** Where the button goes, for whoever has dealt. */
  button: Spot;
}

const mirrored = (it: Seat): Seat => Object.fromEntries(Object.entries(it).map(([k, [x, z]]: [string, Spot]) => [k, [-x, z]])) as unknown as Seat;
const around = (near: Seat, left: Seat, far: Seat, top: Seat): Seat[] => [near, left, far, top, mirrored(far), mirrored(left)];

/** Around the whole table, if there is room for it. */
const WIDE = around(
  { cards: [0, 0.345], chips: [0.245, 0.35], bet: [0, 0.166], name: [0, 0.585], button: [-0.215, 0.345] },
  { cards: [-0.8, 0.215], chips: [-0.62, 0.285], bet: [-0.6, 0.115], name: [-1.0, 0.44], button: [-0.8, 0.345] },
  { cards: [-0.8, -0.215], chips: [-0.62, -0.31], bet: [-0.62, -0.17], name: [-1.0, -0.44], button: [-0.8, -0.345] },
  { cards: [0, -0.385], chips: [0.165, -0.385], bet: [0, -0.232], name: [0, -0.6], button: [-0.135, -0.385] },
);
/** On a phone held upright, only the middle of the table is in the picture, and everybody moves closer. */
const TALL = around(
  { cards: [0, 0.345], chips: [0.232, 0.375], bet: [0, 0.166], name: [0, 0.525], button: [-0.215, 0.36] },
  { cards: [-0.45, 0.25], chips: [-0.305, 0.235], bet: [-0.4, 0.125], name: [-0.42, 0.42], button: [-0.565, 0.25] },
  { cards: [-0.45, -0.32], chips: [-0.305, -0.33], bet: [-0.39, -0.19], name: [-0.42, -0.48], button: [-0.565, -0.32] },
  { cards: [-0.035, -0.385], chips: [0.12, -0.385], bet: [0, -0.232], name: [0, -0.565], button: [-0.15, -0.385] },
);
export const seats = (tall: boolean): readonly Seat[] => (tall ? TALL : WIDE);
/** What has to be in the picture. */
export const reach = (tall: boolean): { x: number; far: number; near: number } => (tall ? { x: 0.615, far: -0.63, near: 0.59 } : { x: 1.17, far: -0.68, near: 0.665 });

/** Which of the six is `seat`, seen from the one that `me` has. Whoever only watches sees the table from the first chair. */
export const seen = (seat: number, me: number): number => (seat - Math.max(0, me) + 6) % 6;

export { FIELD, place, TABLE };
