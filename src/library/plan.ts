/** The plan of the library. See `src/casa/plan.ts` for how plans work. Run `pnpm bake library` after changing it. */
import * as THREE from 'three';
import { armchair } from '../casa/furniture.ts';
import { DOOR, DOORS, STOREY, WALL } from '../casa/house.ts';
import { Plan, type Opening, type Side, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, copies, ring, rod, sawn, turned } from '../casa/shapes.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];

export const HALL = { west: -8, east: 8, north: WALL.front, south: 9, top: 8.9 } as const;

/** The skylight. The sun over Lisbon comes in through it, past an iron frame with this many spokes. */
export const OCULUS = { x: 0, z: 1.6, r: 2.3, spokes: 12, ring: 1.2, bar: 0.035 } as const;

export const OPENINGS: Opening[] = [{ kind: 'round', at: [OCULUS.x, HALL.top, OCULUS.z], r: OCULUS.r }];

export const LEVELS = 3;
export const LEVEL = STOREY;
/** Galleries: how far they reach into the room, how thick their floor is, how high their railing. */
export const GALLERY = { deep: 1.25, thick: 0.2, edge: 0.95 } as const;
/** A bookcase: the height of its foot, the distance between boards, and so on. */
export const SHELF = { foot: 0.1, pitch: 0.4, board: 0.03, count: 6, deep: 0.34, upright: 0.036 } as const;
/** The posts between bookcases: half as wide as this, and this far out. */
export const POST = { half: 0.08, out: 0.055 } as const;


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

type Span = [from: number, to: number];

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
  /** Where books fit, between one upright and the next. */
  gaps: Span[];
}

export const rows: Row[] = [];
/** Books stand this far behind the front of the boards. */
export const SET_BACK = 0.045;

/** The middle of the north wall, downstairs, is missing one board. The tall books stand there. */
export const NICHE = { level: 0, shelf: 3, from: 6.4, to: 9.6 } as const;

/** What is left of a stretch of wall once some parts of it are taken. */
const left = (from: number, to: number, taken: Span[]): Span[] => {
  const spans: Span[] = [];
  let at = from;
  for (const [a, b] of [...taken].sort((p, q) => p[0] - q[0])) {
    if (b <= at || a >= to) continue;
    if (a > at) spans.push([at, a]);
    at = Math.max(at, b);
  }
  if (at < to) spans.push([at, to]);
  return spans;
};

for (const wall of walls) {
  const put = (a: Vec, b: Vec, more: Some) => box(wall.at(...a), wall.at(...b), more);
  const { length, out, ends } = wall;
  const bay = length / wall.bays;
  for (let level = 0; level < LEVELS; level++) {
    const base = level * LEVEL;
    const last = level === LEVELS - 1;
    const top = last ? HALL.top : base + LEVEL - GALLERY.thick;
    const head = base + SHELF.foot + SHELF.count * SHELF.pitch;
    const special = wall.id === 'north' && level === NICHE.level;
    const around = DOOR.wide / 2 + DOOR.frame;
    const doors = wall.id === 'north' ? Object.values(DOORS).filter(({ y }) => Math.round(y / LEVEL) === level).map(({ x }): Span => [x - HALL.west - around, x - HALL.west + around]) : [];

    // Posts at every bay, and a thin upright in the middle of each.
    const posts: Span[] = Array.from({ length: wall.bays + 1 }, (_, i) => [Math.max(0, i * bay - POST.half), Math.min(length, i * bay + POST.half)]);
    const thin: Span[] = Array.from({ length: wall.bays }, (_, i): Span => [(i + 0.5) * bay - SHELF.upright / 2, (i + 0.5) * bay + SHELF.upright / 2])
      .filter(([a, b]) => !doors.some(([c, d]) => b > c && a < d) && !(special && a > NICHE.from && b < NICHE.to));
    const stops: Span[] = [...posts, ...thin, ...doors].map(([a, b]) => [a - 0.004, b + 0.004]);

    for (const [from, to] of left(0, length, doors)) {
      put([from, base, -SHELF.deep], [to, base + SHELF.foot - SHELF.board, 0.02], { sides: `${out}Y`, fine: 2 });
      for (let shelf = 0; shelf <= SHELF.count; shelf++) {
        const foot = base + SHELF.foot + shelf * SHELF.pitch;
        const broken = special && from < NICHE.from && to > NICHE.to && (shelf === NICHE.shelf || shelf === NICHE.shelf + 1);
        const parts: Span[] = broken ? [[from, NICHE.from], [NICHE.from, NICHE.to], [NICHE.to, to]] : [[from, to]];
        for (const [a, b] of parts) {
          const tall = broken && a === NICHE.from;
          if (tall && shelf > NICHE.shelf) continue;
          put([a, foot - SHELF.board, -SHELF.deep], [b, foot, 0], { sides: out, dim: 'yY' });
          if (shelf === SHELF.count) continue;
          const clear = SHELF.pitch * (tall ? 2 : 1) - SHELF.board;
          rows.push({
            wall, level, shelf, from: a, to: b, foot, clear, gaps: left(a, b, stops),
            box: put([a, foot, -SHELF.deep], [b, foot + clear - 0.04, -SET_BACK], { sides: out, fine: 4, ghost: true, white: 0.4, skin: 'dark', tag: 'books' }),
          });
        }
      }
    }
    for (const [a, b] of thin) put([a, base, -SHELF.deep], [b, head, 0.004], { sides: out, dim: ends });
    for (const [a, b] of posts) {
      const wide = (more: number): Span => [Math.max(0, a - more), Math.min(length, b + more)];
      put([a, base, -SHELF.deep], [b, head, POST.out], { sides: `${out}${ends}`, fine: 4 });
      // A flat strip down the front, so that the light has an edge to catch.
      put([a + 0.035, base + 0.32, 0], [b - 0.035, head - 0.24, POST.out + 0.012], { sides: `${out}${ends}`, fine: 3, skin: 'panel' });
      const [fa, fb] = wide(0.02);
      put([fa, base, 0], [fb, base + 0.2, POST.out + 0.022], { sides: `${out}${ends}Y`, fine: 4 });
      put([fa, head - 0.12, 0], [fb, head, POST.out + 0.022], { sides: `${out}${ends}y`, fine: 4 });
    }
    // What the bookcase carries on its head.
    put([0, head, -SHELF.deep], [length, top, 0.022], { sides: out, tag: 'head' });
    if (last) {
      put([0, head + 0.12, 0], [length, head + 0.18, 0.05], { sides: `${out}yY`, fine: 2 });
      put([0, top - 0.3, 0], [length, top - 0.2, 0.09], { sides: `${out}y`, fine: 2 });
      put([0, top - 0.2, 0], [length, top - 0.1, 0.16], { sides: `${out}y`, fine: 2 });
      put([0, top - 0.1, 0], [length, top, 0.25], { sides: `${out}y`, fine: 2 });
      for (let i = 0; i < wall.bays * 2; i++) put([(i + 0.5) * (bay / 2) - bay / 4 + 0.16, head + 0.24, 0], [(i + 0.5) * (bay / 2) + bay / 4 - 0.16, top - 0.36, 0.036], { sides: `${out}${ends}yY`, fine: 3, skin: 'panel' });
    } else put([0, head + 0.03, 0], [length, head + 0.075, 0.06], { sides: `${out}yY`, fine: 2 });
  }
}

