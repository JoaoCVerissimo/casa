/** The plan of the planetarium. See `src/casa/plan.ts` for how plans work. Run `pnpm bake planetarium` after changing it. */
import * as THREE from 'three';
import { DOOR, DOORS, WALL } from '../casa/house.ts';
import { joinery } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, inward, ring, rod, stepped, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';
import signs from './sky/zodiac.json' with { type: 'json' };

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);

const WOOD: Skin = { colour: '#61412e', grain: 'straight', depth: 0.5, gloss: 0.44 };
const DARK: Skin = { colour: '#452d21', grain: 'straight', depth: 0.45, gloss: 0.36 };
const PANEL: Skin = { colour: '#6d4934', grain: 'figured', depth: 0.6, gloss: 0.5 };
/** The field behind the signs of the zodiac: the blue of old book covers. */
export const NIGHT: Skin = { colour: '#2a3f5f', grain: 'leather', depth: 0.2, gloss: 0.1 };
export const GILT: Skin = { colour: '#c09a56', grain: 'mottled', depth: 0.14, gloss: 0.62, metal: true };
export const OAK: Skin = { colour: '#80603f', grain: 'straight', depth: 0.45, gloss: 0.6 };
export const EBONY: Skin = { colour: '#33231a', grain: 'straight', depth: 0.35, gloss: 0.6 };
export const ENAMEL: Skin = { colour: '#1a1816', grain: 'mottled', depth: 0.06, gloss: 0.4 };
const GUN: Skin = { colour: '#6d675f', grain: 'mottled', depth: 0.16, gloss: 0.55, metal: true };
const HIDE: Skin = { colour: '#6e2a22', grain: 'leather', depth: 0.4, gloss: 0.42 };
const WHITE: Skin = { colour: '#d9d4c8', grain: 'mottled', depth: 0.03, gloss: 0.4 };
const BLACK: Skin = { colour: '#24211f', grain: 'mottled', depth: 0.05, gloss: 0.4 };
const SILVER: Skin = { colour: '#c4c6c6', grain: 'mottled', depth: 0.08, gloss: 0.7 };
const FOAM: Skin = { colour: '#b0672f', grain: 'mottled', depth: 0.2, gloss: 0.08 };

/* The shell ----------------------------------------------------------------------------------- */

export const X = DOORS.planetarium.x;
/** The room has fourteen walls. One has the door in it, one has the board, and that leaves one for every sign. */
export const WALLS = 14;
export const STEP = (Math.PI * 2) / WALLS;
/** From the middle to the middle of a wall. */
export const FLAT = 5.4;
export const MIDDLE = { x: X, z: WALL.back - FLAT } as const;
/** Half as wide as a wall is. */
const HALF = FLAT * Math.tan(STEP / 2);
/** The dome: where its middle is, and how large it is. Its edge is the horizon. */
export const DOME = { y: 3.4, r: 5.2 } as const;
export const ROOM = { west: X - FLAT / Math.cos(STEP / 2), east: X + FLAT / Math.cos(STEP / 2), north: MIDDLE.z - FLAT, south: WALL.back, top: DOME.y + DOME.r } as const;
/** How high the panelling goes. */
const RAIL = 0.98;

const { panelled } = joinery(plan, ROOM, { wood: WOOD, dark: DARK, panel: PANEL });
type Lies = Parameters<typeof panelled>[2];
/** Where something is that hangs on a wall. They are counted from the one in the north, clockwise. `s` is how far to the right. */
export const spotOn = (k: number, s: number, y: number, out = 0): Vec => {
  const a = k * STEP;
  const far = FLAT - out;
  return [MIDDLE.x + far * Math.sin(a) + s * Math.cos(a), y, MIDDLE.z - far * Math.cos(a) + s * Math.sin(a)];
};
/** Which way a wall is turned. */
export const turnOf = (k: number): number => -k * STEP;
/** Puts boxes onto a wall, measured from the middle of its foot: along it to the right, up, and out into the room. */
const on = (k: number): Lies => (p, q, facing, some) => {
  const sides = facing.replace('F', 'Z').replace('A', 'x').replace('B', 'X');
  const [x, , z] = spotOn(k, 0, 0);
  part(x, z, turnOf(k), p.map((v, i) => (v + q[i]!) / 2) as Vec, p.map((v, i) => Math.abs(q[i]! - v)) as Vec, { fine: 5, ...some, sides });
};
export const SOUTH = WALLS / 2;
const every = Array.from({ length: WALLS }, (_, k) => (k > SOUTH ? k - WALLS : k));

box([ROOM.west - 0.1, -0.1, ROOM.north - 0.1], [ROOM.east + 0.1, 0, ROOM.south + 0.1], { sides: 'Y', fine: 7, skin: OAK, tag: 'floor' });

