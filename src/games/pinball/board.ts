import { towards } from '../exact.ts';
import { Board, type Flipper, type Part, type Point, type Wall } from './physics.ts';

/**
 * What is on the board of the pinball machine: Lisbon, from the river at the bottom to the hills at the top. In metres,
 * from the lower left corner. Whoever draws it looks in here as well, so that the ball never bounces off nothing.
 */

export const SIZE = { wide: 0.5, long: 1.05 } as const;
/** The ball comes up a lane on the right, and the rest is for playing. */
export const LANE = 0.466;
const MID = LANE / 2;
/** The upper end is half a circle. */
export const ARCH = { x: 0.25, y: 0.8, r: 0.25 } as const;
/** Where the ball waits for somebody to pull the plunger. */
export const START: Point = [0.483, 0.072];

const mirror = ([x, y]: Point): Point => [LANE - x, y];
const rail = (from: Point, to: Point, more: Partial<Wall> = {}): Wall => ({ sort: 'wall', from, to, r: 0.003, give: 0.42, ...more });
/** Rubber around something. */
const rubber = (from: Point, to: Point, more: Partial<Wall> = {}): Wall => rail(from, to, { r: 0.004, give: 0.72, ...more });
const both = (it: Wall): Wall[] => [it, { ...it, from: mirror(it.from), to: mirror(it.to) }];

const arch = Array.from({ length: 33 }, (_, i): Point => {
  const [x, y] = towards((Math.PI * i) / 32);
  return [ARCH.x + ARCH.r * x, ARCH.y + ARCH.r * y];
});

/** The rails around everything. */
export const RAILS: readonly Wall[] = [
  rail([0, 0.17], [0, ARCH.y], { r: 0 }),
  rail([SIZE.wide, 0.03], [SIZE.wide, ARCH.y], { r: 0 }),
  ...arch.slice(1).map((to, i) => rail(arch[i]!, to, { r: 0, give: 0.2 })),
  rail([LANE, 0.03], [LANE, 0.775]),
  // Where the ball lies before it is played.
  rail([LANE, 0.055], [SIZE.wide, 0.055], { give: 0.1 }),
];
/** Once it is out of the lane, nothing lets it in again. */
export const GATE: Wall = rail([LANE, 0.775], [SIZE.wide, 0.845], { gate: true, r: 0.002, give: 0.3 });
/** Down there it is lost. */
export const APRON: readonly Wall[] = [rail([0, 0.17], [0.165, 0.005]), rail([LANE, 0.17], [LANE - 0.165, 0.005])];

/** What leads the ball to the flippers, or past them. */
export const GUIDES: readonly Wall[] = [rail([0.042, 0.34], [0.042, 0.247]), rail([0.042, 0.247], [0.136, 0.187])].flatMap(both);
/** Two triangles over the flippers. The long side of each hits back. */
export const SLINGS: readonly (readonly [Point, Point, Point])[] = [
  [[0.09, 0.338], [0.09, 0.268], [0.14, 0.234]],
  [mirror([0.09, 0.338]), mirror([0.09, 0.268]), mirror([0.14, 0.234])],
];
const slings = SLINGS.flatMap(([a, b, c]) => [rubber(a, c, { kick: 1.05, id: 'sling' }), rubber(a, b), rubber(b, c)]);

/** The three hills. */
export const BUMPERS = [
  { id: 'bumper 0', at: [MID - 0.085, 0.7], r: 0.031 },
  { id: 'bumper 1', at: [MID + 0.085, 0.7], r: 0.031 },
  { id: 'bumper 2', at: [MID, 0.602], r: 0.031 },
] as const satisfies readonly { id: string; at: Point; r: number }[];

/** Over the hills there are three lanes, and between them four short walls. */
export const DIVIDERS: readonly Wall[] = [-0.12, -0.04, 0.04, 0.12].map((x) => rail([MID + x, 0.855], [MID + x, 0.905], { r: 0.005, give: 0.6 }));
export const LANES = [-0.08, 0, 0.08].map((x, i) => ({ id: `lane ${i}`, at: [MID + x, 0.878] as Point, r: 0.029 }));

/** Six targets, three on each side. */
export const WORD = 'LISBOA';
export const TARGETS = [...WORD].map((letter, i) => {
  const [side, row] = [i < 3 ? 0 : 1, i % 3];
  const y = side ? 0.445 + row * 0.04 : 0.525 - row * 0.04;
  return { id: `letter ${i}`, letter, x: side ? LANE - 0.022 : 0.022, y, high: 0.03, out: side ? -1 : 1 };
});
const targets = TARGETS.flatMap(({ id, x, y, high }) => [rail([x, y - high / 2], [x, y + high / 2], { id, give: 0.5, r: 0.0025 })]);
/** What they are fixed to. */
export const BANKS: readonly Wall[] = [rail([0.003, 0.41], [0.018, 0.422]), rail([0.018, 0.422], [0.018, 0.548]), rail([0.018, 0.548], [0.003, 0.565])].flatMap(both);

/** The tram rails on the left. In there is a small sign that spins. */
export const TRACK: Wall = rail([0.062, 0.605], [0.062, 0.72], { r: 0.004 });
export const SPINNER = { at: [0.031, 0.662] as Point, wide: 0.05 };
/** The viewpoint on the right, where one stops for a moment. */
export const VIEW = { at: [0.425, 0.625] as Point, r: 0.0165 };
export const NOOK: readonly Wall[] = [rubber([0.463, 0.69], [0.445, 0.665]), rubber([0.445, 0.59], [0.463, 0.572])];
/** A button in the middle of town. */
export const STAR = { at: [MID, 0.455] as Point, r: 0.017 };
/** Rubber on whatever stands alone. */
export const POSTS: readonly { at: Point; r: number }[] = [[0.042, 0.346], mirror([0.042, 0.346]), [0.062, 0.6], [MID - 0.12, 0.85], [MID + 0.12, 0.85]].map((at) => ({ at: at as Point, r: 0.0055 }));

export const PARTS: readonly Part[] = [
  ...RAILS, GATE, ...APRON, ...GUIDES, ...slings, ...DIVIDERS, ...targets, ...BANKS, TRACK, ...NOOK,
  ...BUMPERS.map(({ id, at, r }): Part => ({ sort: 'post', id, at, r, give: 0.5, kick: 1.15 })),
  ...POSTS.map(({ at, r }): Part => ({ sort: 'post', at, r, give: 0.7 })),
  ...LANES.map(({ id, at, r }): Part => ({ sort: 'spot', id, at, r })),
  { sort: 'spot', id: 'spinner', at: SPINNER.at, r: 0.024 },
  { sort: 'spot', id: 'star', at: STAR.at, r: STAR.r },
  { sort: 'hole', id: 'view', at: VIEW.at, r: 0.013, out: [-0.75, -0.18] },
];

const DEG = Math.PI / 180;
export const FLIPPERS: readonly Omit<Flipper, 'angle' | 'speed' | 'held'>[] = [
  { at: [MID - 0.088, 0.17], long: 0.067, thick: [0.0105, 0.0068], rest: -27 * DEG, up: 31 * DEG },
  { at: [MID + 0.088, 0.17], long: 0.067, thick: [0.0105, 0.0068], rest: Math.PI + 27 * DEG, up: Math.PI - 31 * DEG },
];

export function board(): Board {
  const it = new Board(PARTS, FLIPPERS);
  it.free = (b) => b.x < LANE;
  return it;
}
