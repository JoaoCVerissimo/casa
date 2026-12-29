/** The plan of the study. See `src/casa/plan.ts` for how plans work. Run `pnpm bake study` after changing it. */
import * as THREE from 'three';
import { armchair, deskLamp, palm } from '../casa/furniture.ts';
import { DOORS, WALL } from '../casa/house.ts';
import { joinery, RAIL } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, rod, sawn, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];
const ALL = 'xXyYzZ';

/** The blue of old ink. It makes the wood look warmer than it is. */
export const PAINT: Skin = { colour: '#355063', grain: 'mottled', depth: 0.05, gloss: 0.14 };
const TRIM: Skin = { colour: '#3e5b6e', grain: 'mottled', depth: 0.04, gloss: 0.2 };
const PLASTER: Skin = { colour: '#d9caa8', grain: 'mottled', depth: 0.04, gloss: 0 };
export const OAK: Skin = { colour: '#7d5c40', grain: 'straight', depth: 0.5, gloss: 0.56 };
/** Curtains, in the yellow of mustard. */
const VELVET: Skin = { colour: '#8f6726', grain: 'leather', depth: 0.3, gloss: 0 };
/** What the desk is covered with. */
const TAN: Skin = { colour: '#7b4a2a', grain: 'leather', depth: 0.34, gloss: 0.4 };
const INK: Skin = { colour: '#1d2c39', grain: 'leather', depth: 0.3, gloss: 0.4 };
const GILT: Skin = { colour: '#ad8746', grain: 'mottled', depth: 0.14, gloss: 0.62, metal: true };
const LEAF: Skin = { colour: '#49583b', grain: 'mottled', depth: 0.3, gloss: 0.16 };
const CLAY: Skin = { colour: '#8d5238', grain: 'mottled', depth: 0.3, gloss: 0.08 };
/** Varnished spruce, and the paint on the end of it. */
const SPRUCE: Skin = { colour: '#a97c48', grain: 'straight', depth: 0.5, gloss: 0.55 };
const CREAM: Skin = { colour: '#e2d3ac', grain: 'mottled', depth: 0.05, gloss: 0.5 };
const RED: Skin = { colour: '#8a2c20', grain: 'mottled', depth: 0.1, gloss: 0.5 };

/** The middle of the room is right behind its door. */
const X = DOORS.study.x;
export const ROOM = { west: X - 4, east: X + 4, north: -19, south: WALL.back, top: 3.5 } as const;
const { west, east, north, south, top } = ROOM;
const { along, casement, cornice, knob, knobs, panelled, wayBack } = joinery(plan, ROOM);
export { knobs };