/* The doorways -------------------------------------------------------------------------------- */

for (const [id, { x, y }] of Object.entries(DOORS)) {
  const [w, h, f] = [DOOR.wide / 2, y + DOOR.high, DOOR.frame];
  const z = HALL.north;
  const back = z - DOOR.deep;
  // The frame goes in as far as the shelves next to it. Any less, and there is a slit to look through.
  const inside = z - SHELF.deep;
  for (const side of [-1, 1]) {
    // The lining of the opening, and a post on either side of it.
    box([x + side * w, y, back], [x + side * (w + 0.03), h, z], { sides: side < 0 ? 'X' : 'x', fine: 5 });
    box([x + side * w, y, inside], [x + side * (w + f), h + 0.02, z + 0.06], { sides: 'xXZ', fine: 5 });
    box([x + side * (w + 0.03), y + 0.3, z], [x + side * (w + f - 0.03), h - 0.12, z + 0.072], { sides: 'xXZ', skin: 'panel' });
    box([x + side * (w - 0.012), y, z], [x + side * (w + f + 0.012), y + 0.22, z + 0.082], { sides: 'xXZY', fine: 5 });
  }
  box([x - w, h, back], [x + w, h + 0.03, z], { sides: 'y', fine: 5 });
  box([x - w - f, h, inside], [x + w + f, h + 0.1, z + 0.07], { sides: 'xXyZ', fine: 5, tag: 'lintel' });
  box([x - w - f, h + 0.1, inside], [x + w + f, h + 0.3, z + 0.055], { sides: 'xXZ', fine: 5, skin: 'dark', tag: `sign ${id}` });
  box([x - w - f - 0.05, h + 0.3, inside], [x + w + f + 0.05, h + 0.35, z + 0.12], { sides: 'xXZyY', fine: 4 });
  box([x - w - f - 0.02, h + 0.35, inside], [x + w + f + 0.02, h + 0.44, z + 0.03], { sides: 'xXZ', fine: 4, tag: 'cap' });
  box([x - w, y - 0.05, back], [x + w, y + 0.006, z + 0.02], { sides: 'YZ', fine: 6, skin: 'oak' });
}

/* Galleries ----------------------------------------------------------------------------------- */

/** Where the west gallery opens for the stairs. */
export const LANDING = { north: -5.2, south: -4.2, east: -5.55 } as const;
/** The part of the second gallery that carries the clock. */
export const CLOCK = { half: 0.66, y: LEVEL * 2 + 0.47, r: 0.4, out: 0.09 } as const;

const inner = { west: HALL.west + GALLERY.deep, east: HALL.east - GALLERY.deep, north: HALL.north + GALLERY.deep };

/** Turned posts of the railing: where each one stands, and where it finds its light. */
export const balusters: { at: Vec; spot: number }[] = [];
const PITCH = 0.145;
/** How high the turned part begins above the floor, and how tall it is. */
export const BALUSTER = { from: 0.1, high: GALLERY.edge - 0.16 } as const;

const finial = copies(() => turned([[0.02, 0], [0.034, 0.008], [0.022, 0.02], [0.05, 0.05], [0.057, 0.078], [0.046, 0.108], [0.02, 0.126], [0, 0.13]], 10));

/** A square post with a ball on top. */
function newel(at: Vec, high: number): void {
  const [x, y, z] = at;
  box([x - 0.055, y, z - 0.055], [x + 0.055, y + high, z + 0.055], { sides: 'xXzZ', fine: 5 });
  box([x - 0.075, y + high, z - 0.075], [x + 0.075, y + high + 0.03, z + 0.075], { sides: 'xXyYzZ', fine: 5 });
  piece(finial(), [x, y + high + 0.03, z]);
}

/** What the galleries rest on, sawn out of a thick board. It lies in x and y, and reaches out along x. */
const bracket = copies(() => sawn([[0, 0], [0.05, -0.02], [0.11, 0.05], [0.12, 0.14], [0.2, 0.2], [0.34, 0.22], [0.46, 0.3], [0.62, 0.34], [0.78, 0.36], [0.86, 0.42], [0.86, 0.48], [0, 0.48]], 0.11, 0.012));

