/** The plan of the library. See `src/casa/plan.ts` for how plans work. Run `pnpm bake library` after changing it. */
import { Plan, type Side, type Source, type Vec } from '../casa/plan.ts';

export const plan = new Plan();
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);

export const HALL = { west: -8, east: 8, north: -9, south: 9, top: 8.9 } as const;

/** The round opening in the roof. The sun over Lisbon comes in through it. */
export const OCULUS = { x: 0, z: 1.6, r: 2.3 } as const;

export const LEVELS = 3;
export const LEVEL = 2.85;
/** Galleries: how far they reach into the room, how thick their floor is, how high their edge. */
export const GALLERY = { deep: 1.25, thick: 0.2, edge: 0.95 } as const;
/** A shelf unit: the height of its foot, the distance between boards, and so on. */
export const SHELF = { foot: 0.1, pitch: 0.4, board: 0.03, count: 6, deep: 0.34, upright: 0.036 } as const;

/* Walls and their shelves --------------------------------------------------------------------- */

export interface Wall {
  id: 'north' | 'west' | 'east';
  length: number;
  bays: number;
  /** From along the wall (left to right as you face it), up, and out into the room. */
  at(along: number, up: number, out: number): Vec;
  /** Which side of a box faces the room, and which faces left and right along the wall. */
  out: Side;
  ends: string;
}

export const walls: Wall[] = [
  { id: 'north', length: 16, bays: 5, at: (a, u, o) => [HALL.west + a, u, HALL.north + o], out: 'Z', ends: 'xX' },
  { id: 'west', length: 18, bays: 6, at: (a, u, o) => [HALL.west + o, u, HALL.south - a], out: 'X', ends: 'zZ' },
  { id: 'east', length: 18, bays: 6, at: (a, u, o) => [HALL.east - o, u, HALL.north + a], out: 'x', ends: 'zZ' },
];

/** One board's worth of books. */
export interface Row {
  wall: Wall;
  level: number;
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
}

export const rows: Row[] = [];
/** Books stand this far behind the front of the boards. */
export const SET_BACK = 0.045;

/** The middle of the north wall, downstairs, is missing one board. The tall books stand there. */
export const NICHE = { level: 0, shelf: 3, from: 6.4, to: 9.6 } as const;

for (const wall of walls) {
  const put = (a: Vec, b: Vec, more: Parameters<typeof box>[2]) => box(wall.at(...a), wall.at(...b), more);
  const { length } = wall;
  for (let level = 0; level < LEVELS; level++) {
    const base = level * LEVEL;
    const top = base + LEVEL - GALLERY.thick;
    put([0, base, -SHELF.deep], [length, base + SHELF.foot - SHELF.board, -0.03], { sides: wall.out, fine: 2 });
    put([0, base + SHELF.foot + SHELF.count * SHELF.pitch, -SHELF.deep], [length, level === LEVELS - 1 ? HALL.top : top, 0], { sides: wall.out });
    const niche = wall.id === 'north' && level === NICHE.level;
    for (let shelf = 0; shelf <= SHELF.count; shelf++) {
      const foot = base + SHELF.foot + shelf * SHELF.pitch;
      const broken = niche && (shelf === NICHE.shelf || shelf === NICHE.shelf + 1);
      const parts: [from: number, to: number][] = broken ? [[0, NICHE.from], [NICHE.from, NICHE.to], [NICHE.to, length]] : [[0, length]];
      for (const [from, to] of parts) {
        const tall = broken && from === NICHE.from;
        if (tall && shelf > NICHE.shelf) continue;
        put([from, foot - SHELF.board, -SHELF.deep], [to, foot, 0], { sides: wall.out, dim: 'yY' });
        if (shelf === SHELF.count) continue;
        const clear = SHELF.pitch * (tall ? 2 : 1) - SHELF.board;
        rows.push({
          wall, level, shelf, from, to, foot, clear,
          box: put([from, foot, -SHELF.deep], [to, foot + clear - 0.04, -SET_BACK], { sides: wall.out, fine: 4, ghost: true, white: 0.78, tag: 'books' }),
        });
      }
    }
    for (let bay = 0; bay <= wall.bays; bay++) {
      // The first and the last one stand inside the corner, so that both walls end in something.
      const along = Math.min(length - SHELF.upright / 2, Math.max(SHELF.upright / 2, (bay * length) / wall.bays));
      put([along - SHELF.upright / 2, base, -SHELF.deep], [along + SHELF.upright / 2, top, 0.004], { sides: wall.out, dim: wall.ends });
    }
  }
}