/** Two tall windows in the west. */
export const WINDOW = { half: 0.62, sill: 0.7, top: 2.72, deep: 0.32 } as const;
export const WINDOWS = [-17.45, -13.7] as const;
const inWindow = (z: number, y: number) => WINDOWS.some((c) => Math.abs(z - c) < WINDOW.half) && y > WINDOW.sill && y < WINDOW.top;
const MIDDLE = (WINDOW.sill + WINDOW.top) / 2;
export const OPENINGS: Opening[] = WINDOWS.map((z) => ({ kind: 'window', at: [west, MIDDLE, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill }));

/* The bookcase -------------------------------------------------------------------------------- */

/** It takes all of the north wall. `foot` is how high it begins, `pitch` how far one board is from the next. */
export const SHELF = { foot: 0.1, pitch: 0.4, board: 0.03, count: 6, deep: 0.34, upright: 0.036, long: ROOM.east - ROOM.west } as const;
/** The posts between its bays: half as wide as this, and this far out. */
export const POST = { half: 0.08, out: 0.055 } as const;
/** Books stand this far behind the front of the boards. */
export const SET_BACK = 0.045;
/** The bay in the middle is missing one board. The tall books stand there. In metres from the left end of the wall. */
export const NICHE = { shelf: 3, from: 2.4, to: 5.6 } as const;
const HEAD = SHELF.foot + SHELF.count * SHELF.pitch;

/** A point on the bookcase: so far along from its left end, so high, and so far out into the room. */
export const onWall = (along: number, up: number, out: number): Vec => [west + along, up, north + out];

type Span = [from: number, to: number];
/** One board of one bay, and the books on it. */
export interface Row {
  /** 0 is the bottom shelf. */
  shelf: number;
  /** Where it starts and stops along the wall. */
  from: number;
  to: number;
  /** The height books stand at, and how much room there is above them. */
  foot: number;
  clear: number;
  /** The box that stands for the books when light is measured. */
  box: number;
  /** Where books fit, between one upright and the next. */
  gaps: Span[];
}
export const rows: Row[] = [];
{
  const put = (a: Vec, b: Vec, more: Some) => box(onWall(...a), onWall(...b), more);
  const { foot, pitch, board, count, deep, upright, long } = SHELF;
  const ends = [0, NICHE.from, NICHE.to, long];
  put([0, 0, -deep], [long, foot - board, 0.02], { sides: 'ZY', fine: 3 });
  for (let bay = 0; bay < 3; bay++) {
    const [from, to] = [ends[bay]!, ends[bay + 1]!];
    const middle = (from + to) / 2;
    const wide = bay === 1;
    for (let shelf = 0; shelf <= count; shelf++) {
      const y = foot + shelf * pitch;
      const tall = wide && shelf === NICHE.shelf;
      if (wide && shelf === NICHE.shelf + 1) continue;
      put([from, y - board, -deep], [to, y, 0], { sides: 'Z', dim: 'yY' });
      if (shelf === count) continue;
      const clear = pitch * (tall ? 2 : 1) - board;
      const [a, b] = [from + POST.half + 0.004, to - POST.half - 0.004];
      rows.push({
        shelf, from, to, foot: y, clear,
        gaps: wide ? [[a, b]] : [[a, middle - upright / 2 - 0.004], [middle + upright / 2 + 0.004, b]],
        box: put([from, y, -deep], [to, y + clear - 0.04, -SET_BACK], { sides: 'Z', fine: 5, ghost: true, white: 0.4, skin: 'dark', tag: 'books' }),
      });
    }
    if (!wide) put([middle - upright / 2, 0, -deep], [middle + upright / 2, HEAD, 0.004], { sides: 'Z', dim: 'xX' });
  }
  for (const at of ends) {
    const [a, b] = [Math.max(0, at - POST.half), Math.min(long, at + POST.half)];
    const wide = (more: number): Span => [Math.max(0, a - more), Math.min(long, b + more)];
    put([a, 0, -deep], [b, HEAD, POST.out], { sides: 'ZxX', fine: 5 });
    // A flat strip down the front, so that the light has an edge to catch.
    put([a + 0.035, 0.32, 0], [b - 0.035, HEAD - 0.24, POST.out + 0.012], { sides: 'ZxX', fine: 4, skin: 'panel' });
    const [c, d] = wide(0.02);
    put([c, 0, 0], [d, 0.2, POST.out + 0.022], { sides: 'ZxXY', fine: 5 });
    put([c, HEAD - 0.12, 0], [d, HEAD, POST.out + 0.022], { sides: 'ZxXy', fine: 5 });
  }
  // What it carries on its head, and the wall above that.
  put([0, HEAD, -deep], [long, HEAD + 0.13, 0.03], { sides: 'Z', fine: 5 });
  for (const [low, high, out] of [[0.02, 0.05, 0.05], [0.13, 0.165, 0.075], [0.165, 0.2, 0.12], [0.2, 0.225, 0.15]] as const) put([0, HEAD + low, 0], [long, HEAD + high, out], { sides: 'ZyY', fine: 4, skin: high > 0.2 ? 'panel' : 'dark' });
}

/* The shell ----------------------------------------------------------------------------------- */

box([west - 0.5, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: OAK, tag: 'floor' });
box([west, HEAD + 0.13, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: PAINT });
box([west - 0.02, 0, north - SHELF.deep], [west, top, south], { sides: 'X', fine: 5, skin: PAINT, tag: 'west' });
box([east, 0, north - SHELF.deep], [east + 0.02, top, south], { sides: 'x', fine: 5, skin: PAINT });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 3, skin: PAINT });
box([west, top, north], [east, top + 0.06, south], { sides: 'y', fine: 4, skin: PLASTER });
cornice();
{
  // A frame in the plaster, and another one inside of it.
  for (const [inset, wide, low] of [[0.62, 0.075, 0.035], [0.78, 0.03, 0.018]] as const) {
    const [a, b, c, d] = [west + inset, east - inset, north + inset, south - inset];
    box([a, top - low, c], [b, top, c + wide], { sides: 'yzZ', fine: 3, skin: PLASTER });
    box([a, top - low, d - wide], [b, top, d], { sides: 'yzZ', fine: 3, skin: PLASTER });
    box([a, top - low, c + wide], [a + wide, top, d - wide], { sides: 'yxX', fine: 3, skin: PLASTER });
    box([b - wide, top - low, c + wide], [b, top, d - wide], { sides: 'yxX', fine: 3, skin: PLASTER });
  }
}
/** A frame on the wall above the panelling, from one point along it to another. */
const moulded = (lies: ReturnType<typeof along>, a: number, b: number, low = RAIL + 0.2, high = top - 0.42) => {
  for (const [inset, wide, out] of [[0, 0.045, 0.02], [0.045, 0.014, 0.011]] as const) {
    const [c, d, e, f] = [a + inset, b - inset, low + inset, high - inset];
    lies([c, e, 0], [d, e + wide, out], 'FyY', { fine: 4, skin: TRIM });
    lies([c, f - wide, 0], [d, f, out], 'FyY', { fine: 4, skin: TRIM });
    lies([c, e + wide, 0], [c + wide, f - wide, out], 'FAB', { fine: 4, skin: TRIM, along: 1 });
    lies([d - wide, e + wide, 0], [d, f - wide, out], 'FAB', { fine: 4, skin: TRIM, along: 1 });
  }
};
{
  const { half } = WINDOW;
  const edges = [north, ...WINDOWS.flatMap((c) => [c - half - 0.13, c + half + 0.13]), south];
  for (let i = 0; i < edges.length; i += 2) panelled(edges[i]!, edges[i + 1]!, along('west'));
  for (const c of WINDOWS) casement(c, WINDOW, VELVET);
}
moulded(along('west'), WINDOWS[0] + 1.42, WINDOWS[1] - 1.42);
panelled(north, south, along('east'));
moulded(along('east'), north + 0.24, -15.4);
moulded(along('east'), -15.16, -12.6);
moulded(along('east'), -12.36, south - 0.24);
wayBack(X);

