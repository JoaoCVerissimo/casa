import { suit, type Card } from '../../games/patience/rules';
import { SMALL } from '../plan';
import { power, SEATS } from './round';

/**
 * Where everything lies on the small table, in metres from its middle: x to the right, z towards whoever looks. They always
 * sit at the near side, no matter which chair they have, and the others follow to the right, the way the game goes around.
 */

export type Spot = readonly [x: number, z: number];
export interface Lies {
  at: Spot;
  /** Which way it is turned, to the left if it is more than 0. */
  tilt: number;
}

/** How wide a card is: one's own, on a phone and elsewhere, one that has been played, the one that says what is trumps, and all the others. */
export const WIDE = { own: 0.106, tall: 0.132, played: 0.098, trump: 0.082, theirs: 0.062 } as const;
/** And how much higher than that. */
export const HIGH = 1.4024;
/** How high it is where a card lies like that: some of it may be on the wood around the cloth. */
export const underOn = ({ cloth, rim }: { cloth: number; rim: number }) => ({ at: [x, z], tilt }: Lies, wide: number): number => {
  const [c, s, high] = [Math.abs(Math.cos(tilt)), Math.abs(Math.sin(tilt)), wide * HIGH];
  return Math.max(Math.abs(x) + (wide * c + high * s) / 2, Math.abs(z) + (wide * s + high * c) / 2) > cloth ? rim : 0;
};
export const under = underOn(SMALL);
/** What somebody holds is above all of that, or the wood would cover the ends of it. */
export const HELD = SMALL.rim + 0.0008;
/** Where the pack is, before anybody has got a card. */
export const PACK: Spot = [0, 0];

/** Which of the four is `seat`, seen from the one that `me` has: the near one, and then the ones to the right, across and to the left. Whoever only watches sees the table from the first chair. */
export const seen = (seat: number, me: number): number => (seat - Math.max(0, me) + SEATS) % SEATS;

/** One's own cards, in the order most people hold them: trumps first, red and black taking turns after that, and the strong ones to the left. */
export function sorted(hand: readonly Card[], trumps: number): Card[] {
  const suits = AROUND.map((_, i) => AROUND[(AROUND.indexOf(trumps) + i) % AROUND.length]!);
  return [...hand].sort((a, b) => suits.indexOf(suit(a)) - suits.indexOf(suit(b)) || power(b) - power(a));
}
/** Black, red, black, red. */
const AROUND = [0, 1, 3, 2];

/** One's own cards. Next to each other as long as there is room, and on a phone in two rows, so that a finger finds the right one. */
export function own(many: number, tall: boolean): Lies[] {
  if (tall && many > 5) {
    const first = Math.ceil(many / 2);
    return [...row(first, 0.146, 0.292), ...row(many - first, 0.146, 0.43)];
  }
  if (tall) return row(many, 0.146, 0.36);
  const step = Math.min(0.068, 0.61 / Math.max(1, many - 1));
  return Array.from({ length: many }, (_, i) => {
    const k = i - (many - 1) / 2;
    return { at: [k * step, 0.305 + k * k * 0.0011], tilt: -k * 0.018 };
  });
}
const row = (many: number, step: number, z: number): Lies[] => Array.from({ length: many }, (_, i) => ({ at: [(i - (many - 1) / 2) * step, z], tilt: 0 }));

/** Whether a spot is on a card that lies like that. `up` is how much further than usual it reaches away from whoever looks. */
export function covers({ at, tilt }: Lies, wide: number, [x, z]: Spot, up = 0): boolean {
  const [dx, dz, c, s] = [x - at[0], z - at[1], Math.cos(tilt), Math.sin(tilt)];
  const [across, along] = [dx * c - dz * s, dx * s + dz * c];
  return Math.abs(across) <= wide / 2 && along <= (wide * HIGH) / 2 && along >= (-wide * HIGH) / 2 - up;
}

/** The cards of the one to the right, across, or to the left. */
export function theirs(place: number, many: number): Lies[] {
  const turn = place * (Math.PI / 2);
  return Array.from({ length: many }, (_, i) => {
    const k = i - (many - 1) / 2;
    const [along, out] = [k * 0.0245, 0.325 + k * k * 0.0006];
    // The near side, turned around the table.
    return { at: [Math.sin(turn) * out + Math.cos(turn) * along, Math.cos(turn) * out - Math.sin(turn) * along], tilt: turn - k * 0.035 };
  });
}

/** The one that says what is trumps lies in front of whoever has dealt, until they play it. */
export const turned = (place: number): Lies => {
  const turn = place * (Math.PI / 2);
  return { at: [Math.sin(turn) * 0.243, Math.cos(turn) * 0.243], tilt: turn };
};

/** Where everybody puts the card they play. All of them can be read from the near side. */
const TRICK: readonly Lies[] = [
  { at: [0.004, 0.088], tilt: 0.03 },
  { at: [0.108, 0.004], tilt: -0.05 },
  { at: [-0.004, -0.084], tilt: -0.02 },
  { at: [-0.108, -0.004], tilt: 0.06 },
];
export const played = (place: number): Lies => TRICK[place]!;

/** Where the tricks go that a side has taken: one's own to the right, and the others' to the left, across the table. */
export const heap = (ours: boolean, tall: boolean): Spot => (ours ? (tall ? [0.226, 0.13] : [0.2, 0.17]) : tall ? [-0.214, -0.3] : [-0.2, -0.17]);
/** The one with that number lies a little further out, and across the one before, so everybody can count them. */
export function taken(ours: boolean, trick: number, tall: boolean): Lies {
  const [x, z] = heap(ours, tall);
  return { at: [x + trick * 0.0045 * (ours ? 1 : -1), z + trick * 0.0015], tilt: trick % 2 ? 0.34 : -0.1 };
}

/** Where it says who somebody is, by place. */
export const names = (tall: boolean): readonly Spot[] => (tall ? [[-0.16, 0.136], [0.374, -0.212], [0, -0.425], [-0.374, -0.212]] : [[0, 0.424], [0.5, 0], [0, -0.424], [-0.5, 0]]);
/** And what is written next to both heaps, and what is trumps. On a phone, the wood of the table is the only place that is left for it. */
export const notes = (tall: boolean): { ours: Spot; theirs: Spot; trumps: Spot } => (tall ? { ours: [0.232, 0.135], theirs: [-0.4, -0.425], trumps: [0.4, -0.425] } : { ours: [0.2, 0.104], theirs: [-0.2, -0.104], trumps: [0.29, -0.3] });
/** What has to be in the picture. */
export const reach = (tall: boolean): { x: number; far: number; near: number } => (tall ? { x: 0.45, far: -0.47, near: 0.53 } : { x: 0.61, far: -0.462, near: 0.462 });