/* Galleries ----------------------------------------------------------------------------------- */

/** Where the west gallery opens for the stairs. */
export const LANDING = { north: -5.2, south: -4.2, east: -5.55 } as const;

const inner = { west: HALL.west + GALLERY.deep, east: HALL.east - GALLERY.deep, north: HALL.north + GALLERY.deep };
const rim = 0.06;
for (let level = 1; level < LEVELS; level++) {
  const y = level * LEVEL;
  const under = y - GALLERY.thick;
  const edge = y + GALLERY.edge;
  box([HALL.west, under, HALL.north], [HALL.east, y, inner.north], { sides: 'yYZ' });
  box([inner.west, y, inner.north - rim], [inner.east, edge, inner.north], { sides: 'zZY', fine: 5, tag: level === 1 ? 'name' : 'clock' });
  for (const [out, line, face] of [[HALL.west, inner.west, 'X'], [HALL.east, inner.east, 'x']] as const) {
    box([out, under, inner.north], [line, y, HALL.south], { sides: `yY${face}` });
    const back = line + (out < 0 ? -rim : rim);
    const parts = level === 1 && out < 0 ? [[inner.north, LANDING.north], [LANDING.south, HALL.south]] : [[inner.north, HALL.south]];
    for (const [from, to] of parts) box([back, y, from!], [line, edge, to!], { sides: 'xXYzZ', fine: 4 });
  }
}

/* The floor, the roof, and the wall behind the visitor, which nobody ever sees ----------------- */

box([HALL.west - 1, -0.1, HALL.north - 1], [HALL.east + 1, 0, HALL.south + 7], { sides: 'Y', fine: 7, white: 0.8, tag: 'floor' });
box([HALL.west, HALL.top, HALL.north], [HALL.east, HALL.top + 0.1, HALL.south], { sides: 'y', fine: 5, tag: 'roof', ghost: true });
box([HALL.west, 0, HALL.south], [HALL.east, HALL.top, HALL.south + 0.1], { sides: 'z', fine: 1, ghost: true, white: 0.6 });

/* The stairs ---------------------------------------------------------------------------------- */

const STEPS = 15;
const tread = 0.3;
for (let i = 0; i < STEPS; i++) {
  const from = LANDING.south + (STEPS - i) * tread;
  box([inner.west, 0, from - tread], [LANDING.east, ((i + 1) * LEVEL) / STEPS, from], { sides: 'XYZ', fine: 5 });
}
box([inner.west, LEVEL - GALLERY.thick, LANDING.north], [LANDING.east, LEVEL, LANDING.south], { sides: 'XyYzZ', fine: 4 });
box([LANDING.east - rim, LEVEL, LANDING.north], [LANDING.east, LEVEL + GALLERY.edge, LANDING.south], { sides: 'xXYzZ', fine: 5 });
box([inner.west, LEVEL, LANDING.north], [LANDING.east - rim, LEVEL + GALLERY.edge, LANDING.north + rim], { sides: 'zZY', fine: 5 });

/* Furniture ----------------------------------------------------------------------------------- */

export const TABLE = { x: 1.1, z: -2.2, top: 0.76, long: 3.6, wide: 1.3 } as const;
part(TABLE.x, TABLE.z, 0, [0, TABLE.top - 0.025, 0], [TABLE.long, 0.05, TABLE.wide], { sides: 'xXyYzZ', fine: 14 });
for (const end of [-1, 1]) part(TABLE.x, TABLE.z, 0, [end * 1.4, 0.355, 0], [0.05, 0.71, 1.02], { sides: 'xXzZ' });
part(TABLE.x, TABLE.z, 0, [0, 0.5, 0], [2.75, 0.11, 0.04], { sides: 'yYzZ' });