/** Above the bookcase. */
export const CLOCK = { x: X, y: 3.02, r: 0.21 } as const;

/* The desk ------------------------------------------------------------------------------------ */

/** Large enough for two people, or for one and a book like that. */
export const TABLE = { x: X, z: -14.45, top: 0.78, long: 2.9, wide: 1.3 } as const;
{
  const { x, z, top: high, long, wide } = TABLE;
  const put = (d: Vec, size: Vec, some: Some) => part(x, z, 0, d, size, some);
  put([0, high - 0.02, 0], [long, 0.04, wide], { sides: ALL, fine: 14, skin: 'panel' });
  put([0, high - 0.049, 0], [long - 0.05, 0.018, wide - 0.05], { sides: 'xXyzZ', fine: 6, skin: 'dark' });
  // Leather, with a line of gold around it.
  put([0, high + 0.0004, 0], [long - 0.2, 0.0008, wide - 0.2], { sides: 'Y', fine: 8, skin: GILT });
  put([0, high + 0.0009, 0], [long - 0.216, 0.0008, wide - 0.216], { sides: 'Y', fine: 8, skin: 'walnut' });
  put([0, high + 0.0014, 0], [long - 0.232, 0.0008, wide - 0.232], { sides: 'Y', fine: 14, skin: TAN });
  const [in_, deep] = [long - 0.14, wide - 0.14];
  put([0, high - 0.118, 0], [in_, 0.12, deep], { sides: 'xXyzZ', fine: 6 });
  const PED = 0.86;
  for (const s of [-1, 1]) {
    const mid = s * (in_ / 2 - PED / 2);
    put([mid, 0.345, 0], [PED, 0.546, deep], { sides: 'xXzZ', fine: 5 });
    put([mid, 0.036, 0], [PED + 0.03, 0.072, deep + 0.03], { sides: 'xXYzZ', fine: 5, skin: 'dark' });
    for (const face of [-1, 1]) {
      const front = face * (deep / 2);
      // Towards the visitor there are two doors, and drawers on the other side.
      for (const k of [-1, 1]) {
        put([mid + k * 0.2, 0.345, front + face * 0.006], [0.37, 0.47, 0.012], { sides: 'xXyYzZ', fine: 7, along: 1 });
        put([mid + k * 0.2, 0.345, front + face * 0.016], [0.27, 0.37, 0.01], { sides: 'xXyYzZ', fine: 7, skin: 'panel', along: 1 });
        if (face > 0) knob([x + mid + k * 0.035, 0.38, z + front + 0.012]);
      }
      put([mid, high - 0.116, front + face * 0.006], [PED - 0.1, 0.082, 0.012], { sides: 'xXyYzZ', fine: 7, skin: 'panel', along: 0 });
      if (face > 0) for (const k of [-1, 1]) knob([x + mid + k * 0.2, high - 0.116, z + front + 0.012]);
    }
    // One raised panel on either end.
    put([s * (in_ / 2 + 0.006), 0.345, 0], [0.012, 0.44, deep - 0.2], { sides: 'xXyYzZ', fine: 6, skin: 'panel', along: 1 });
  }
  for (const face of [-1, 1]) put([0, high - 0.116, face * (deep / 2 + 0.006)], [in_ - PED * 2 - 0.08, 0.082, 0.012], { sides: 'xXyYzZ', fine: 7, skin: 'panel', along: 0 });
  for (const k of [-1, 1]) knob([x + k * 0.24, high - 0.116, z + deep / 2 + 0.012]);
}