for (let level = 1; level < LEVELS; level++) {
  const y = level * LEVEL;
  const under = y - GALLERY.thick;
  box([HALL.west, under, HALL.north], [HALL.east, y, inner.north], { sides: 'yY', skin: 'oak', along: 2 });
  box([HALL.west, under, inner.north], [inner.west, y, HALL.south], { sides: 'yY', skin: 'oak', along: 0 });
  box([inner.east, under, inner.north], [HALL.east, y, HALL.south], { sides: 'yY', skin: 'oak', along: 0 });

  for (const wall of walls) {
    const at = (a: number, u: number, o: number) => wall.at(a, u, o + GALLERY.deep);
    const { out, ends } = wall;
    const [from, to]: Span = wall.id === 'north' ? [GALLERY.deep, wall.length - GALLERY.deep] : wall.id === 'west' ? [0, wall.length - GALLERY.deep] : [GALLERY.deep, wall.length];
    const run = (a: number, b: number, low: number, high: number, back: number, front: number, more: Some) => box(at(a, low, back), at(b, high, front), more);
    // The edge of the floor, in three steps.
    run(from, to, under - 0.02, y + 0.012, -0.06, 0.004, { sides: out, fine: 4 });
    run(from, to, under - 0.05, under + 0.01, -0.06, 0.034, { sides: `${out}yY`, fine: 3 });
    run(from, to, y - 0.03, y + 0.02, -0.08, 0.05, { sides: `${out}yY`, fine: 3 });

    const middle = wall.length / 2;
    const solid = wall.id === 'north' && level === 2 ? CLOCK.half : 0;
    const taken: Span[] = solid ? [[middle - solid, middle + solid]] : wall.id === 'west' && level === 1 ? [[HALL.south - LANDING.south, HALL.south - LANDING.north]] : [];
    const bay = wall.length / wall.bays;
    for (const [a, b] of left(from, to, taken)) {
      run(a, b, y + 0.05, y + 0.1, -0.075, -0.015, { sides: `${out}${lookBack(out)}yY`, fine: 3 });
      run(a, b, y + GALLERY.edge - 0.06, y + GALLERY.edge, -0.09, 0, { sides: `${out}${lookBack(out)}yY`, fine: 4 });
      const stops = [a + 0.06, ...Array.from({ length: wall.bays - 1 }, (_, i) => (i + 1) * bay).filter((s) => s > a + 0.4 && s < b - 0.4), b - 0.06];
      stops.forEach((s, i) => {
        // In the corners two railings meet, and one post is enough.
        if (wall.id === 'north' || (s > from + 0.1 && s < to - 0.1)) newel(at(s, y + 0.02, -0.045), GALLERY.edge + 0.02);
        const next = stops[i + 1];
        if (next === undefined) return;
        const many = Math.round((next - s - 0.11) / PITCH);
        for (let k = 0; k < many; k++) {
          const along = s + 0.055 + ((k + 0.5) * (next - s - 0.11)) / many;
          const foot = at(along, y + BALUSTER.from, -0.045);
          const front = at(along, y + 0.5, 0.05);
          const normal = front.map((v, n) => (n === 1 ? 0 : v - at(along, 0, 0)[n]!) / 0.05) as Vec;
          balusters.push({ at: foot, spot: plan.spot(at(along, y + 0.5, 0.012), normal) });
          box(at(along - 0.016, y + 0.1, -0.06), at(along + 0.016, y + 0.88, -0.03), { sides: '', ghost: true });
        }
      });
    }
    if (solid) {
      const [low, high, far] = [CLOCK.y - 0.62, CLOCK.y + 0.56, CLOCK.out];
      const [a, b] = [middle - solid, middle + solid];
      run(a, b, low, high, -0.09, far - 0.03, { sides: `${out}${ends}yY`, fine: 6, skin: 'dark', along: 0 });
      // A frame around it, in two steps.
      const frame = (more: number, wide: number, front: number, skin: Some['skin']) => {
        run(a + more, b - more, low + more, low + more + wide, 0, front, { sides: `${out}yY`, fine: 4, skin });
        run(a + more, b - more, high - more - wide, high - more, 0, front, { sides: `${out}yY`, fine: 4, skin });
        for (const [c, d] of [[a + more, a + more + wide], [b - more - wide, b - more]] as const) run(c, d, low + more, high - more, 0, front, { sides: `${out}${ends}`, fine: 4, skin });
      };
      frame(0, 0.085, far, 'walnut');
      frame(0.085, 0.016, far - 0.012, 'brass');
      run(a - 0.05, b + 0.05, high, high + 0.055, -0.13, far + 0.05, { sides: `${out}${ends}yY`, fine: 4 });
      run(a - 0.02, b + 0.02, low - 0.05, low, -0.09, far + 0.02, { sides: `${out}${ends}y`, fine: 4 });
    }

    // Carved brackets under the floor, one at every post.
    for (let i = 0; i <= wall.bays; i++) {
      const s = Math.min(wall.length - 0.05, Math.max(0.05, i * bay));
      if (wall.id === 'north' && (s < 1 || s > wall.length - 1)) continue;
      const turn = { north: -Math.PI / 2, west: 0, east: Math.PI }[wall.id];
      piece(bracket(), wall.at(s, under - 0.48, 0.03), { turn, along: wall.id === 'north' ? 2 : 0 });
    }
  }
}

/* The name of the place ------------------------------------------------------------------------ */