/** A chair looking south, placed from the middle of the table. */
function chair(across: number, along: number, turn: number): void {
  const x = TABLE.x + across;
  const z = TABLE.z + along;
  part(x, z, turn, [0, 0.45, 0], [0.43, 0.03, 0.43], { sides: 'xXyYzZ', fine: 9 });
  part(x, z, turn, [0, 0.74, -0.2], [0.43, 0.3, 0.025], { sides: 'xXyYzZ', fine: 9 });
  for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]] as const) {
    const tall = dz < 0 ? 0.6 : 0.435;
    part(x, z, turn, [dx, tall / 2, dz], [0.028, tall, 0.028], { sides: 'xXzZ', fine: 3 });
  }
}
chair(-1.1, -1.05, 0);
chair(0, -1.05, 0);
chair(1.1, -1.05, -0.08);
chair(-2.3, 0.05, Math.PI / 2 + 0.06);
chair(1.15, 1.3, Math.PI + 0.42);

/** The low cabinet in the corner, and the television on it. */
export const SET = { x: 5.75, z: -6.55, turn: -0.5, stand: 0.52, wide: 1.06, high: 0.86, deep: 0.6 } as const;
part(SET.x, SET.z, SET.turn, [0, SET.stand / 2 + 0.03, 0.1], [2.1, SET.stand - 0.06, 0.8], { sides: 'xXyYzZ', fine: 12 });
for (const end of [-1, 1]) part(SET.x, SET.z, SET.turn, [end * 0.88, 0.03, 0.1], [0.05, 0.06, 0.62], { sides: 'xXzZ', fine: 3 });
part(SET.x, SET.z, SET.turn, [0, SET.stand + SET.high / 2 + 0.03, 0], [SET.wide, SET.high, SET.deep], { sides: 'xXYzZ', ghost: true, white: 0.4 });

/* Lamps --------------------------------------------------------------------------------------- */

/** The reading lamp on the table. */
export const LAMP = { x: TABLE.x + 1.2, z: TABLE.z + 0.28, y: TABLE.top + 0.47 } as const;

/** Where the pop-up book lies, close enough to the lamp to read. */
export const SPOT = { x: TABLE.x + 0.12, z: TABLE.z - 0.04 } as const;

/* Light --------------------------------------------------------------------------------------- */

/** Strips under each gallery, just inside its edge, and once more under the roof. */
const strips = Array.from({ length: LEVELS }, (_, level) => {
  const y = (level + 1) * LEVEL - (level === LEVELS - 1 ? 0.02 : GALLERY.thick + 0.02);
  const out = GALLERY.deep - 0.25;
  const slope = Math.SQRT1_2;
  return [
    { kind: 'strip', from: [HALL.west + out, y, HALL.north + out], along: 0, length: HALL.east - HALL.west - out * 2, face: [0, -slope, -slope] },
    { kind: 'strip', from: [HALL.west + out, y, HALL.north + out], along: 2, length: HALL.south - HALL.north - out, face: [-slope, -slope, 0] },
    { kind: 'strip', from: [HALL.east - out, y, HALL.north + out], along: 2, length: HALL.south - HALL.north - out, face: [slope, -slope, 0] },
  ] satisfies Source[];
}).flat();

/** The screen of the television, a little in front of the set. */
const [cos, sin] = [Math.cos(SET.turn), Math.sin(SET.turn)];
const deep = SET.deep / 2 + 0.04;
const screen: Source = {
  kind: 'pane', points: [4, 4],
  at: [SET.x + sin * deep, SET.stand + 0.03 + SET.high * 0.56, SET.z + cos * deep],
  across: [cos * SET.wide * 0.86, 0, -sin * SET.wide * 0.86], up: [0, SET.high * 0.74, 0],
};

plan.finish({
  walls: HALL,
  open: (x, z) => (x - OCULUS.x) ** 2 + (z - OCULUS.z) ** 2 < OCULUS.r ** 2,
  sources: [[{ kind: 'disc', at: [OCULUS.x, HALL.top + 0.05, OCULUS.z], r: OCULUS.r }], strips, [{ kind: 'shade', at: [LAMP.x, LAMP.y, LAMP.z] }], [screen]],
  probes: {
    set: [SET.x - 0.35, SET.stand + 0.5, SET.z + 0.75],
    lamp: [LAMP.x, LAMP.y - 0.1, LAMP.z + 0.35],
    book: [SPOT.x, TABLE.top + 0.34, SPOT.z + 0.3],
    clock: [0, LEVEL * 2 + 0.45, inner.north + 0.3],
  },
});