/** Where the pop-up book lies, on the left of the desk. */
export const SPOT = { x: TABLE.x - 0.66, z: TABLE.z - 0.02 } as const;
/** A pad of leather on the right of it, for the CV to lie on. `y` is the top of it. */
export const PAD = { x: TABLE.x + 0.8, y: TABLE.top + 0.0058, z: TABLE.z + 0.12, wide: 0.6, deep: 0.44, turn: -0.07 } as const;
{
  const { x, z, wide, deep, turn } = PAD;
  const put = (d: Vec, size: Vec, some: Some) => part(x, z, turn, d, size, { fine: 14, ...some });
  put([0, TABLE.top + 0.0038, 0], [wide, 0.004, deep], { sides: 'xXYzZ', skin: INK });
  // A strip on either side, to push the paper under.
  for (const s of [-1, 1]) {
    put([s * (wide / 2 - 0.03), TABLE.top + 0.0064, 0], [0.06, 0.0052, deep], { sides: 'xXYzZ', skin: 'oxblood' });
    put([s * (wide / 2 - 0.0585), TABLE.top + 0.0092, 0], [0.002, 0.0006, deep - 0.02], { sides: 'Y', skin: 'brass' });
  }
}
{
  // A pen on a tray, an inkwell, and what somebody was reading.
  const [x, y, z] = [TABLE.x + 0.8, TABLE.top + 0.002, TABLE.z - 0.26];
  piece(cushion(0.3, 0.014, 0.07, 0.006, 2).translate(0, 0.007, 0), [x, y, z], { skin: 'brass', turn: -0.07 });
  piece(rod([-0.075, 0.021, 0.004], [0.07, 0.021, -0.004], 0.0056, 12, 0.0048, 3), [x, y, z], { skin: INK, turn: -0.07, along: 0 });
  piece(rod([0.028, 0.021, -0.0016], [0.034, 0.021, -0.002], 0.0062, 12, 0.0062), [x, y, z], { skin: 'brass', turn: -0.07 });
  piece(turned([[0.034, 0], [0.037, 0.004], [0.037, 0.026], [0.03, 0.036], [0.016, 0.04], [0.016, 0.046], [0.022, 0.048], [0.022, 0.058], [0.018, 0.064], [0, 0.066]], 24), [x + 0.23, y, z - 0.01], { skin: 'brass' });
  let up: number = TABLE.top + 0.0018;
  for (const [wide, high, deep, turn, colour] of [[0.25, 0.042, 0.18, 0.24, '#5b3a27'], [0.23, 0.034, 0.165, 0.36, '#39432f'], [0.205, 0.028, 0.145, 0.12, '#662d25']] as const) {
    const cover: Skin = { colour, grain: 'leather', depth: 0.34, gloss: 0.3 };
    const lies = (d: Vec, size: Vec, some: Some) => part(TABLE.x + 1.2, TABLE.z - 0.4, turn, d, size, { fine: 14, ...some });
    for (const at of [0.0015, high - 0.0015]) lies([0, up + at, 0], [wide, 0.003, deep], { sides: ALL, skin: cover });
    lies([0, up + high / 2, 0.002], [wide - 0.012, high - 0.006, deep - 0.008], { sides: 'xXz', skin: 'paper' });
    lies([0, up + high / 2, deep / 2 - 0.0015], [wide, high, 0.003], { sides: 'xXyYZ', skin: cover });
    up += high;
  }
}