/** On the railing of the first gallery: how far it reaches to each side, its middle, how high it is, and how wide its frame is. */
export const SIGN = { half: 1.43, y: LEVEL + 0.46, high: 0.6, rim: 0.085, z: inner.north + 0.012 } as const;
/** The lantern on top of it. */
export const BEACON = { x: 0, y: LEVEL + GALLERY.edge, z: inner.north - 0.045, r: 0.062, high: 0.15 } as const;
{
  const { half, y, z, rim } = SIGN;
  const [low, high] = [y - SIGN.high / 2, y + SIGN.high / 2];
  const wood: Some = { sides: 'xXyYZ', fine: 7, skin: 'panel' };
  box([-half, low, z], [half, high, z + 0.05], { ...wood, sides: 'xXyY' });
  // A frame in two steps, brass on the inside of it, and a small roof on top.
  for (const [a, b, out, skin] of [[0, rim, 0.105, 'panel'], [rim - 0.004, rim + 0.02, 0.08, 'dark'], [rim + 0.02, rim + 0.031, 0.072, 'brass']] as const) {
    box([-half + a, low + a, z], [half - a, low + b, z + out], { ...wood, skin, along: 0 });
    box([-half + a, high - b, z], [half - a, high - a, z + out], { ...wood, skin, along: 0 });
    for (const s of [-1, 1]) box([s * (half - a), low + b, z], [s * (half - b), high - b, z + out], { ...wood, skin, sides: 'xXZ', along: 1 });
  }
  box([-half - 0.03, high, z - 0.02], [half + 0.03, high + 0.035, z + 0.14], wood);
  box([-half - 0.012, low - 0.025, z], [half + 0.012, low, z + 0.12], wood);
  box([-half + rim, low + rim, z], [half - rim, high - rim, z + 0.056], { sides: 'Z', fine: 6, skin: 'blue', along: 0, tag: 'name' });
}
{
  const { x, y, z, r, high } = BEACON;
  const at: Vec = [x, y, z];
  piece(turned([[r + 0.05, 0], [r + 0.052, 0.012], [r + 0.03, 0.022], [r + 0.022, 0.05], [r + 0.03, 0.056], [r + 0.03, 0.068], [0, 0.068]], 28), at, { skin: 'brass' });
  piece(turned([[r + 0.026, 0], [r + 0.03, 0.01], [r + 0.012, 0.026], [r * 0.6, 0.05], [0.02, 0.064], [0.016, 0.078], [0, 0.084]], 28), [x, y + 0.068 + high, z], { skin: 'brass' });
  // Four bars keep the glass in its place.
  for (const a of [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI)) {
    const [c, s] = [Math.cos(a) * (r + 0.014), Math.sin(a) * (r + 0.014)];
    piece(rod([c, 0.06, s], [c, 0.075 + high, s], 0.006, 6), at, { skin: 'brass' });
  }
}

/** The side of a wall's boxes that nobody in the hall sees, but the light does. */
function lookBack(out: Side): Side {
  return out === out.toUpperCase() ? (out.toLowerCase() as Side) : (out.toUpperCase() as Side);
}

/* The floor, the roof, and the wall behind the visitor, which nobody ever sees ----------------- */

box([HALL.west - 1, -0.1, HALL.north - 0.02], [HALL.east + 1, 0, HALL.south + 7], { sides: 'Y', fine: 7, skin: 'oak', tag: 'floor' });
box([HALL.west, HALL.top, HALL.north], [HALL.east, HALL.top + 0.1, HALL.south], { sides: 'y', fine: 5, tag: 'roof', skin: 'plaster', ghost: true });
box([HALL.west, 0, HALL.south], [HALL.east, HALL.top, HALL.south + 0.1], { sides: 'z', fine: 1, ghost: true, white: 0.35 });

/** Beams, so that the ceiling is made of coffers. They stop at the ring around the skylight. */
const CURB = OCULUS.r + 0.3;
const beam = 0.11;
for (let i = -5; i < 5; i++) {
  const x = (i + 0.5) * 1.6;
  const across = Math.abs(x - OCULUS.x) < CURB ? Math.sqrt(CURB ** 2 - (x - OCULUS.x) ** 2) : 0;
  for (const [a, b] of left(HALL.north, HALL.south, across ? [[OCULUS.z - across, OCULUS.z + across]] : []))
    box([x - beam, HALL.top - 0.26, a], [x + beam, HALL.top, b], { sides: 'xXy', fine: 3 });
}
for (let i = -7; i < 5; i++) {
  const z = OCULUS.z + (i + 0.5) * 1.6;
  if (z < HALL.north || z > HALL.south) continue;
  const across = Math.abs(z - OCULUS.z) < CURB ? Math.sqrt(CURB ** 2 - (z - OCULUS.z) ** 2) : 0;
  for (const [a, b] of left(HALL.west, HALL.east, across ? [[OCULUS.x - across, OCULUS.x + across]] : []))
    box([a, HALL.top - 0.22, z - beam], [b, HALL.top, z + beam], { sides: 'zZy', fine: 3 });
}
piece(turned([[OCULUS.r, 0.01], [OCULUS.r + 0.03, -0.04], [OCULUS.r + 0.06, -0.24], [OCULUS.r + 0.12, -0.32], [OCULUS.r + 0.24, -0.32], [CURB, -0.27], [CURB + 0.03, 0]], 72), [OCULUS.x, HALL.top, OCULUS.z]);
for (let i = 0; i < OCULUS.spokes; i++) {
  const a = (i / OCULUS.spokes) * Math.PI * 2;
  piece(rod([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * OCULUS.r, 0, Math.sin(a) * OCULUS.r], OCULUS.bar, 6), [OCULUS.x, HALL.top + 0.17, OCULUS.z], { skin: 'iron', tag: 'glazing' });
}
for (const r of [0.22, OCULUS.ring]) piece(ring(r, OCULUS.bar, 48, 6).rotateX(Math.PI / 2), [OCULUS.x, HALL.top + 0.17, OCULUS.z], { skin: 'iron', tag: 'glazing' });

/* The stairs ---------------------------------------------------------------------------------- */