/** The height of the beam that the columns carry. */
const BEAM = 2.94;
/** What is on the blue: the inside of its frame. */
export const FIELD = { half: 0.86, low: 1.24, high: 2.72 } as const;
for (const k of every) {
  const put = on(k);
  put([-HALF - 0.02, 0, -0.03], [HALF + 0.02, BEAM, 0], 'F', { fine: 5, skin: WOOD, along: 1 });
  // The beam above it, in three steps, and what the dome stands on.
  put([-HALF - 0.02, BEAM, -0.03], [HALF + 0.02, BEAM + 0.16, 0.2], 'Fy', { fine: 5, skin: WOOD, along: 0 });
  put([-HALF - 0.02, BEAM + 0.16, -0.03], [HALF + 0.02, BEAM + 0.2, 0.235], 'Fy', { fine: 5, skin: GILT, along: 0 });
  put([-HALF - 0.02, BEAM + 0.2, -0.03], [HALF + 0.02, BEAM + 0.34, 0.22], 'F', { fine: 5, skin: DARK, along: 0 });
  // Nobody sees this one. It keeps the light where it is.
  put([-HALF - 0.1, BEAM + 0.34, -0.03], [HALF + 0.1, DOME.y - 0.02, 0.3], '', { ghost: true, skin: DARK });
  if (k === SOUTH) continue;
  panelled(-HALF + 0.1, HALF - 0.1, put, RAIL);
  const { half, low, high } = FIELD;
  if (k === 0) continue;
  put([-half, low, 0], [half, high, 0.012], 'F', { fine: 7, skin: NIGHT, tag: `field ${k}` });
  const frame = (from: number, wide: number, out: number, skin: Skin) => {
    const [h, a, b] = [half + from, low - from, high + from];
    put([-h - wide, b, 0], [h + wide, b + wide, out], 'FABYy', { fine: 6, skin, along: 0 });
    put([-h - wide, a - wide, 0], [h + wide, a, out], 'FABYy', { fine: 6, skin, along: 0 });
    for (const s of [-1, 1]) put([s * h, a, 0], [s * (h + wide), b, out], 'FAB', { fine: 6, skin, along: 1 });
  };
  frame(0, 0.012, 0.03, GILT);
  frame(0.012, 0.075, 0.05, DARK);
}

/** The round ledge between the walls and the dome. The corners are further out than the walls, and it has to get there too. */
piece(inward(stepped([[FLAT / Math.cos(STEP / 2) - 0.2, BEAM + 0.32], [5.1, BEAM + 0.32], [5.1, BEAM + 0.36], [5.02, BEAM + 0.4], [4.98, BEAM + 0.44], [4.98, DOME.y], [5.2, DOME.y]].map(([r, y]) => [r!, y!]), 84)), [MIDDLE.x, 0, MIDDLE.z], { skin: WOOD, along: 0 });
piece(ring(4.985, 0.011, 112, 6).rotateX(Math.PI / 2), [MIDDLE.x, BEAM + 0.425, MIDDLE.z], { skin: GILT, along: 0 });

/** Where the columns stand: in every corner. */
const CORNERS = every.map((k) => k + 0.5);
const column = turned([[0.13, 0.17], [0.135, 0.19], [0.128, 0.215], [0.108, 0.225], [0.106, 0.24], [0.114, 0.262], [0.104, 0.285], [0.097, 0.3], [0.099, 1.1], [0.092, 2.0], [0.082, 2.68], [0.09, 2.69], [0.09, 2.705], [0.08, 2.715]], 16);
const capital = turned([[0.08, 2.715], [0.082, 2.74], [0.1, 2.79], [0.112, 2.83], [0.104, 2.84], [0.12, 2.86], [0.122, 2.885], [0.001, 2.885]], 16);
/** A bit further in than the corner itself. */
const IN = FLAT / Math.cos(STEP / 2) - 0.15;
const corner = (k: number, y: number, out = 0): Vec => [MIDDLE.x + (IN - out) * Math.sin(k * STEP), y, MIDDLE.z - (IN - out) * Math.cos(k * STEP)];
for (const k of CORNERS) {
  piece(column.clone(), corner(k, 0), { skin: PANEL });
  piece(capital.clone(), corner(k, 0), { skin: GILT });
  const [x, , z] = corner(k, 0);
  part(x, z, turnOf(k), [0, 0.085, 0], [0.32, 0.17, 0.32], { sides: 'xXYZ', skin: DARK });
  part(x, z, turnOf(k), [0, 2.915, 0], [0.29, 0.06, 0.29], { sides: 'xXyZ', skin: DARK });
  part(x, z, turnOf(k), [0, 1.5, 0], [0.15, 2.4, 0.15], { sides: '', ghost: true, skin: PANEL });
}

/** Lamps on the columns, all but the two next to the door. */
export const GLOBES = CORNERS.filter((k) => Math.abs(k) < SOUTH - 1).map((k) => ({ at: corner(k, 2.12, 0.235), r: 0.056 }));
for (const k of CORNERS.filter((k) => Math.abs(k) < SOUTH - 1)) {
  const arm = bent([[0, 1.93, 0.09], [0, 1.9, 0.15], [0, 1.93, 0.22], [0, 2.0, 0.235]], 0.008, 12, 7);
  piece(arm, corner(k, 0), { skin: 'brass', turn: turnOf(k) });
  piece(turned([[0.034, 0], [0.034, 0.008], [0.012, 0.018], [0, 0.02]], 14).rotateX(Math.PI / 2).translate(0, 1.93, 0.09), corner(k, 0), { skin: 'brass', turn: turnOf(k) });
  piece(turned([[0.008, 2.0], [0.02, 2.012], [0.04, 2.04], [0.045, 2.062], [0.038, 2.064]], 14), corner(k, 0, 0.235), { skin: 'brass' });
}