/** A round chair behind the desk, low enough to look over. */
{
  const [x, z, turn] = [TABLE.x + 0.06, TABLE.z - 1.0, 0.16];
  const put = (shape: THREE.BufferGeometry, y: number, more: Parameters<typeof piece>[2] = {}) => piece(shape, [x, y, z], { turn, ...more });
  put(cushion(0.5, 0.05, 0.48, 0.02, 3), 0.43);
  put(cushion(0.44, 0.07, 0.42, 0.03, 4), 0.475, { skin: 'oxblood' });
  // The rail goes around the back, and ends in two arms. At 0 it is on the left, and at 1 on the right.
  const rail = (t: number, r = 0.29): [number, number] => [-Math.cos(t * Math.PI) * r, -Math.sin(t * Math.PI) * r * 0.86];
  const round = Array.from({ length: 9 }, (_, i): Vec => [rail(i / 8)[0], 0, rail(i / 8)[1]]);
  put(bent([[-0.3, -0.012, 0.2], ...round, [0.3, -0.012, 0.2]], 0.023, 40, 10), 0.73);
  put(bent(round.slice(2, 7).map(([a, , b]): Vec => [a, 0.045, b]), 0.026, 24, 10), 0.73);
  for (let i = 0; i <= 8; i++) {
    const [[a, b], [c, d]] = [rail(i / 8, 0.215), rail(i / 8)];
    put(rod([a, 0.45, b], [c, 0.725, d], 0.009, 8, 0.008, 3), 0);
  }
  for (const s of [-1, 1]) {
    put(turned([[0.014, 0.45], [0.02, 0.52], [0.012, 0.58], [0.018, 0.66], [0.014, 0.72]], 10).translate(s * 0.235, 0, 0.16), 0);
    for (const dz of [-0.17, 0.17]) put(turned([[0.014, 0], [0.02, 0.03], [0.015, 0.09], [0.024, 0.22], [0.018, 0.27], [0.026, 0.34], [0.02, 0.41]], 10).translate(s * 0.19, 0, dz), 0);
  }
  part(x, z, turn, [0, 0.44, 0], [0.46, 0.06, 0.44], { sides: '', ghost: true });
}

/** The rug under all of that: the middle of it, and how large it is. */
export const RUG = { x: X, z: -14.3, wide: 5.1, deep: 3.5 } as const;
box([RUG.x - RUG.wide / 2, 0, RUG.z - RUG.deep / 2], [RUG.x + RUG.wide / 2, 0.012, RUG.z + RUG.deep / 2], { sides: 'xXYzZ', fine: 7, skin: 'carpet', tag: 'rug' });

/* The other corners --------------------------------------------------------------------------- */