export const STEPS = 15;
export const TREAD = 0.3;
const rise = LEVEL / STEPS;
const [west, east] = [inner.west, LANDING.east];
/** A rail on either side: the middle of each. The one to the west keeps clear of the gallery it goes up to. */
const HANDS = [west + 0.1, east - 0.06] as const;
for (let i = 0; i < STEPS; i++) {
  const from = LANDING.south + (STEPS - i) * TREAD;
  const up = (i + 1) * rise;
  box([west, 0, from - TREAD], [east, up - 0.03, from], { sides: 'XZ', fine: 4, along: 1 });
  // The lowest one ends behind the post in front of it.
  box([west, up - 0.03, from - TREAD], [east + (i ? 0.025 : -0.006), up, from + 0.025], { sides: 'XyYZ', fine: 6 });
  // The runner goes up the front of a step, and over it.
  box([west + 0.2, up - rise, from], [east - 0.2, up - 0.004, from + 0.012], { sides: 'xXZ', fine: 6, skin: 'carpet' });
  box([west + 0.2, up, from - TREAD], [east - 0.2, up + 0.01, from + 0.034], { sides: 'xXYZ', fine: 6, skin: 'carpet' });
  piece(rod([west + 0.17, up + 0.014, from - TREAD + 0.016], [east - 0.17, up + 0.014, from - TREAD + 0.016], 0.007, 6), [0, 0, 0], { skin: 'brass', along: 0 });
  for (const k of [0.25, 0.75]) {
    const z = from - TREAD * k;
    for (const x of HANDS) {
      balusters.push({ at: [x, up, z], spot: plan.spot([x + 0.06, up + 0.45, z], [1, 0, 0]) });
      box([x - 0.016, up, z - 0.016], [x + 0.016, up + 0.8, z + 0.016], { sides: '', ghost: true });
    }
  }
}
const foot = LANDING.south + STEPS * TREAD;
box([west, LEVEL - GALLERY.thick, LANDING.north], [east, LEVEL, LANDING.south], { sides: 'XyYzZ', fine: 4 });
box([west + 0.2, LEVEL, LANDING.north + 0.1], [east - 0.2, LEVEL + 0.01, LANDING.south], { sides: 'Y', fine: 5, skin: 'carpet' });
for (const x of HANDS) {
  newel([x, 0, foot + 0.09], 1.14);
  newel([x, LEVEL, LANDING.south - 0.06], GALLERY.edge + 0.04);
}
newel([east - 0.06, LEVEL, LANDING.north + 0.06], GALLERY.edge + 0.04);
{
  // The handrails follow the steps.
  const long = Math.hypot(STEPS * TREAD, LEVEL);
  const slope = Math.atan2(LEVEL, STEPS * TREAD);
  for (const x of HANDS) piece(new THREE.BoxGeometry(0.085, 0.055, long, 1, 1, 24).rotateX(slope), [x, LEVEL / 2 + 0.94 + rise / 2, (foot + LANDING.south) / 2], { along: 2 });
}
for (const [a, b, turned_] of [[[east - 0.1, LANDING.north], [east - 0.02, LANDING.south], 'xXyY'], [[west, LANDING.north + 0.02], [east, LANDING.north + 0.1], 'zZyY']] as const) {
  box([a[0], LEVEL + GALLERY.edge - 0.06, a[1]], [b[0], LEVEL + GALLERY.edge, b[1]], { sides: turned_, fine: 4 });
  box([a[0], LEVEL + 0.03, a[1]], [b[0], LEVEL + 0.08, b[1]], { sides: turned_, fine: 4 });
  const alongX = turned_.startsWith('z');
  const [from, to] = alongX ? [west, east - 0.12] : [LANDING.north + 0.12, LANDING.south - 0.12];
  const many = Math.round((to - from) / PITCH);
  for (let k = 0; k < many; k++) {
    const s = from + ((k + 0.5) * (to - from)) / many;
    const at: Vec = alongX ? [s, LEVEL + BALUSTER.from, LANDING.north + 0.06] : [east - 0.06, LEVEL + BALUSTER.from, s];
    balusters.push({ at, spot: plan.spot([at[0] + (alongX ? 0 : 0.03), at[1] + 0.4, at[2] + (alongX ? 0.03 : 0)], alongX ? [0, 0, 1] : [1, 0, 0]) });
  }
}

/* Furniture ----------------------------------------------------------------------------------- */

const LEG: [number, number][] = [[0.026, 0], [0.034, 0.02], [0.03, 0.05], [0.022, 0.09], [0.034, 0.2], [0.046, 0.33], [0.05, 0.43], [0.036, 0.49], [0.026, 0.5], [0.044, 0.52], [0.044, 0.55]];
const tableLeg = copies(() => turned(LEG, 14));
const chairLeg = copies(() => turned(LEG.map(([r, y]): [number, number] => [r * 0.6, y * 0.727]), 8));

export const TABLE = { x: 1.1, z: -2.2, top: 0.76, long: 3.6, wide: 1.3 } as const;
part(TABLE.x, TABLE.z, 0, [0, TABLE.top - 0.022, 0], [TABLE.long, 0.044, TABLE.wide], { sides: 'xXyYzZ', fine: 14, skin: 'panel' });
part(TABLE.x, TABLE.z, 0, [0, TABLE.top - 0.052, 0], [TABLE.long - 0.06, 0.016, TABLE.wide - 0.06], { sides: 'xXyzZ', fine: 5 });
part(TABLE.x, TABLE.z, 0, [0, TABLE.top + 0.0005, 0], [TABLE.long - 0.26, 0.001, TABLE.wide - 0.26], { sides: 'Y', fine: 14, skin: 'green' });
part(TABLE.x, TABLE.z, 0, [0, TABLE.top - 0.12, 0], [TABLE.long - 0.2, 0.12, TABLE.wide - 0.2], { sides: 'xXyzZ', fine: 6 });
for (const [dx, dz] of [-1, 0, 1].flatMap((i) => [-1, 1].map((k) => [i * (TABLE.long / 2 - 0.16), k * (TABLE.wide / 2 - 0.16)]))) {
  part(TABLE.x, TABLE.z, 0, [dx!, 0.625, dz!], [0.095, 0.15, 0.095], { sides: 'xXzZ' });
  part(TABLE.x, TABLE.z, 0, [dx!, 0.28, dz!], [0.05, 0.54, 0.05], { sides: '', ghost: true });
  piece(tableLeg(), [TABLE.x + dx!, 0, TABLE.z + dz!]);
}

