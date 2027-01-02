import { PAIR } from '../plan';
import { underOn, type Lies, type Spot } from '../sueca/layout';
import { HAND } from './round';

/**
 * Where everything lies on the table for two, in metres from its middle: x to the right, z towards whoever looks. They
 * always sit at the near side, and the other one sits across from them. The stock is to the left, and whatever somebody has
 * won goes to the right.
 */

/** How wide a card is: one's own, on a phone and elsewhere, one that has been played, the stock, and all the others. With three cards in the hand there is room for large ones. */
export const WIDE = { own: 0.124, tall: 0.156, played: 0.104, stock: 0.082, theirs: 0.062 } as const;
export const under = underOn(PAIR);
/** What somebody holds is above the wood around the cloth. */
export const HELD = PAIR.rim + 0.0008;

/** Which of the two is `seat`, seen from the one that `me` has: 0 for the near side. Whoever only watches sees the table from the first chair. */
export const seen = (seat: number, me: number): number => (seat === Math.max(0, me) ? 0 : 1);

/** One's own cards, next to each other, so that a finger finds the right one. Each has its place, even if the one next to it is gone. */
export const own = (slot: number, tall: boolean): Lies => ({ at: tall ? [(slot - (HAND - 1) / 2) * 0.17, 0.335] : [(slot - (HAND - 1) / 2) * 0.135, 0.285], tilt: 0 });
/** And the ones across the table. */
export const theirs = (slot: number): Lies => {
  const k = slot - (HAND - 1) / 2;
  return { at: [-k * 0.046, -0.28 + k * k * 0.002], tilt: k * 0.06 };
};

/** Where the stock lies, and the whole pack before anybody has got a card. */
export const STOCK: Lies = { at: [-0.17, -0.02], tilt: 0 };
/** The card that says what is trumps lies across, under all of them. Most of it can be seen. */
export const TURNED: Lies = { at: [-0.108, -0.02], tilt: -Math.PI / 2 };

/** Where both put the card they play. They can be read from the near side. */
export const played = (place: number): Lies => (place ? { at: [0.056, -0.055], tilt: -0.02 } : { at: [0.045, 0.1], tilt: 0.02 });

/** Where the tricks go that somebody has won. The one with that number lies a little further out, and across the one before, so that everybody can count them. */
export const taken = (ours: boolean, trick: number): Lies => ({ at: [0.232 + trick * 0.002, (ours ? 0.1 : -0.13) + trick * 0.0008], tilt: trick % 2 ? 0.34 : -0.1 });

/** Where it says who somebody is, by place. */
export const names = (tall: boolean): readonly Spot[] => (tall ? [[-0.21, 0.16], [-0.25, -0.285]] : [[0, 0.4], [0, -0.38]]);
/** And what is written next to both heaps, and next to the stock. */
export const notes = (tall: boolean): { ours: Spot; theirs: Spot; trumps: Spot } => (tall ? { ours: [0.26, 0.018], theirs: [0.26, -0.225], trumps: [-0.17, -0.135] } : { ours: [0.26, 0.022], theirs: [0.26, -0.21], trumps: [-0.16, -0.108] });
/** What has to be in the picture. */
export const reach = (tall: boolean): { x: number; far: number; near: number } => (tall ? { x: 0.4, far: -0.345, near: 0.455 } : { x: 0.46, far: -0.415, near: 0.435 });