/** The low cabinet on the right, and the television on it. */
export const SET = { x: 2.78, z: -17.35, turn: -0.5, stand: 0.52, wide: 1.06, high: 0.86, deep: 0.6 } as const;
{
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(SET.x, SET.z, SET.turn, d, size, { sides: ALL, fine: 8, ...more });
  put([0, SET.stand - 0.018, 0.1], [2.14, 0.036, 0.84], { fine: 12, skin: 'panel' });
  put([0, SET.stand / 2 + 0.03, 0.1], [2.06, SET.stand - 0.13, 0.76], { sides: 'xXyzZ' });
  put([0, 0.075, 0.1], [2.1, 0.05, 0.8]);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    put([k * 0.505, 0.29, 0.483], [0.44, 0.3, 0.012], { sides: 'xXyYZ' });
    put([k * 0.505, 0.29, 0.492], [0.33, 0.19, 0.012], { sides: 'xXyYZ', skin: 'panel' });
    const [dx, dz] = [k * 0.505 + (k % 2 > 0 || k === -1.5 ? 0.185 : -0.185), 0.5];
    piece(ball(0.014, 10, 8), [SET.x + dx * Math.cos(SET.turn) + dz * Math.sin(SET.turn), 0.3, SET.z - dx * Math.sin(SET.turn) + dz * Math.cos(SET.turn)], { skin: 'brass' });
  }
  for (const dx of [-0.96, 0.96]) for (const dz of [-0.22, 0.42]) put([dx, 0.025, dz], [0.07, 0.05, 0.07], { sides: 'xXzZ', fine: 3 });
  put([0, SET.stand + SET.high / 2 + 0.03, 0], [SET.wide, SET.high, SET.deep], { sides: 'xXYzZ', ghost: true, white: 0.2 });
}
/** Something round to sit on, or to put a foot on, for whoever watches. */
piece(turned([[0, 0.03], [0.2, 0.03], [0.255, 0.06], [0.285, 0.13], [0.29, 0.2], [0.28, 0.27], [0.25, 0.325], [0.2, 0.345], [0, 0.35]], 40), [2.02, 0, -15.72], { skin: TAN });
piece(turned([[0.291, 0.194], [0.295, 0.2], [0.291, 0.206]], 40), [2.02, 0, -15.72], { skin: 'dark' });
box([1.8, 0.03, -15.94], [2.24, 0.34, -15.5], { sides: '', ghost: true, skin: TAN });

/** By the window, a chair to read in, and a small table with a lamp on it. */
export const CHAIR = { x: -2.36, z: -16.95, turn: 0.6 } as const;
armchair(plan, CHAIR, 'oxblood');
export const SIDE = { x: -3.12, z: -17.3, top: 0.62 } as const;
{
  const at: Vec = [SIDE.x, 0, SIDE.z];
  piece(turned([[0, SIDE.top - 0.026], [0.2, SIDE.top - 0.026], [0.25, SIDE.top - 0.02], [0.262, SIDE.top - 0.01], [0.258, SIDE.top - 0.002], [0.246, SIDE.top], [0, SIDE.top]], 44), at, { skin: 'panel', along: 0 });
  piece(turned([[0.026, 0.16], [0.045, 0.2], [0.052, 0.26], [0.03, 0.32], [0.022, 0.42], [0.036, 0.5], [0.028, 0.56], [0.06, 0.594]], 18), at);
  for (const a of [0.5, 0.5 + (Math.PI * 2) / 3, 0.5 + (Math.PI * 4) / 3]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    piece(bent([[c * 0.24, 0.015, s * 0.24], [c * 0.18, 0.05, s * 0.18], [c * 0.08, 0.15, s * 0.08], [0, 0.2, 0]], 0.017, 12, 8), at);
  }
  box([SIDE.x - 0.17, SIDE.top - 0.03, SIDE.z - 0.17], [SIDE.x + 0.17, SIDE.top - 0.004, SIDE.z + 0.17], { sides: '', ghost: true });
}
palm(plan, [-3.36, 0, -15.52], 1.62, 11, CLAY, LEAF);

/* On the wall in the east --------------------------------------------------------------------- */