/** The way back, shut. */
{
  const put = on(SOUTH);
  const a = DOOR.wide / 2 + DOOR.frame;
  panelled(-HALF + 0.1, -a, put, RAIL);
  panelled(a, HALF - 0.1, put, RAIL);
  put([-a, 0, 0], [a, DOOR.high + DOOR.frame, 0.06], 'FABY', { skin: DARK });
  put([-a + DOOR.frame, 0, 0.06], [a - DOOR.frame, DOOR.high, 0.064], 'F', { skin: WOOD });
}

/** The zodiac, in brass. It begins to the left of the door and goes on the way the sun does: to the left. */
export const SIGNS = signs.map((sign, i) => ({ ...sign, wall: i < 6 ? 6 - i : 5 - i }));
/** Studs for the stars. The brighter one of them is, the larger it is. */
export const STUDS: { at: Vec; turn: number; r: number; spot: number }[] = [];
/** The plates with the names on them. */
export const PLATES: { at: Vec; turn: number; spot: number }[] = [];
{
  const { low, high } = FIELD;
  const [wide, tall] = [1.0, 0.98];
  for (const { wall, points, lines } of SIGNS) {
    const turn = turnOf(wall);
    const face: Vec = [Math.sin(turn), 0, Math.cos(turn)];
    const at = ([x, y]: number[]): [number, number] => [x! * wide, (low + high) / 2 + 0.06 + y! * tall];
    points.forEach((p) => {
      const [s, y] = at(p);
      const there = spotOn(wall, s, y, 0.013);
      STUDS.push({ at: there, turn, r: Math.max(0.0095, 0.031 - p[2]! * 0.0046), spot: plan.spot(spotOn(wall, s, y, 0.03), face) });
    });
    for (const line of lines)
      for (let i = 0; i + 1 < line.length; i++) {
        const [[a, b], [c, d]] = [at(points[line[i]!]!), at(points[line[i + 1]!]!)];
        const long = Math.hypot(c - a, d - b);
        const strip = new THREE.PlaneGeometry(long, 0.0085, Math.max(1, Math.round(long / 0.12)), 1).rotateZ(Math.atan2(d - b, c - a));
        piece(strip, spotOn(wall, (a + c) / 2, (b + d) / 2, 0.0145), { skin: GILT, turn, along: 0 });
      }
    PLATES.push({ at: spotOn(wall, 0, low + 0.085, 0.0145), turn, spot: plan.spot(spotOn(wall, 0, low + 0.085, 0.03), face) });
  }
}

/* The floor ----------------------------------------------------------------------------------- */

/** The star in the floor, around the machine: where its points begin and end, and the rings around it. */
export const STAR = { points: 16, inner: 0.92, outer: 1.66, ring: [1.7, 1.78] } as const;

/**
 * A hole in the dome, as large as a coin. At noon the sun comes in through it, and falls onto a line of brass. How far
 * along the line depends on the time of the year. That is how people found out when the year was over.
 */
export const HOLE = { x: MIDDLE.x - 2.06, y: 4.3, z: MIDDLE.z + 4.62, r: 0.055 } as const;
const LAT = 38.7223;
/** Where it falls at noon when the sun is that many degrees north of the equator. */
export const noon = (dec: number): number => HOLE.z - HOLE.y / Math.tan(((90 - LAT + dec) * Math.PI) / 180);
/** The line, with the signs the sun is in once it gets there. The first half of the year is on the way north, the second one on the way back. */
export const MERIDIAN = {
  x: HOLE.x,
  from: noon(23.44),
  to: noon(-23.44),
  marks: ([[23.44, 'Cancer', ''], [20.15, 'Gemini', 'Leo'], [11.47, 'Taurus', 'Virgo'], [0, 'Aries', 'Libra'], [-11.47, 'Pisces', 'Scorpio'], [-20.15, 'Aquarius', 'Sagittarius'], [-23.44, 'Capricorn', '']] as const).map(([dec, up, down]) => ({ z: noon(dec), up, down })),
} as const;
export const OPENINGS: Opening[] = [{ kind: 'round', at: [HOLE.x, HOLE.y, HOLE.z], r: HOLE.r }];

/* The machine in the middle ------------------------------------------------------------------- */