/** The rug under it: the middle of it, and how large it is. */
export const RUG = { x: TABLE.x - 0.25, z: TABLE.z + 0.12, wide: 6.7, deep: 4.7 } as const;

/** A chair looking south, placed from the middle of the table. */
function chair(across: number, deep: number, turn: number): void {
  const x = TABLE.x + across;
  const z = TABLE.z + deep;
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(x, z, turn, d, size, { sides: 'xXyYzZ', fine: 9, ...more });
  put([0, 0.425, 0], [0.45, 0.05, 0.44]);
  put([0, 0.462, 0.005], [0.41, 0.034, 0.4], { skin: 'oxblood', sides: 'xXYzZ' });
  for (const dx of [-0.2, 0.2]) put([dx, 0.49, -0.21], [0.034, 0.98, 0.034], { fine: 6 });
  put([0, 0.93, -0.21], [0.37, 0.085, 0.024]);
  put([0, 0.62, -0.21], [0.37, 0.045, 0.02]);
  for (const dx of [-0.11, 0, 0.11]) put([dx, 0.765, -0.21], [0.05, 0.25, 0.012], { fine: 6 });
  for (const dx of [-0.19, 0.19]) piece(chairLeg(), [x + dx * Math.cos(turn) + 0.18 * Math.sin(turn), 0, z - dx * Math.sin(turn) + 0.18 * Math.cos(turn)]);
}
chair(-1.1, -1.05, 0);
chair(0, -1.05, 0);
chair(1.1, -1.05, -0.08);
chair(-2.3, 0.05, Math.PI / 2 + 0.06);
chair(1.15, 1.3, Math.PI + 0.42);

/** The low cabinet in the corner, and the television on it. */
export const SET = { x: 5.75, z: -6.55, turn: -0.5, stand: 0.52, wide: 1.06, high: 0.86, deep: 0.6 } as const;
{
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(SET.x, SET.z, SET.turn, d, size, { sides: 'xXyYzZ', fine: 8, ...more });
  put([0, SET.stand - 0.018, 0.1], [2.14, 0.036, 0.84], { fine: 12, skin: 'panel' });
  put([0, SET.stand / 2 + 0.03, 0.1], [2.06, SET.stand - 0.13, 0.76], { sides: 'xXyzZ' });
  put([0, 0.075, 0.1], [2.1, 0.05, 0.8], { sides: 'xXyYzZ' });
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    put([k * 0.505, 0.29, 0.483], [0.44, 0.3, 0.012], { sides: 'xXyYZ' });
    put([k * 0.505, 0.29, 0.492], [0.33, 0.19, 0.012], { sides: 'xXyYZ', skin: 'panel' });
    const [dx, dz] = [k * 0.505 + (k % 2 > 0 || k === -1.5 ? 0.185 : -0.185), 0.5];
    piece(ball(0.014, 10, 8), [SET.x + dx * Math.cos(SET.turn) + dz * Math.sin(SET.turn), 0.3, SET.z - dx * Math.sin(SET.turn) + dz * Math.cos(SET.turn)], { skin: 'brass' });
  }
  for (const dx of [-0.96, 0.96]) for (const dz of [-0.22, 0.42]) put([dx, 0.025, dz], [0.07, 0.05, 0.07], { sides: 'xXzZ', fine: 3 });
  put([0, SET.stand + SET.high / 2 + 0.03, 0], [SET.wide, SET.high, SET.deep], { sides: 'xXYzZ', ghost: true, white: 0.2 });
}

/** The armchair, for whoever stays longer. `seat` is how high the cushion is, and how far the middle of it is towards the front. */
export const ARMCHAIR = { x: 3.72, z: -5.35, turn: 0.62, seat: 0.473, deep: 0.05 } as const;
armchair(plan, ARMCHAIR, 'oxblood');

/** A globe on a stand, between the stairs and the shelves. The ball itself turns, so it is not part of the plan. */
export const GLOBE = { x: -4.55, y: 0.86, z: -6.3, r: 0.24 } as const;
{
  const { x, y, z, r } = GLOBE;
  for (const a of [0.4, 0.4 + (Math.PI * 2) / 3, 0.4 + (Math.PI * 4) / 3]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    piece(bent([[c * 0.27, 0.015, s * 0.27], [c * 0.2, 0.09, s * 0.2], [c * 0.07, 0.17, s * 0.07], [0, 0.2, 0]], 0.02, 12, 8), [x, 0, z]);
  }
  piece(turned([[0.02, 0.12], [0.04, 0.15], [0.05, 0.2], [0.03, 0.26], [0.022, 0.34], [0.034, 0.44], [0.024, 0.52], [0.016, 0.58]], 14), [x, 0, z]);
  piece(ring(r + 0.028, 0.009, 44, 8).rotateY(0.5), [x, y, z], { skin: 'brass' });
  piece(turned([[r + 0.03, 0], [r + 0.075, 0], [r + 0.08, 0.008], [r + 0.075, 0.016], [r + 0.03, 0.016], [r + 0.03, 0]], 40), [x, y - 0.008, z]);
  for (const a of [0, 1, 2, 3].map((k) => k * (Math.PI / 2) + 0.2)) piece(bent([[Math.cos(a) * (r + 0.05), 0, Math.sin(a) * (r + 0.05)], [Math.cos(a) * 0.2, -0.16, Math.sin(a) * 0.2], [0, -0.29, 0]], 0.011, 10, 6), [x, y, z]);
  box([x - 0.16, y - 0.16, z - 0.16], [x + 0.16, y + 0.16, z + 0.16], { sides: '', ghost: true, white: 0.4 });
}