/** An oar, from a job that began with rowing machines. It lies on two hooks. */
{
  // Its blade is at the far end, where even a narrow window gets to see it.
  const [x, y, z0, z1] = [east - 0.075, 2.3, -15.6, -18.55];
  const way = Math.sign(z1 - z0);
  const long = Math.abs(z1 - z0);
  const lie = (a: number, b: number, r: number, end = r, rings = 2) => rod([0, 0, way * a], [0, 0, way * b], r, 14, end, rings);
  piece(lie(0, long - 0.44, 0.0155, 0.021, 16), [x, y, z0], { skin: SPRUCE, along: 2 });
  piece(lie(0.02, 0.16, 0.0185), [x, y, z0], { skin: INK, along: 2 });
  piece(lie(0.86, 1.02, 0.027), [x, y, z0], { skin: 'dark', along: 2 });
  // The blade, sawn out of one board: cream, with a red band across it.
  const blade = (a: number, b: number) => {
    const wide = (t: number) => 0.021 + 0.083 * Math.sin(Math.min(1, t * 1.25) * (Math.PI / 2)) ** 1.6 * (t > 0.94 ? 1 - ((t - 0.94) / 0.06) ** 2 * 0.3 : 1);
    const at = (t: number, s: number): [number, number] => [t * 0.5, s * wide(t)];
    const steps = Array.from({ length: 13 }, (_, i) => a + ((b - a) * i) / 12);
    return sawn([...steps.map((t) => at(t, -1)), ...steps.reverse().map((t) => at(t, 1))], 0.012, 0.004).rotateY((-way * Math.PI) / 2);
  };
  for (const [a, b, skin] of [[0, 0.52, SPRUCE], [0.52, 0.66, RED], [0.66, 1, CREAM]] as const) piece(blade(a, b), [x, y, z1 - way * 0.5], { skin, along: 2 });
  for (const z of [z0 + way * 0.62, z1 - way * 0.8]) {
    piece(bent([[0.07, 0.03, 0], [0.02, -0.03, 0], [-0.012, -0.036, 0], [-0.036, -0.012, 0], [-0.036, 0.014, 0]], 0.0062, 16, 8), [x, y, z], { skin: 'brass' });
    piece(turned([[0, 0.012], [0.016, 0.01], [0.02, 0]], 14).rotateZ(Math.PI / 2), [east - 0.001, y + 0.03, z], { skin: 'brass' });
  }
  box([x - 0.02, y - 0.02, Math.min(z0, z1)], [x + 0.02, y + 0.02, Math.max(z0, z1)], { sides: '', ghost: true, skin: SPRUCE });
}
/** An old print of an aqueduct, like the one outside of Tomar. What is on it is up to `prints.ts`. */
export const PRINT = { z: -17.35, y: 1.68, wide: 1.02, high: 0.66 } as const;
{
  const { z, y, wide, high } = PRINT;
  box([east - 0.018, y - high / 2, z - wide / 2], [east, y + high / 2, z + wide / 2], { sides: 'x', fine: 9, skin: 'paper', tag: 'print' });
  for (const [t, less, out, skin] of [[0.016, 0, 0.036, GILT], [0.06, 0.016, 0.05, 'dark']] as const) {
    const [w, h] = [wide / 2 + less, high / 2 + less];
    for (const s of [-1, 1]) {
      box([east - out, y + s * h, z - w - t], [east, y + s * (h + t), z + w + t], { sides: 'xyYzZ', fine: 7, skin });
      box([east - out, y - h, z + s * w], [east, y + h, z + s * (w + t)], { sides: 'xzZ', fine: 7, skin, along: 1 });
    }
  }
}

/* Lamps --------------------------------------------------------------------------------------- */

/** Two reading lamps. The first one is on the desk, between the book and the CV. */
export const LAMP = { x: TABLE.x + 0.26, y: TABLE.top + 0.37, z: TABLE.z - 0.36 } as const;
export const LAMPS = [LAMP, { x: SIDE.x, y: SIDE.top + 0.37, z: SIDE.z }] as const;
for (const { x, y, z } of LAMPS) deskLamp(plan, [x, y - 0.37, z]);

/** A brass light over the niche, the way paintings have one: the middle of its tube, and how far that reaches to each side. */
export const OVER = { x: west + (NICHE.from + NICHE.to) / 2, y: SHELF.foot + (NICHE.shelf + 2) * SHELF.pitch + 0.03, z: north + 0.27, half: 0.72 } as const;

