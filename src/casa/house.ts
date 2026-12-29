import type { Vec } from './plan.ts';

/** The floor plan of the house: where one room ends and the next one begins. In metres, see `plan.ts`. */

/** The wall between the library and everything behind it. */
export const WALL = { front: -9, back: -9.62 } as const;
/** From one floor of the library to the next. */
export const STOREY = 2.85;

/**
 * The doors in it, by the room they lead to: the middle of each opening, and the floor it stands on.
 * Every room lies straight behind its door.
 */
export const DOORS = {
  workshop: { x: -3.2, y: 0 },
  gym: { x: 3.2, y: 0 },
  music: { x: -3.2, y: STOREY },
  finance: { x: 3.2, y: STOREY },
  planetarium: { x: 6.4, y: STOREY },
  reading: { x: -6.4, y: STOREY },
  games: { x: 6.4, y: 0 },
  study: { x: 0, y: 0 },
} as const;
export type DoorId = keyof typeof DOORS;
export const DOOR = { wide: 0.92, high: 2.06, frame: 0.13, deep: WALL.front - WALL.back } as const;

/** The way through a door: a point in front of it, and one behind it. */
export const doorway = (id: DoorId): [front: Vec, behind: Vec] => {
  const { x, y } = DOORS[id];
  return [[x, y + 1.62, WALL.front + 1.3], [x, y + 1.68, WALL.back - 0.1]];
};