/** It turns around the axis of the sky. Where it hangs, and how large its two globes are. */
export const MACHINE = { x: MIDDLE.x, y: 1.1, z: MIDDLE.z, r: 0.205, apart: 0.45, tilt: (LAT * Math.PI) / 180 } as const;
{
  const { x, y, z } = MACHINE;
  piece(stepped([[0.86, 0], [0.86, 0.075], [0.84, 0.09], [0.72, 0.09], [0.72, 0.165], [0.7, 0.18], [0.001, 0.18]], 56), [x, 0, z], { skin: PANEL, along: 0 });
  piece(ring(0.862, 0.008, 72, 6).rotateX(Math.PI / 2), [x, 0.04, z], { skin: 'brass' });
  for (const r of [0.86, 0.72]) for (const t of [0, Math.PI / 4]) part(x, z, t, [0, r === 0.86 ? 0.045 : 0.13, 0], [r * 1.84 * Math.SQRT1_2 * 1.08, r === 0.86 ? 0.09 : 0.1, r * 1.84 * Math.SQRT1_2 * 1.08], { sides: '', ghost: true, skin: PANEL });
  // Two frames of iron, with a bearing on top of each.
  for (const s of [-1, 1]) {
    const top: Vec = [s * 0.33, y, 0];
    const feet: Vec[] = [[s * 0.56, 0.2, 0.34], [s * 0.56, 0.2, -0.34], [s * 0.3, 0.2, 0.3], [s * 0.3, 0.2, -0.3]];
    for (const [i, foot] of feet.entries()) {
      piece(rod(foot, [top[0] + (i < 2 ? s * 0.02 : -s * 0.02), y - 0.04, foot[2] * 0.08], 0.0135, 8, 0.011, 5), [x, 0, z], { skin: GUN });
      piece(turned([[0.034, 0.18], [0.034, 0.192], [0.018, 0.2], [0.001, 0.202]], 12), [x + foot[0], 0, z + foot[2]], { skin: GUN });
    }
    for (const t of [0.34, 0.68]) {
      const [near, far] = [feet[0]!, feet[1]!].map((f): Vec => [f[0] + (top[0] - f[0]) * t, f[1] + (y - f[1]) * t, f[2] * (1 - t * 0.92)]) as [Vec, Vec];
      piece(rod(near, far, 0.0075, 6), [x, 0, z], { skin: GUN });
    }
    piece(turned([[0.062, -0.03], [0.066, -0.024], [0.066, 0.024], [0.062, 0.03], [0.03, 0.03], [0.026, 0.044], [0.001, 0.046]], 20).rotateZ((-s * Math.PI) / 2), [x + top[0], y, z], { skin: 'brass' });
    box([x + s * 0.3, 0.18, z - 0.26], [x + s * 0.48, 0.74, z + 0.26], { sides: '', ghost: true, skin: GUN, white: 0.1 });
  }
  // A rail around it, so that nobody walks into it with their head in the clouds.
  const [far, high, many] = [1.02, 0.52, 12];
  piece(ring(far, 0.0135, 96, 9).rotateX(Math.PI / 2), [x, high, z], { skin: 'brass' });
  for (let i = 0; i < many; i++) {
    const a = ((i + 0.5) / many) * Math.PI * 2;
    piece(turned([[0.032, 0], [0.032, 0.012], [0.013, 0.022], [0.009, 0.05], [0.009, 0.24], [0.014, 0.25], [0.014, 0.262], [0.009, 0.272], [0.009, high - 0.012]], 9), [x + Math.sin(a) * far, 0, z + Math.cos(a) * far], { skin: 'brass' });
  }
}

/* The board, and the rockets below it ---------------------------------------------------------- */

/** Three lines of letters: who flies, with what, and how long that will take. */
export const BOARD = { x: X, z: ROOM.north + 0.05, top: 2.72, rows: 3, across: 14, pitch: 0.216, step: 0.148, wide: 0.139, high: 0.196 } as const;
export const FACE = { half: (BOARD.across * BOARD.step) / 2 + 0.05, low: BOARD.top - BOARD.rows * BOARD.pitch - 0.035, high: BOARD.top + 0.035 } as const;
/** Light on the board, at every line and in seven places across. */
export const GLIMPSES = Array.from({ length: BOARD.rows }, (_, row) => Array.from({ length: 7 }, (_, k) => plan.spot([X + ((k + 0.5) / 3.5 - 1) * FACE.half, BOARD.top - (row + 0.5) * BOARD.pitch, BOARD.z + 0.05], [0, 0, 1])));
{
  const north = ROOM.north;
  const { half, low, high } = FACE;
  box([X - half, low, north], [X + half, high, BOARD.z], { sides: 'Z', fine: 8, skin: ENAMEL, tag: 'board' });
  const frame = (from: number, wide: number, out: number, skin: Skin) => {
    const [h, a, b] = [half + from, low - from, high + from];
    box([X - h - wide, b, north], [X + h + wide, b + wide, north + out], { sides: 'xXyYZ', fine: 6, skin });
    box([X - h - wide, a - wide, north], [X + h + wide, a, north + out], { sides: 'xXyYZ', fine: 6, skin });
    for (const s of [-1, 1]) box([X + s * h, a, north], [X + s * (h + wide), b, north + out], { sides: 'xXZ', fine: 6, skin, along: 1 });
  };
  frame(0, 0.014, 0.1, GILT);
  frame(0.014, 0.05, 0.125, WOOD);
}