/** A brass stand between the stairs and the globe. It holds the house rules, turned to whoever comes in. `y` is where the frame begins, which can move and is not part of the plan. */
export const NOTICE = { x: -5.6, y: 1.02, z: -7.35, turn: 0.26 } as const;
{
  const { x, y, z } = NOTICE;
  piece(turned([[0.001, 0], [0.165, 0], [0.172, 0.008], [0.166, 0.018], [0.14, 0.026], [0.1, 0.034], [0.05, 0.046], [0.03, 0.062], [0.022, 0.085], [0.028, 0.1], [0.018, 0.118], [0.0125, 0.16], [0.0125, 0.5], [0.019, 0.515], [0.023, 0.53], [0.019, 0.545], [0.0115, 0.56], [0.0115, y - 0.06], [0.018, y - 0.045], [0.021, y - 0.03], [0.012, y - 0.01], [0.008, y]], 28), [x, 0, z], { skin: 'brass' });
  box([x - 0.007, 0.1, z - 0.007], [x + 0.007, y, z + 0.007], { sides: '', ghost: true });
}

/** The ladder leans against the shelves next to the niche. */
{
  const [x, half] = [-2.17, 0.2];
  const [low, high]: [Vec, Vec] = [[0, 0, -8.18], [0, 2.52, -8.9]];
  for (const side of [-1, 1]) piece(rod([x + side * half, low[1], low[2]], [x + side * (half - 0.03), high[1], high[2]], 0.022, 8, 0.02, 10), [0, 0, 0], { skin: 'oak' });
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.7) / 8.4;
    const [y, z] = [low[1] + (high[1] - low[1]) * t, low[2] + (high[2] - low[2]) * t];
    piece(rod([x - half + 0.01, y, z], [x + half - 0.01, y, z], 0.015, 8), [0, 0, 0], { skin: 'oak', along: 0 });
  }
}

/* Lamps --------------------------------------------------------------------------------------- */

/** The reading lamps on the table. The first one is next to the pop-up book. */
export const LAMP = { x: TABLE.x + 1.2, z: TABLE.z + 0.2, y: TABLE.top + 0.37 } as const;
export const LAMPS = [LAMP, { ...LAMP, x: TABLE.x - 1.12, z: TABLE.z - 0.1 }] as const;
for (const { x, z, y } of LAMPS) {
  const top = TABLE.top;
  piece(turned([[0.1, 0], [0.102, 0.012], [0.088, 0.024], [0.03, 0.034], [0.018, 0.05], [0.013, 0.1], [0.02, 0.13], [0.012, 0.16], [0.011, 0.27]], 24), [x, top, z], { skin: 'brass' });
  piece(bent([[0, 0.26, 0], [0, 0.35, -0.02], [0, 0.42, 0.01], [0, y - top + 0.075, 0.03]], 0.008, 14, 8), [x, top, z], { skin: 'brass' });
  for (const side of [-1, 1]) piece(ball(0.011, 10, 8), [x + side * 0.155, y + 0.01, z + 0.03], { skin: 'brass' });
}

/** A brass light over the niche, the way paintings have one: the middle of its tube, and how far that reaches to each side. */
export const OVER = { x: HALL.west + (NICHE.from + NICHE.to) / 2, y: SHELF.foot + (NICHE.shelf + 2) * SHELF.pitch + 0.03, z: HALL.north + 0.27, half: 0.72 } as const;

/** Where the pop-up book lies, close enough to the lamp to read. */
export const SPOT = { x: TABLE.x + 0.12, z: TABLE.z - 0.04 } as const;

/** Two chandeliers, and the globes on them. */
export const CHANDELIERS = [-3.55, 3.55].map((x) => ({ x, y: 5.95, z: -1.8 }));
export const ARMS = 8;
export const REACH = 0.62;
const arm = copies(() => bent([[0.09, -0.06, 0], [0.26, -0.17, 0], [0.46, -0.13, 0], [REACH, 0, 0]], 0.011, 14, 6));
const saucer = copies(() => turned([[0.006, -0.01], [0.05, 0.004], [0.056, 0.02], [0.03, 0.03]], 12));
for (const { x, y, z } of CHANDELIERS) {
  piece(rod([0, 0.45, 0], [0, HALL.top - y - 0.26, 0], 0.012, 8, 0.012, 6), [x, y, z], { skin: 'brass' });
  piece(turned([[0, -0.3], [0.03, -0.285], [0.045, -0.25], [0.02, -0.21], [0.05, -0.17], [0.11, -0.11], [0.12, -0.05], [0.07, 0.01], [0.03, 0.06], [0.045, 0.14], [0.03, 0.24], [0.02, 0.34], [0.035, 0.4], [0.012, 0.46]], 24), [x, y, z], { skin: 'brass' });
  piece(turned([[0.02, -0.02], [0.09, -0.01], [0.1, 0.02], [0.03, 0.04]], 20), [x, HALL.top - 0.3, z], { skin: 'brass' });
  for (let i = 0; i < ARMS; i++) {
    const a = ((i + 0.5) / ARMS) * Math.PI * 2;
    piece(arm(), [x, y, z], { skin: 'brass', turn: -a });
    piece(saucer(), [x + Math.cos(a) * REACH, y, z + Math.sin(a) * REACH], { skin: 'brass' });
  }
}

/* Light --------------------------------------------------------------------------------------- */

/** Strips under each gallery, just inside its edge, and once more under the roof. */
const strips = Array.from({ length: LEVELS }, (_, level) => {
  const y = (level + 1) * LEVEL - (level === LEVELS - 1 ? 0.12 : GALLERY.thick + 0.06);
  const out = GALLERY.deep - 0.2;
  const slope = Math.SQRT1_2;
  return [
    { kind: 'strip', from: [HALL.west + out, y, HALL.north + out], along: 0, length: HALL.east - HALL.west - out * 2, face: [0, -slope, -slope] },
    { kind: 'strip', from: [HALL.west + out, y, HALL.north + out], along: 2, length: HALL.south - HALL.north - out, face: [-slope, -slope, 0] },
    { kind: 'strip', from: [HALL.east - out, y, HALL.north + out], along: 2, length: HALL.south - HALL.north - out, face: [slope, -slope, 0] },
  ] satisfies Source[];
}).flat();
const globes = CHANDELIERS.flatMap(({ x, y, z }) =>
  [0, 1, 2, 3].map((i): Source => ({ kind: 'globe', power: 0.7, at: [x + REACH * Math.cos((i + 0.5) * (Math.PI / 2)), y + 0.12, z + REACH * Math.sin((i + 0.5) * (Math.PI / 2))] })));

