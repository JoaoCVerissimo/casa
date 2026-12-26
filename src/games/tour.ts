/** How a knight moves, going around by the clock. */
const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;

/** How many tiles there are for it on the wall. */
export const TILED = { across: 14, up: 8 } as const;
/** Half of the way. The other half is the same, turned around. */
const HALF = '02343656565716013056424412114600211656557532120320656643';

/**
 * The way of a knight across all the tiles on the wall. It comes past every single one of them once, and ends where it
 * began. People have been looking for such ways for more than a thousand years. This one looks the same upside down.
 */
export function tour(): [x: number, y: number][] {
  const way: [number, number][] = [[9, 5]];
  for (const turn of [1, -1])
    for (const jump of HALF) {
      const [x, y] = way.at(-1)!;
      const [dx, dy] = JUMPS[Number(jump)]!;
      way.push([x + dx * turn, y + dy * turn]);
    }
  return way;
}
