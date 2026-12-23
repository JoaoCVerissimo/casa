import type { Vec } from './plan.ts';

/** The floor plan of the house: where one room ends and the next one begins. In metres, see `plan.ts`. */

/** The wall between the library and everything behind it. */
export const WALL = { front: -9, back: -9.62 } as const;

/** The doors in it, by the room they lead to: the middle of each opening. Every room lies straight behind its door. */
export const DOORS = { workshop: -3.2, gym: 3.2 } as const;
export const DOOR = { wide: 0.92, high: 2.06, frame: 0.13, deep: WALL.front - WALL.back } as const;

/** The way through a door: a point in front of it, and one behind it. */
export const doorway = (id: keyof typeof DOORS): [front: Vec, behind: Vec] => [
  [DOORS[id], 1.62, WALL.front + 1.3],
  [DOORS[id], 1.68, WALL.back - 0.1],
];