/** What the rockets stand on, and how large they are: a metre of rocket is a centimetre here. */
export const STAND = { x: X, half: 1.02, top: 0.7, z: ROOM.north + 0.36, deep: 0.62 } as const;
/** The rockets, from the smallest one to the largest: where each of them stands, how high it is and how thick, in metres. */
export const ROCKETS = [
  { id: 'electron', x: -0.88, high: 0.18, r: 0.03 },
  { id: 'falcon-9', x: -0.62, high: 0.7, r: 0.06 },
  { id: 'falcon-heavy', x: -0.27, high: 0.7, r: 0.14 },
  { id: 'sls', x: 0.1, high: 0.98, r: 0.12 },
  { id: 'saturn-v', x: 0.44, high: 1.106, r: 0.1 },
  { id: 'starship', x: 0.79, high: 1.244, r: 0.09 },
] as const;
export type RocketId = (typeof ROCKETS)[number]['id'];
{
  const { half, top, z, deep } = STAND;
  const [back, front] = [z - deep / 2, z + deep / 2];
  box([X - half, 0, back], [X + half, 0.1, front - 0.03], { sides: 'xXZ', fine: 6, skin: DARK });
  box([X - half - 0.02, 0.1, back], [X + half + 0.02, top - 0.04, front], { sides: 'xXyZ', fine: 7, skin: WOOD });
  box([X - half - 0.05, top - 0.04, back], [X + half + 0.05, top, front + 0.03], { sides: 'xXyYZ', fine: 14, skin: EBONY, tag: 'stand' });
  const many = 4;
  const wide = (half * 2) / many;
  for (let i = 0; i < many; i++) {
    const a = X - half + i * wide;
    box([a + 0.05, 0.17, front], [a + wide - 0.05, top - 0.11, front + 0.014], { sides: 'xXyYZ', fine: 8, skin: DARK, along: 1 });
    box([a + 0.09, 0.21, front + 0.014], [a + wide - 0.09, top - 0.15, front + 0.024], { sides: 'xXyYZ', fine: 8, skin: PANEL, along: 1 });
  }
}
/** What each of them is made of. Every part begins where the one below it ends, and all of it is in metres of the real thing. */
type Stage = [skin: Skin, profile: [out: number, up: number][], at?: [x: number, z: number]];
const around = (many: number, r: number, turn = 0): [number, number][] => Array.from({ length: many }, (_, i) => [Math.sin((i / many) * Math.PI * 2 + turn) * r, Math.cos((i / many) * Math.PI * 2 + turn) * r]);
const bell = (r: number, high: number, at: [number, number] = [0, 0]): Stage => [GUN, [[r, 0], [r * 0.86, high * 0.4], [r * 0.45, high]], at];
const falcon = (at: [number, number], nose: boolean): Stage[] => [
  ...around(8, 1.1).map(([x, z]) => bell(0.5, 1.4, [at[0] + x, at[1] + z])),
  [BLACK, [[1.75, 1.2], [1.85, 1.6], [1.85, 4.6]], at],
  [WHITE, nose ? [[1.85, 4.6], [1.85, 43], [1.5, 46], [0.8, 48.6], [0, 49.6]] : [[1.85, 4.6], [1.85, 41]], at],
  ...(nose ? [] : ([[BLACK, [[1.85, 41], [1.85, 47.6]], at], [WHITE, [[1.85, 47.6], [1.85, 56.4], [2.6, 57.6], [2.6, 63.4], [2.1, 66.4], [1.2, 69], [0, 70]], at]] as Stage[])),
];
const MADE: Record<RocketId, Stage[]> = {
  electron: [...around(8, 0.4).map(([x, z]) => bell(0.14, 0.5, [x, z])), [BLACK, [[0.6, 0.4], [0.6, 12.1]]], [WHITE, [[0.6, 12.1], [0.6, 14.4], [0.62, 16.2], [0.4, 17.4], [0, 18]]]],
  'falcon-9': falcon([0, 0], false),
  'falcon-heavy': [...falcon([0, 0], false), ...falcon([-3.9, 0], true), ...falcon([3.9, 0], true)],
  sls: [
    ...around(4, 2.4, Math.PI / 4).map(([x, z]) => bell(1.2, 3, [x, z])),
    [FOAM, [[4.2, 3], [4.2, 60], [3.6, 63.4]]],
    [WHITE, [[3.6, 63.4], [2.55, 71], [2.55, 79], [2.7, 80], [2.7, 83.6], [1.4, 87.4], [0.5, 89], [0.45, 96], [0, 98]]],
    ...([-1, 1].flatMap((s) => [bell(1.7, 3, [s * 6.1, 0]), [WHITE, [[1.86, 2], [1.86, 48.4], [1.2, 51.6], [0, 54]], [s * 6.1, 0]]]) as Stage[]),
  ],
  'saturn-v': [
    ...around(4, 3.6, Math.PI / 4).map(([x, z]) => bell(1.8, 4, [x, z])),
    [WHITE, [[5.05, 3], [5.05, 12]]], [BLACK, [[5.05, 12], [5.05, 17]]], [WHITE, [[5.05, 17], [5.05, 38]]], [BLACK, [[5.05, 38], [5.05, 42]]],
    [WHITE, [[5.05, 42], [5.05, 66], [3.3, 72], [3.3, 85.6], [1.98, 94], [1.98, 98.6], [0.7, 101.6], [0.35, 102], [0.35, 109.4], [0, 110.6]]],
  ],
  starship: [
    ...around(10, 3.4).map(([x, z]) => bell(0.62, 1.6, [x, z])),
    [SILVER, [[4.5, 1.2], [4.5, 69.6]]], [GUN, [[4.5, 69.6], [4.5, 72.4]]],
    [SILVER, [[4.5, 72.4], [4.5, 106], [4.1, 112], [3.1, 118], [1.7, 122.4], [0, 124.4]]],
  ],
};
/** Where the letters on their labels are: one for each of them, on the edge they stand on. */
export const LABELS = ROCKETS.map(({ id, x }) => ({ id, at: [X + x, STAND.top - 0.02, STAND.z + STAND.deep / 2 + 0.0315] as Vec, spot: plan.spot([X + x, STAND.top - 0.02, STAND.z + STAND.deep / 2 + 0.05], [0, 0, 1]) }));
for (const { id, x, high, r } of ROCKETS) {
  const foot = 0.012;
  piece(stepped([[r + 0.03, 0], [r + 0.03, foot - 0.003], [r + 0.026, foot], [0.001, foot]], 28), [X + x, STAND.top, STAND.z], { skin: 'brass' });
  for (const [skin, profile, [dx, dz] = [0, 0]] of MADE[id]) {
    const thick = Math.max(...profile.map(([out]) => out));
    piece(turned(profile.map(([out, up]) => [out / 100, up / 100]), thick > 1.5 ? 18 : 8), [X + x + dx / 100, STAND.top + foot, STAND.z + dz / 100], { skin });
  }
  box([X + x - r * 0.6, STAND.top, STAND.z - r * 0.6], [X + x + r * 0.6, STAND.top + high, STAND.z + r * 0.6], { sides: '', ghost: true, skin: WHITE });
}
// Wings, fins and legs: flat things that no lathe can make.
{
  const fin = (id: RocketId, outline: [number, number][], thick: number, turns: number[], skin: Skin, off: [number, number] = [0, 0]) => {
    const it = ROCKETS.find((r) => r.id === id)!;
    const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a / 100, b / 100)));
    for (const turn of turns) piece(new THREE.ExtrudeGeometry(shape, { depth: thick / 100, bevelEnabled: false }).translate(0, 0, -thick / 200).rotateY(turn).translate(off[0] / 100, 0, off[1] / 100), [X + it.x, STAND.top + 0.012, STAND.z], { skin });
  };
  const four = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2 + Math.PI / 4);
  fin('saturn-v', [[4.9, 2], [8.2, 2], [8.2, 4], [4.9, 11]], 0.5, four, WHITE);
  fin('starship', [[4.4, 73], [8.4, 74], [8.4, 79], [4.4, 88]], 0.9, [0, Math.PI], SILVER);
  fin('starship', [[3.9, 107], [6.4, 107.6], [6.0, 111], [3, 118]], 0.8, [0, Math.PI], SILVER);
  fin('starship', [[4.4, 64.6], [7.6, 65], [7.6, 66], [4.4, 66]], 2.6, [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3], GUN);
  for (const [id, off] of [['falcon-9', 0], ['falcon-heavy', -3.9], ['falcon-heavy', 0], ['falcon-heavy', 3.9]] as const) {
    fin(id, [[1.7, 39], [3.0, 39.2], [3.0, 40.4], [1.7, 40.4]], 1.3, four, GUN, [off, 0]);
    fin(id, [[1.8, 1.6], [2.5, 1.8], [2.2, 11], [1.8, 12]], 1.1, four, BLACK, [off, 0]);
  }
}