/** The screen of the television, a little in front of the set. */
const [cos, sin] = [Math.cos(SET.turn), Math.sin(SET.turn)];
const deep = SET.deep / 2 + 0.04;
const screen: Source = {
  kind: 'pane', points: [4, 4],
  at: [SET.x + sin * deep, SET.stand + 0.03 + SET.high * 0.56, SET.z + cos * deep],
  across: [cos * SET.wide * 0.86, 0, -sin * SET.wide * 0.86], up: [0, SET.high * 0.74, 0],
};

/** Where an owl can sit: right under its feet, and which way it faces from there. 0 is towards the visitor. */
const railing = LEVEL + GALLERY.edge;
export const PERCHES: { id: string; at: Vec; turn: number }[] = [
  { id: 'sign', at: [0.98, railing, inner.north - 0.045], turn: 0 },
  { id: 'clock', at: [0, CLOCK.y + 0.615, inner.north + CLOCK.out / 2], turn: 0 },
  { id: 'gallery', at: [inner.east + 0.045, railing, -4.6], turn: -Math.PI / 2 + 0.3 },
  { id: 'lamp', at: [LAMPS[1].x, LAMPS[1].y + 0.075, LAMPS[1].z + 0.03], turn: 0.2 },
  { id: 'stairs', at: [HANDS[1], 1.298, foot + 0.09], turn: 0.5 },
  { id: 'armchair', at: [ARMCHAIR.x - 0.375 * Math.sin(ARMCHAIR.turn), 1.065, ARMCHAIR.z - 0.375 * Math.cos(ARMCHAIR.turn)], turn: ARMCHAIR.turn - 0.3 },
  { id: 'globe', at: [GLOBE.x, GLOBE.y + GLOBE.r + 0.037, GLOBE.z], turn: 0.3 },
];

/** Low above the floor, where a cat is: so many columns from the west and rows from the north, and how far apart they are. */
export const GROUND = { x: -5.2, z: -8.2, y: 0.3, across: 2.48, down: 2.52, columns: 6, rows: 6 } as const;
/** The nearest place to `at` that has a bit of room around it. */
const clear = ([x, y, z]: Vec): Vec => {
  const free = (a: number, b: number) => !plan.boxes.some(({ at, size, turn }) => {
    if (at[1] - size[1] / 2 > 1 || at[1] + size[1] / 2 < 0.02) return false;
    const [dx, dz] = [a - at[0], b - at[2]];
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    return Math.abs(dx * c - dz * s) < size[0] / 2 + 0.25 && Math.abs(dx * s + dz * c) < size[2] / 2 + 0.25;
  });
  for (let i = 0; i < 400; i++) {
    const [far, a] = [0.06 * Math.sqrt(i), i * 2.4];
    if (free(x + far * Math.cos(a), z + far * Math.sin(a))) return [x + far * Math.cos(a), y, z + far * Math.sin(a)];
  }
  throw new Error(`There is no room at ${x}, ${z}`);
};

plan.finish({
  walls: HALL,
  holes: { roof: ([x, , z]) => (x - OCULUS.x) ** 2 + (z - OCULUS.z) ** 2 < OCULUS.r ** 2 },
  lights: [[{ kind: 'disc', at: [OCULUS.x, HALL.top + 0.05, OCULUS.z], r: OCULUS.r }], [...strips, ...globes], [
    ...LAMPS.map(({ x, y, z }): Source => ({ kind: 'shade', at: [x, y, z + 0.03] })),
    // Shining from a little further out than its tube is, it gets down to the books, and not only to the board next to it.
    { kind: 'strip', power: 3, from: [OVER.x - OVER.half, OVER.y + 0.08, OVER.z + 0.23], along: 0, length: OVER.half * 2, face: [0, -0.6, -0.8] },
  ], [screen]],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [2, 'all'], [3, 'all'], [1, 'bounced']],
  probes: () => ({
    ...Object.fromEntries(Object.entries(DOORS).map(([id, { x, y }]): [string, Vec] => [id, [x, y + 1.1, HALL.north + 0.35]])),
    set: [SET.x - 0.35, SET.stand + 0.5, SET.z + 0.75],
    lamp: [LAMP.x, LAMP.y - 0.1, LAMP.z + 0.35],
    over: [OVER.x, OVER.y - 0.12, OVER.z + 0.2],
    book: [SPOT.x, TABLE.top + 0.34, SPOT.z + 0.3],
    clock: [0, CLOCK.y, inner.north + 0.35],
    globe: [GLOBE.x, GLOBE.y + 0.1, GLOBE.z + 0.4],
    rules: [NOTICE.x + 0.08, NOTICE.y + 0.24, NOTICE.z + 0.3],
    air: [0.4, 4.2, -3.4],
    ...Object.fromEntries(PERCHES.map(({ id, at: [x, y, z], turn }): [string, Vec] => [`perch ${id}`, [x + 0.2 * Math.sin(turn), y + 0.2, z + 0.2 * Math.cos(turn)]])),
    ...Object.fromEntries(Array.from({ length: GROUND.columns * GROUND.rows }, (_, i): [string, Vec] =>
      [`ground ${i}`, clear([GROUND.x + (i % GROUND.columns) * GROUND.across, GROUND.y, GROUND.z + Math.floor(i / GROUND.columns) * GROUND.down])])),
  }),
});
