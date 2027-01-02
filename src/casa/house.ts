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
  kitchen: { x: 0, y: STOREY },
} as const;
export type DoorId = keyof typeof DOORS;
/** The same doors the way they stand: one floor above the other, and each of them from left to right. */
export const FLOORS = [STOREY, 0].map((y) => (Object.keys(DOORS) as DoorId[]).filter((id) => DOORS[id].y === y).sort((a, b) => DOORS[a].x - DOORS[b].x));
export const DOOR = { wide: 0.92, high: 2.06, frame: 0.13, deep: WALL.front - WALL.back } as const;

/** How somebody gets into a room: from which other one, and through what. `front` is where the opening begins, and `back` where it ends. */
export interface Way {
  from: string;
  x: number;
  y: number;
  wide: number;
  high: number;
  front: number;
  back: number;
}

/** Rooms that are not behind the library, but behind another room. In the games room, a part of the bookcase is a door. */
export const FURTHER = {
  backroom: { from: 'games', x: 1.808, y: 0, wide: 0.97, high: 2.94, front: -20.28, back: -21.06 },
} as const satisfies Record<string, Way>;

/** The way into a room, from the one it lies behind. There is none into the library. */
export function wayTo(id: string): Way | null {
  if (id in FURTHER) return FURTHER[id as keyof typeof FURTHER];
  return id in DOORS ? { from: '', ...DOORS[id as DoorId], wide: DOOR.wide, high: DOOR.high, front: WALL.front, back: WALL.back } : null;
}

/** All the rooms on the way from one to another, with both of them. */
export function walk(a: string, b: string): string[] {
  const out = (id: string): string[] => [id, ...(id ? out(wayTo(id)?.from ?? '') : [])];
  const [first, last] = [out(a), out(b)];
  const meet = first.findIndex((id) => last.includes(id));
  return [...first.slice(0, meet + 1), ...last.slice(0, last.indexOf(first[meet]!)).reverse()];
}

/** The way through a door: a point in front of it, and one behind it. */
export const doorway = (id: string): [front: Vec, behind: Vec] => {
  const { x, y, front, back } = wayTo(id)!;
  return [[x, y + 1.62, front + 1.3], [x, y + 1.68, back - 0.1]];
};