/* The table with the planets ------------------------------------------------------------------- */

export const TABLE = { x: X + 2.72, z: MIDDLE.z - 0.42, top: 0.8, r: 0.9 } as const;
{
  const { x, z, top, r } = TABLE;
  box([x - r, top - 0.05, z - r], [x + r, top, z + r], { sides: 'Yy', fine: 16, skin: NIGHT, tag: 'table' });
  piece(turned([[r - 0.02, top - 0.07], [r + 0.05, top - 0.062], [r + 0.065, top - 0.045], [r + 0.065, top + 0.004], [r + 0.052, top + 0.02], [r + 0.02, top + 0.022], [r + 0.006, top + 0.012], [r + 0.001, top - 0.002]], 72), [x, 0, z], { skin: PANEL, along: 0 });
  piece(inward(turned([[0.02, top - 0.052], [r, top - 0.06]], 40)), [x, 0, z], { skin: DARK, along: 0 });
  piece(ring(r + 0.012, 0.0075, 96, 7).rotateX(Math.PI / 2), [x, top + 0.02, z], { skin: 'brass' });
  piece(turned([[0.1, 0.16], [0.11, 0.19], [0.085, 0.23], [0.06, 0.28], [0.075, 0.38], [0.1, 0.46], [0.085, 0.54], [0.06, 0.58], [0.07, 0.6], [0.09, 0.64], [0.2, 0.7], [0.22, top - 0.052]], 24), [x, 0, z], { skin: PANEL });
  for (let i = 0; i < 4; i++) {
    const turn = (i * Math.PI) / 2 + Math.PI / 4;
    piece(bent([[0, 0.24, 0.06], [0, 0.2, 0.2], [0, 0.1, 0.36], [0, 0.04, 0.5]], 0.026, 12, 9), [x, 0, z], { skin: PANEL, turn });
    piece(ball(0.036, 12, 9), [x + Math.sin(turn) * 0.5, 0.036, z + Math.cos(turn) * 0.5], { skin: 'brass' });
  }
  box([x - 0.08, 0, z - 0.08], [x + 0.08, top - 0.05, z + 0.08], { sides: '', ghost: true, skin: PANEL });
}

/* The globe -------------------------------------------------------------------------------------- */

export const GLOBE = { x: X - 3.12, y: 1.16, z: MIDDLE.z - 0.5, r: 0.4, lean: (23.44 * Math.PI) / 180 } as const;
{
  const { x, y, z, r, lean } = GLOBE;
  const arm = r + 0.075;
  piece(turned([[0.06, 0.2], [0.075, 0.22], [0.05, 0.26], [0.034, 0.32], [0.046, 0.4], [0.06, 0.46], [0.044, 0.52], [0.028, 0.56], [0.034, y - arm - 0.05], [0.05, y - arm - 0.03], [0.03, y - arm - 0.004]], 20), [x, 0, z], { skin: PANEL });
  for (let i = 0; i < 3; i++) {
    const turn = (i * Math.PI * 2) / 3 + Math.PI;
    piece(bent([[0, 0.27, 0.03], [0, 0.24, 0.13], [0, 0.13, 0.26], [0, 0.035, 0.4]], 0.021, 12, 8), [x, 0, z], { skin: PANEL, turn });
    piece(ball(0.03, 12, 9), [x + Math.sin(turn) * 0.4, 0.03, z + Math.cos(turn) * 0.4], { skin: 'brass' });
  }
  // Half a ring, from one pole to the other.
  const half = Array.from({ length: 13 }, (_, i): Vec => {
    const a = -Math.PI / 2 - lean + (i / 12) * Math.PI * -1;
    return [Math.cos(a + Math.PI) * arm * -1, Math.sin(a + Math.PI) * arm * -1, 0];
  });
  piece(bent(half, 0.0105, 40, 8), [x, y, z], { skin: 'brass' });
  box([x - 0.27, y - 0.27, z - 0.27], [x + 0.27, y + 0.27, z + 0.27], { sides: '', ghost: true, skin: NIGHT });
}