/** Bowls of milky stone under the ceiling, each on three chains. `y` is where their rim is. */
export const BOWLS = [-1.62, 1.62].map((dx) => ({ x: X + dx, y: 2.72, z: -15.7, r: 0.23 }));
for (const { x, y, z, r } of BOWLS) {
  piece(turned([[r + 0.001, -0.012], [r + 0.013, -0.008], [r + 0.013, 0.008], [r + 0.001, 0.012], [r - 0.006, 0.008]], 44), [x, y, z], { skin: 'brass' });
  piece(turned([[0, -0.018], [0.012, -0.014], [0.02, 0], [0.012, 0.008], [0.03, 0.014]], 14).translate(0, -r * 0.62, 0), [x, y, z], { skin: 'brass' });
  piece(turned([[0.012, -0.09], [0.03, -0.08], [0.034, -0.05], [0.07, -0.02], [0.08, 0]], 22), [x, top, z], { skin: 'brass' });
  piece(turned([[0.02, -0.034], [0.12, -0.03], [0.135, -0.02], [0.2, -0.016], [0.225, -0.006], [0.23, 0]], 44), [x, top, z], { skin: PLASTER });
  for (const a of [0.5, 0.5 + (Math.PI * 2) / 3, 0.5 + (Math.PI * 4) / 3]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    piece(rod([c * (r + 0.006), 0.006, s * (r + 0.006)], [c * 0.016, top - y - 0.075, s * 0.016], 0.0042, 6, 0.0042, 5), [x, y, z], { skin: 'brass' });
    piece(ball(0.011, 10, 8), [x + c * (r + 0.01), y + 0.006, z + s * (r + 0.01)], { skin: 'brass' });
  }
}

/* Light --------------------------------------------------------------------------------------- */

const evening = WINDOWS.map((z): Source => ({ kind: 'pane', points: [5, 6], at: [west - WINDOW.deep + 0.02, MIDDLE, z], across: [0, 0, -WINDOW.half * 2], up: [0, WINDOW.top - WINDOW.sill, 0] }));

/** The screen of the television, a little in front of the set. */
const [cos, sin] = [Math.cos(SET.turn), Math.sin(SET.turn)];
const deep = SET.deep / 2 + 0.04;
const screen: Source = {
  kind: 'pane', points: [4, 4],
  at: [SET.x + sin * deep, SET.stand + 0.03 + SET.high * 0.56, SET.z + cos * deep],
  across: [cos * SET.wide * 0.86, 0, -sin * SET.wide * 0.86], up: [0, SET.high * 0.74, 0],
};

plan.finish({
  walls: ROOM,
  holes: { west: ([, y, z]) => inWindow(z, y) },
  lights: [
    evening,
    BOWLS.map(({ x, y, z }): Source => ({ kind: 'globe', at: [x, y + 0.06, z], power: 1 })),
    [
      ...LAMPS.map(({ x, y, z }): Source => ({ kind: 'shade', at: [x, y, z + 0.03] })),
      // Shining from a little further out than its tube is, it gets down to the books, and not only to the board next to it.
      { kind: 'strip', power: 3, from: [OVER.x - OVER.half, OVER.y + 0.08, OVER.z + 0.23], along: 0, length: OVER.half * 2, face: [0, -0.6, -0.8] },
    ],
    [screen],
  ],
  // The television looks for its own light in the fifth of them.
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [2, 'all'], [3, 'all'], [1, 'bounced']],
  probes: () => ({
    set: [SET.x - 0.35, SET.stand + 0.5, SET.z + 0.75],
    lamp: [LAMP.x, LAMP.y - 0.1, LAMP.z + 0.35],
    over: [OVER.x, OVER.y - 0.12, OVER.z + 0.2],
    book: [SPOT.x, TABLE.top + 0.34, SPOT.z + 0.3],
    paper: [PAD.x, PAD.y + 0.06, PAD.z],
    clock: [CLOCK.x, CLOCK.y, north + 0.32],
    bowl: [X, 2.62, -15.1],
  }),
});