/* The newspaper --------------------------------------------------------------------------------- */

/** A stand like the ones in old reading rooms, with today's paper on it. */
export const PAPER = { wall: -2, out: 0.95, y: 1.2, wide: 0.62, high: 0.84, nod: 0.62 } as const;
const paper = spotOn(PAPER.wall, 0.1, 0, PAPER.out);
/** It is turned a little towards the door. */
export const READING = { x: paper[0], z: paper[2], turn: turnOf(PAPER.wall) - 0.26 } as const;
{
  const { x, z, turn } = READING;
  const { y, wide, high, nod } = PAPER;
  const [c, s] = [Math.cos(nod), Math.sin(nod)];
  /** A point on the slope: along it, up it, and off it. */
  const slope = (a: number, b: number, off: number): Vec => [a, y + b * c + off * s, -b * s + off * c];
  const plank = (a0: number, a1: number, b0: number, b1: number, o0: number, o1: number, skin: Skin | 'brass') => {
    const g = new THREE.BoxGeometry(a1 - a0, b1 - b0, o1 - o0, 5, 5, 1).rotateX(-nod);
    piece(g, [x, 0, z].map((v, i) => v + turnedBy(slope((a0 + a1) / 2, (b0 + b1) / 2, (o0 + o1) / 2), turn)[i]!) as Vec, { skin, turn, along: 0 });
  };
  plank(-wide / 2 - 0.06, wide / 2 + 0.06, -high / 2 - 0.05, high / 2 + 0.05, -0.03, 0, PANEL);
  plank(-wide / 2 - 0.08, wide / 2 + 0.08, -high / 2 - 0.09, -high / 2 - 0.05, -0.036, 0.035, DARK);
  for (const k of [-1, 1]) {
    part(x, z, turn, [k * 0.31, 0.45, 0], [0.05, 0.84, 0.07], { sides: 'xXzZ', fine: 7, skin: DARK, along: 1 });
    part(x, z, turn, [k * 0.31, 0.035, 0], [0.06, 0.07, 0.56], { sides: 'xXYzZ', fine: 7, skin: DARK });
  }
  part(x, z, turn, [0, 0.3, 0], [0.57, 0.06, 0.035], { sides: 'yYzZ', fine: 7, skin: DARK });
  part(x, z, turn, [0, 0.8, 0], [0.57, 0.1, 0.035], { sides: 'yYzZ', fine: 7, skin: DARK });
  // Light does not go through it. Boxes cannot lean, so these are stairs, right behind it.
  for (let i = 0; i < 7; i++) {
    const [b0, b1] = [i, i + 1].map((k) => (k / 7 - 0.5) * high) as [number, number];
    part(x, z, turn, [0, y + ((b0 + b1) / 2) * c, -b1 * s - 0.05], [wide + 0.1, (b1 - b0) * c, 0.06], { sides: '', ghost: true, skin: PANEL });
  }
}
/** Turns a point around the upright axis. */
function turnedBy([x, y, z]: Vec, turn: number): Vec {
  return [x * Math.cos(turn) + z * Math.sin(turn), y, z * Math.cos(turn) - x * Math.sin(turn)];
}
/** Something on the slope, in the room: along it, up it, and off it. */
export function onPaper(a: number, b: number, off = 0): Vec {
  const [c, s] = [Math.cos(PAPER.nod), Math.sin(PAPER.nod)];
  const [x, y, z] = turnedBy([a, PAPER.y + b * c + off * s, -b * s + off * c], READING.turn);
  return [READING.x + x, y, READING.z + z];
}
/** Light on the paper, from its lower left corner to its upper right one: so many steps across, and so many up. */
export const LINES = { across: 6, up: 9 } as const;
export const LINE = Array.from({ length: (LINES.across + 1) * (LINES.up + 1) }, (_, i) => {
  const [a, b] = [(i % (LINES.across + 1)) / LINES.across - 0.5, Math.floor(i / (LINES.across + 1)) / LINES.up - 0.5];
  return plan.spot(onPaper(a * PAPER.wide * 0.97, b * PAPER.high * 0.97, 0.02), turnedBy([0, Math.sin(PAPER.nod), Math.cos(PAPER.nod)], READING.turn));
});
/** The lamp over it, and the green glass around its bulb. */
export const LAMP = { at: onPaper(0, PAPER.high / 2 + 0.13, 0.36), turn: READING.turn } as const;
{
  const foot = onPaper(0, PAPER.high / 2 + 0.05, -0.01);
  const [a, b] = [onPaper(0, PAPER.high / 2 + 0.19, 0.12), onPaper(0, PAPER.high / 2 + 0.2, 0.3)];
  piece(bent([foot, a, b, [LAMP.at[0], LAMP.at[1] + 0.05, LAMP.at[2]]], 0.007, 16, 7), [0, 0, 0], { skin: 'brass' });
}

/* A telescope, and somewhere to sit -------------------------------------------------------------- */

{
  const [x, , z] = spotOn(2, 0, 0, 1.0);
  const turn = turnOf(2) + 0.5;
  const nod = 0.72;
  const at = (far: number, off = 0): Vec => [off, 1.32 + Math.sin(nod) * far, Math.cos(nod) * -far];
  const tube = (from: number, to: number, r: number, skin: Skin | 'brass', end = r) => piece(rod(at(from), at(to), r, 18, end, 3), [x, 0, z], { skin, turn });
  tube(-0.52, 0.62, 0.048, 'brass');
  tube(0.6, 0.78, 0.058, 'brass');
  tube(-0.02, 0.1, 0.053, DARK);
  tube(-0.62, -0.5, 0.03, 'brass');
  tube(-0.68, -0.62, 0.019, BLACK, 0.024);
  piece(rod(at(-0.36, 0.062), at(0.02, 0.062), 0.011, 10), [x, 0, z], { skin: 'brass', turn });
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.5;
    piece(rod([0, 1.22, 0], [Math.sin(a) * 0.46, 0, Math.cos(a) * 0.46], 0.017, 9, 0.021, 6), [x, 0, z], { skin: PANEL, turn });
  }
  piece(turned([[0.001, 1.17], [0.05, 1.18], [0.06, 1.2], [0.06, 1.24], [0.03, 1.26], [0.022, 1.3], [0.001, 1.31]], 16), [x, 0, z], { skin: 'brass' });
  piece(ring(0.24, 0.005, 30, 6).rotateX(Math.PI / 2), [x, 0.62, z], { skin: 'brass' });
}
for (const k of [-3, -4, 3, 4]) {
  const put = on(k);
  const h = HALF - 0.28;
  put([-h, 0, 0.05], [h, 0.36, 0.44], 'FAB', { fine: 6, skin: WOOD, along: 0 });
  put([-h - 0.02, 0.36, 0.05], [h + 0.02, 0.4, 0.47], 'FABYy', { fine: 6, skin: DARK, along: 0 });
  for (const s of [-1, 0, 1]) put([s * h * 0.67 - h * 0.29, 0.07, 0.44], [s * h * 0.67 + h * 0.29, 0.3, 0.452], 'FABYy', { fine: 6, skin: PANEL, along: 0 });
  for (const s of [-1, 1]) piece(cushion(h - 0.012, 0.085, 0.42, 0.034), spotOn(k, (s * h) / 2, 0.44, 0.26), { skin: HIDE, turn: turnOf(k) });
}

/* The clock, above the board -------------------------------------------------------------------- */

export const CLOCK = { x: X, y: BEAM + 0.16, z: ROOM.north + 0.27, r: 0.17 } as const;
piece(stepped([[CLOCK.r + 0.055, 0], [CLOCK.r + 0.055, 0.05], [CLOCK.r + 0.04, 0.07], [CLOCK.r - 0.004, 0.072], [CLOCK.r - 0.004, 0.05]], 48).rotateX(Math.PI / 2), [CLOCK.x, CLOCK.y, CLOCK.z - 0.05], { skin: DARK });

/* The light ------------------------------------------------------------------------------------- */

/** The dome glows. Then there are lamps on the columns, one over the paper, some hidden over the rockets, and the sun on the table. */
export const SUN: Vec = [TABLE.x, TABLE.top + 0.11, TABLE.z];
const lights: Source[][] = [
  [{ kind: 'disc', at: [MIDDLE.x, DOME.y + 1.4, MIDDLE.z], r: 4.6 }],
  GLOBES.map(({ at }) => ({ kind: 'globe', at })),
  [{ kind: 'shade', at: [LAMP.at[0], LAMP.at[1] + 0.02, LAMP.at[2]] }],
  [{ kind: 'strip', from: [X - 1.05, FACE.low - 0.075, ROOM.north + 0.17], along: 0, length: 2.1, face: [0, -0.86, 0.5] }, { kind: 'strip', from: [X - 0.95, 2.9, ROOM.north + 0.62], along: 0, length: 1.9, face: [0, -0.8, -0.6], power: 0.5 }],
  [{ kind: 'globe', at: SUN }],
];

plan.finish({
  walls: ROOM,
  holes: {},
  lights,
  channels: [[0, 'all'], [1, 'direct'], [1, 'bounced'], [2, 'all'], [3, 'all'], [4, 'all']],
  probes: () => ({
    machine: [MACHINE.x, MACHINE.y + 0.5, MACHINE.z + 0.35],
    globe: [GLOBE.x + 0.2, GLOBE.y + 0.2, GLOBE.z + 0.52],
    table: [TABLE.x, TABLE.top + 0.09, TABLE.z + 0.3],
    clock: [CLOCK.x, CLOCK.y, CLOCK.z + 0.12],
    lamp: [LAMP.at[0], LAMP.at[1] + 0.12, LAMP.at[2] + 0.06],
    column: [GLOBES[0]!.at[0], GLOBES[0]!.at[1] + 0.1, GLOBES[0]!.at[2] + 0.1],
  }),
});
