/** The plan of the music room. See `src/casa/plan.ts` for how plans work. Run `pnpm bake music` after changing it. */
import * as THREE from 'three';
import { armchair, from } from '../casa/furniture.ts';
import { DOOR, DOORS, WALL } from '../casa/house.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, inward, ring, rod, sawn, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';
import { dice } from '../lib/dice.ts';
import { PIVOT, PLATTER, REST } from './player/groove.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];
const ALL = 'xXyYzZ';

export const PARQUET: Skin = { colour: '#74523a', grain: 'straight', depth: 0.5, gloss: 0.6 };
const PLASTER: Skin = { colour: '#d8c9a9', grain: 'mottled', depth: 0.03, gloss: 0 };
/** What the walls are covered with. The browser weaves a pattern into it, see `patterns.ts`. */
export const SILK: Skin = { colour: '#445448', grain: 'leather', depth: 0.06, gloss: 0.06 };
export const VELVET: Skin = { colour: '#56191c', grain: 'leather', depth: 0.3, gloss: 0 };
const HIDE: Skin = { colour: '#653d29', grain: 'leather', depth: 0.42, gloss: 0.45 };
/** Sleeves nobody has put a record into yet. */
export const KRAFT: Skin = { colour: '#a98256', grain: 'mottled', depth: 0.1, gloss: 0 };
const EBONY: Skin = { colour: '#1d1411', grain: 'straight', depth: 0.1, gloss: 0.86 };
const IVORY: Skin = { colour: '#e8dcc0', grain: 'mottled', depth: 0.04, gloss: 0.45 };
/** Brushed metal, the colour of champagne. It is so finely brushed that it hardly mirrors anything. */
export const CHAMPAGNE: Skin = { colour: '#c9b48c', grain: 'straight', depth: 0.1, gloss: 0.42 };
export const SATIN: Skin = { colour: '#bd9550', grain: 'mottled', depth: 0.06, gloss: 0.62 };
export const CREAM: Skin = { colour: '#d9cba6', grain: 'mottled', depth: 0.05, gloss: 0.4 };
const CLAY: Skin = { colour: '#3d5a58', grain: 'mottled', depth: 0.3, gloss: 0.5 };
const LEAF: Skin = { colour: '#6d7350', grain: 'mottled', depth: 0.3, gloss: 0.05 };
const RUBBER: Skin = { colour: '#171313', grain: 'mottled', depth: 0.1, gloss: 0.12 };

/** The middle of the room is right behind its door. */
export const X = DOORS.music.x;
export const ROOM = { west: X - 4.9, east: X + 4.9, north: -22.4, south: WALL.back, top: 4.7 } as const;
const { west, east, north, south, top } = ROOM;

/** Three tall windows in the west, for the evening. */
export const WINDOW = { half: 0.62, sill: 0.52, top: 3.3, deep: 0.34, apart: 2.7 } as const;
export const WINDOWS = [-19.5, -16.8, -14.1] as const;
const inWindow = (z: number, y: number) => WINDOWS.some((c) => Math.abs(z - c) < WINDOW.half) && y > WINDOW.sill && y < WINDOW.top;
export const OPENINGS: Opening[] = [{ kind: 'window', at: [west, (WINDOW.sill + WINDOW.top) / 2, WINDOWS[1]], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, many: 3, apart: WINDOW.apart }];

/** Part of a circle over something `half` as wide to each side, so much higher in the middle than at its ends. */
const arched = (half: number, spring: number, rise: number) => {
  const r = (half ** 2 + rise ** 2) / (2 * rise);
  const y = spring + rise - r;
  return { half, spring, r, y, bend: Math.asin(half / r), at: (dx: number) => y + Math.sqrt(Math.max(0, r ** 2 - dx ** 2)) };
};
const arc = (r: number, bend: number, steps: number): [number, number][] => Array.from({ length: steps + 1 }, (_, i) => {
  const a = bend * (1 - (2 * i) / steps);
  return [Math.sin(a) * r, Math.cos(a) * r];
});
/** A band that follows a circle, as wide as `wide`. */
const band = (r: number, wide: number, bend: number, deep: number, steps: number, bevel = 0) => sawn([...arc(r, bend, steps), ...arc(r - wide, bend, steps).reverse()], deep, bevel);

/** Shelves for records along the wall in the north, with an alcove in the middle. */
export const SHELVES = { from: 1.86, to: 4.9, deep: 0.42, foot: 0.62, pitch: 0.365, rows: 7, bays: 4, shows: 3 } as const;
const FRONT = north + SHELVES.deep;
const BAY = (SHELVES.to - SHELVES.from) / SHELVES.bays;
/** The top of a row of shelves, which is where the next record would stand. */
export const rowAt = (k: number): number => SHELVES.foot + k * SHELVES.pitch;
const UNIT = rowAt(SHELVES.rows);
export const ALCOVE = arched(SHELVES.from, 2.52, 0.52);
/** One more window, in the alcove. It looks out over the town. */
export const NICHE = { ...arched(1.18, 2.3, 0.4), sill: 1.3, deep: 0.36 };
const inNiche = (dx: number, y: number) => Math.abs(dx) < NICHE.half && y > NICHE.sill && y < NICHE.at(dx);

/* The shell ----------------------------------------------------------------------------------- */

box([west - 0.2, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: PARQUET, tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 5, skin: SILK, tag: 'north' });
box([west - 0.02, 0, north], [west, top, south], { sides: 'X', fine: 5, skin: SILK, tag: 'west' });
box([east, 0, north], [east + 0.02, top, south], { sides: 'x', fine: 4, skin: SILK, tag: 'east' });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 3, skin: SILK, tag: 'south' });
box([west, top, north], [east, top + 0.06, south], { sides: 'y', fine: 4, skin: PLASTER, tag: 'ceiling' });

/** Beams, and stucco between them. */
export const BEAMS = [-12.75, -15.45, -18.15, -20.85] as const;
for (const z of BEAMS) {
  box([west, top - 0.2, z - 0.1], [east, top, z + 0.1], { sides: 'yzZ', fine: 4, skin: 'dark' });
  box([west, top - 0.225, z - 0.06], [east, top - 0.2, z + 0.06], { sides: 'yzZ', fine: 4 });
  for (const s of [-1, 1]) {
    const wall = s < 0 ? west : east;
    const block = sawn([[0, 0], [0.34, 0], [0.34, -0.05], [0.2, -0.09], [0.1, -0.2], [0.07, -0.34], [0, -0.38]], 0.16, 0.01);
    if (s > 0) block.rotateY(Math.PI);
    piece(block, [wall, top - 0.2, z], { skin: 'dark', along: 1 });
  }
}
{
  const ends = [north, ...[...BEAMS].reverse(), south];
  for (let i = 0; i + 1 < ends.length; i++) {
    const [a, b] = [ends[i]! + 0.3, ends[i + 1]! - 0.3];
    for (const k of [-1, 0, 1]) {
      const [c, d] = [X + k * 3.16 - 1.36, X + k * 3.16 + 1.36];
      for (const [p, q, sides] of [[[c, a], [d, a + 0.05], 'yzZ'], [[c, b - 0.05], [d, b], 'yzZ'], [[c, a], [c + 0.05, b], 'yxX'], [[d - 0.05, a], [d, b], 'yxX']] as const) box([p[0], top - 0.022, p[1]], [q[0], top, q[1]], { sides, fine: 3, skin: PLASTER });
    }
  }
}
// Where the walls meet the ceiling.
for (const [out, high] of [[0.09, 0.2], [0.17, 0.09]] as const) {
  const y = top - high;
  box([west, y, north], [east, top, north + out], { sides: 'yZ', fine: 4, skin: 'dark' });
  box([west, y, north], [west + out, top, south], { sides: 'yX', fine: 4, skin: 'dark' });
  box([east - out, y, north], [east, top, south], { sides: 'xy', fine: 4, skin: 'dark' });
  box([west, y, south - out], [east, top, south], { sides: 'yz', fine: 3, skin: 'dark' });
}

/** Panelling up to the height of a chair, on three sides. */
const RAIL = 0.98;
/** One piece of it along a wall. `lies` takes a box measured along the wall and out from it to where it is. */
const panelled = (a: number, b: number, lies: (from: Vec, to: Vec, facing: string, some: Partial<Some>) => void) => {
  lies([a, 0, 0], [b, RAIL, 0.022], 'F', { fine: 4, along: 1 });
  lies([a, 0, 0], [b, 0.17, 0.045], 'FY', { fine: 4, skin: 'dark' });
  lies([a, RAIL, 0], [b, RAIL + 0.045, 0.07], 'FyY', { fine: 5, skin: 'dark' });
  lies([a, RAIL - 0.055, 0], [b, RAIL, 0.04], 'Fy', { fine: 4, skin: 'dark' });
  const many = Math.max(1, Math.round((b - a) / 0.62));
  const wide = (b - a) / many;
  for (let i = 0; i < many; i++) {
    const [c, d] = [a + i * wide + 0.07, a + (i + 1) * wide - 0.07];
    lies([c, 0.25, 0], [d, RAIL - 0.13, 0.034], 'FABY', { fine: 5, skin: 'dark', along: 1 });
    lies([c + 0.05, 0.3, 0], [d - 0.05, RAIL - 0.18, 0.046], 'FABY', { fine: 5, skin: 'panel', along: 1 });
  }
};
/** Which sides of a box those are, for each of the walls: in front, and to both ends of it. */
const along = (wall: 'west' | 'east' | 'south') => (p: Vec, q: Vec, facing: string, some: Partial<Some>) => {
  const names = { west: ['X', 'z', 'Z'], east: ['x', 'z', 'Z'], south: ['z', 'x', 'X'] }[wall];
  const sides = facing.replace('F', names[0]!).replace('A', names[1]!).replace('B', names[2]!);
  const put = ([s, y, out]: Vec): Vec => (wall === 'west' ? [west + out, y, s] : wall === 'east' ? [east - out, y, s] : [s, y, south - out]);
  box(put(p), put(q), { sides, ...some });
};
{
  const { half } = WINDOW;
  const edges = [north, ...[...WINDOWS].flatMap((c) => [c - half - 0.12, c + half + 0.12]), south];
  for (let i = 0; i < edges.length; i += 2) panelled(edges[i]!, edges[i + 1]!, along('west'));
  panelled(north, south, along('east'));
  const [a, b] = [X - DOOR.wide / 2 - DOOR.frame, X + DOOR.wide / 2 + DOOR.frame];
  panelled(west, a, along('south'));
  panelled(b, east, along('south'));
  // The way back, shut.
  box([a, 0, south - 0.06], [b, DOOR.high + DOOR.frame, south], { sides: 'xXYz', fine: 4, skin: 'dark' });
  box([a + DOOR.frame, 0, south - 0.064], [b - DOOR.frame, DOOR.high, south - 0.06], { sides: 'z', fine: 4 });
}

/* The windows in the west --------------------------------------------------------------------- */

/** Heavy cloth on a rod, tied back in the middle. It hangs from `at`, falls `high`, and spreads along z, to where `way` says. */
const curtain = (at: Vec, wide: number, high: number, way: 1 | -1) => {
  const [folds, down] = [7, 14];
  const g = new THREE.PlaneGeometry(1, 1, folds * 6, down);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [p.getX(i) + 0.5, 0.5 - p.getY(i)];
    // Tied back to the wall at two thirds of the way down, and wider again below that.
    const tie = Math.exp(-(((v - 0.62) / 0.16) ** 2));
    const spread = 1 - 0.54 * tie - 0.1 * Math.max(0, v - 0.75);
    const deep = 0.036 * (0.55 + 0.6 * v) * (1 - 0.45 * tie);
    p.setXYZ(i, 0.055 + Math.sin(u * folds * Math.PI * 2 + v * 0.7) * deep + 0.03 * tie, -v * high, way * u * wide * spread);
  }
  if (way > 0) g.index!.array.forEach((_, i, all) => i % 3 === 0 && ([all[i], all[i + 1]] = [all[i + 1]!, all[i]!]));
  g.computeVertexNormals();
  piece(g, at, { skin: VELVET });
  // The cord that ties it.
  piece(ring(0.1, 0.009, 24, 6).rotateX(Math.PI / 2).scale(0.72, 1, 1.42).rotateX(way * 0.16).translate(0.09, -high * 0.62, way * 0.13), at, { skin: 'brass' });
};
for (const c of WINDOWS) {
  const { half, sill, top: high, deep } = WINDOW;
  const out = west - deep;
  for (const k of [-1, 1]) box([west - 0.001, sill, c + k * half], [out, high, c + k * (half + 0.03)], { sides: k < 0 ? 'Z' : 'z', fine: 5 });
  box([out, high, c - half], [west - 0.001, high + 0.03, c + half], { sides: 'y', fine: 5 });
  // A frame around it, and a seat in front of it.
  for (const k of [-1, 1]) box([west, sill, c + k * half], [west + 0.045, high + 0.02, c + k * (half + 0.12)], { sides: 'XzZ', fine: 5, skin: 'dark' });
  box([west, high, c - half - 0.12], [west + 0.05, high + 0.15, c + half + 0.12], { sides: 'XyYzZ', fine: 5, skin: 'dark' });
  box([west, high + 0.15, c - half - 0.17], [west + 0.1, high + 0.2, c + half + 0.17], { sides: 'XyYzZ', fine: 5 });
  box([out, sill - 0.04, c - half - 0.12], [west + 0.42, sill, c + half + 0.12], { sides: 'XyYzZ', fine: 6, skin: 'panel' });
  box([west, 0, c - half - 0.12], [west + 0.38, sill - 0.04, c + half + 0.12], { sides: 'XzZ', fine: 5 });
  for (const k of [-1, 1]) box([west + 0.38, 0.12, c + k * 0.05], [west + 0.392, sill - 0.1, c + k * (half + 0.06)], { sides: 'XyYzZ', fine: 5, skin: 'panel' });
  piece(cushion(0.36, 0.09, half * 2 + 0.1, 0.035, 3), [west + 0.2, sill + 0.045, c], { skin: VELVET, along: 2 });
  // The window itself.
  const x = out + 0.07;
  const bar = (z0: number, y0: number, z1: number, y1: number, thick: number) => box([x - thick / 2, y0, z0], [x + thick / 2, y1, z1], { sides: 'XyYzZ', fine: 4, tag: 'glazing' });
  for (const k of [-1, 1]) bar(c + k * half - (k > 0 ? 0.05 : 0), sill, c + k * half + (k > 0 ? 0 : 0.05), high, 0.05);
  bar(c - half, sill, c + half, sill + 0.07, 0.05);
  bar(c - half, high - 0.05, c + half, high, 0.05);
  bar(c - 0.035, sill, c + 0.035, high, 0.055);
  bar(c - half, high - 0.72, c + half, high - 0.66, 0.055);
  for (const k of [-0.5, 0.5]) bar(c + k * half - 0.011, sill, c + k * half + 0.011, high, 0.026);
  for (const y of [1.05, 1.57, 2.09]) bar(c - half, y - 0.011, c + half, y + 0.011, 0.026);
  // Curtains, on a brass rod with a knob at each end.
  const rail = high + 0.36;
  piece(rod([0, 0, -half - 0.62], [0, 0, half + 0.62], 0.014, 8, 0.014, 6), [west + 0.16, rail, c], { skin: 'brass', along: 2 });
  for (const k of [-1, 1]) {
    piece(ball(0.032, 12, 9), [west + 0.16, rail, c + k * (half + 0.64)], { skin: 'brass' });
    piece(rod([0, 0, 0], [0.16, 0, 0], 0.01, 6), [west, rail, c + k * (half + 0.3)], { skin: 'brass', along: 0 });
    curtain([west + 0.105, rail - 0.02, c + k * (half + 0.56)], 0.56, rail - 0.05, -k as 1 | -1);
    box([west + 0.135, 0.05, c + k * (half + 0.14)], [west + 0.18, rail - 0.05, c + k * (half + 0.5)], { sides: '', ghost: true, skin: VELVET });
  }
}

/* The wall in the north ------------------------------------------------------------------------ */

/** Small brass knobs, and where they find their light. */
export const knobs: { at: Vec; spot: number }[] = [];
const knob = (at: Vec) => knobs.push({ at, spot: plan.spot([at[0], at[1], at[2] + 0.02], [0, 0, 1]) });

/** Two doors next to each other, or a drawer, in front of a cabinet. */
const doors = (a: number, b: number, low: number, high: number, z: number, some: Partial<Some> = {}) => {
  const m = (a + b) / 2;
  for (const [c, d, k] of [[a + 0.012, m - 0.004, 1], [m + 0.004, b - 0.012, -1]] as const) {
    box([c, low, z], [d, high, z + 0.018], { sides: 'xXyYZ', fine: 6, along: 1, ...some });
    box([c + 0.055, low + 0.06, z + 0.018], [d - 0.055, high - 0.06, z + 0.027], { sides: 'xXyYZ', fine: 6, skin: 'panel', along: 1 });
    knob([k > 0 ? d - 0.028 : c + 0.028, (low + high) / 2, z + 0.018]);
  }
};

/** Records shown from the front, the way a shop does it: where the lower edge of each of them stands. They lean back. */
export const SHOWN: { at: Vec; spot: number }[] = [];
export const SLEEVE = 0.315;
export const LEAN = 0.13;
/** Lamps over them, as long as the shelf. */
export const BARS: { from: Vec; long: number; face: Vec; power: number }[] = [];

const slope = Math.SQRT1_2;
const random = dice(33);
for (const s of [-1, 1]) {
  const [a, b] = [X + s * SHELVES.from, X + s * SHELVES.to].sort((p, q) => p - q) as [number, number];
  box([a, 0, north], [b, UNIT, north + 0.02], { sides: 'Z', fine: 4, skin: 'dark', along: 1 });
  // Cupboards down below. They come out a bit further than the shelves.
  box([a, 0, north], [b, 0.09, FRONT + 0.03], { sides: 'xXZ', fine: 4, skin: 'dark' });
  box([a, 0.09, north], [b, SHELVES.foot - 0.04, FRONT + 0.06], { sides: 'xXZ', fine: 5 });
  box([a - 0.01, SHELVES.foot - 0.04, north], [b + 0.01, SHELVES.foot, FRONT + 0.1], { sides: 'xXyYZ', fine: 6 });
  for (let i = 0; i < SHELVES.bays; i++) doors(a + i * BAY + 0.01, a + (i + 1) * BAY - 0.01, 0.12, SHELVES.foot - 0.07, FRONT + 0.06);
  for (let i = 0; i <= SHELVES.bays; i++) {
    const x = a + i * BAY;
    box([Math.max(a, x - 0.018), SHELVES.foot, north], [Math.min(b, x + 0.018), UNIT, FRONT], { sides: 'xXZ', fine: 5, along: 1 });
  }
  for (let k = 1; k <= SHELVES.rows; k++) box([a, rowAt(k) - 0.022, north], [b, rowAt(k), FRONT - 0.004], { sides: 'yYZ', fine: 6 });

  for (let i = 0; i < SHELVES.bays; i++) {
    const [l, r] = [a + i * BAY + 0.022, a + (i + 1) * BAY - 0.022];
    for (let k = 0; k < SHELVES.rows; k++) {
      const y = rowAt(k);
      if (k === SHELVES.shows) {
        for (const t of [0.25, 0.75]) {
          const x = l + (r - l) * t;
          const at: Vec = [x, y, FRONT - 0.05];
          SHOWN.push({ at, spot: plan.spot([x, y + SLEEVE * 0.5, FRONT - 0.06], [0, 0.12, 0.99]) });
          box([x - SLEEVE / 2, y, FRONT - 0.1], [x + SLEEVE / 2, y + SLEEVE, FRONT - 0.075], { sides: '', ghost: true, skin: KRAFT });
        }
        // So that none of them slips off.
        box([l, y, FRONT - 0.03], [r, y + 0.022, FRONT - 0.018], { sides: 'yYzZ', fine: 6, skin: 'brass' });
        continue;
      }
      // Everything else stands with its back to the room. Some of the shelves are not full.
      const full = l + (r - l) * (random() < 0.3 ? 0.55 + random() * 0.3 : 0.94 + random() * 0.055);
      let x = l + 0.002;
      while (x < full - 0.04) {
        const wide = Math.min(full - x, 0.12 + random() * 0.34);
        const z = FRONT - 0.03 - random() * 0.02;
        box([x, y, z - SLEEVE], [x + wide, y + SLEEVE - random() * 0.004, z], { sides: 'xXYZ', fine: 7, skin: KRAFT, along: 1, tag: 'sleeves' });
        x += wide + (random() < 0.4 ? 0.004 + random() * 0.02 : 0.0015);
      }
    }
  }
  const long = b - a - 0.3;
  BARS.push({ from: [a + 0.15, rowAt(SHELVES.shows + 1) - 0.012, FRONT + 0.1], long, face: [0, -slope, -slope], power: 0.55 });
  for (const t of [0.06, 0.35, 0.65, 0.94]) piece(bent([[0, 0, -0.105], [0, 0.03, -0.06], [0, 0.028, -0.01], [0, 0.012, 0]], 0.0045, 8, 6), [a + 0.15 + long * t, rowAt(SHELVES.shows + 1) - 0.012, FRONT + 0.1], { skin: 'brass' });
}
/** Above them, all the way across, and over the alcove. */
box([west, UNIT, north], [east, UNIT + 0.13, FRONT + 0.012], { sides: 'yZ', fine: 5 });
box([west, UNIT + 0.13, north], [east, UNIT + 0.19, FRONT + 0.07], { sides: 'yZ', fine: 5, skin: 'dark' });
box([west, UNIT + 0.19, north], [east, UNIT + 0.24, FRONT + 0.13], { sides: 'yYZ', fine: 5 });
export const TOP = UNIT + 0.24;
box([X - SHELVES.from, ALCOVE.spring - 0.02, FRONT - 0.02], [X + SHELVES.from, UNIT, FRONT + 0.004], { sides: 'Z', fine: 8, skin: 'panel', tag: 'arch', along: 0 });
piece(inward(new THREE.CylinderGeometry(ALCOVE.r, ALCOVE.r, SHELVES.deep, 28, 3, true, -ALCOVE.bend, ALCOVE.bend * 2).rotateX(-Math.PI / 2)), [X, ALCOVE.y, north + SHELVES.deep / 2], { skin: 'panel', along: 2 });
piece(band(ALCOVE.r + 0.09, 0.09, ALCOVE.bend * 1.0, 0.03, 32), [X, ALCOVE.y, FRONT + 0.018], { skin: 'dark', along: 0 });
piece(band(ALCOVE.r + 0.115, 0.03, ALCOVE.bend * 1.0, 0.05, 32), [X, ALCOVE.y, FRONT + 0.02], { along: 0 });
piece(sawn([[-0.085, 0.24], [0.085, 0.24], [0.055, -0.06], [-0.055, -0.06]], 0.075, 0.008), [X, ALCOVE.at(0), FRONT + 0.03], { skin: 'panel' });
for (const s of [-1, 1]) {
  // A flat column on either side of the alcove.
  const [c, d] = [X + s * (SHELVES.from - 0.02), X + s * (SHELVES.from + 0.13)];
  box([c, 0, FRONT - 0.42], [d, UNIT, FRONT + 0.03], { sides: 'xXZ', fine: 5, along: 1 });
  for (const t of [0.3, 0.5, 0.7]) box([c + (d - c) * t - 0.007, 0.9, FRONT + 0.03], [c + (d - c) * t + 0.007, ALCOVE.spring - 0.18, FRONT + 0.036], { sides: 'xXyYZ', fine: 4, skin: 'panel', along: 1 });
  for (const [y0, y1, more] of [[0, 0.16, 0.022], [0.16, 0.2, 0.012], [ALCOVE.spring - 0.09, ALCOVE.spring - 0.045, 0.014], [ALCOVE.spring - 0.045, ALCOVE.spring + 0.02, 0.03]] as const) box([c - s * more, y0, FRONT - 0.42], [d + s * more, y1, FRONT + 0.03 + more], { sides: 'xXyYZ', fine: 5, skin: 'dark' });
}
/** The back of the alcove is made of narrow boards, with a window in them. */
box([X - SHELVES.from, 0, north], [X + SHELVES.from, ALCOVE.at(0), north + 0.02], { sides: 'Z', fine: 9, along: 1, tag: 'boards' });
{
  const { half, sill, spring, deep, r, y, bend } = NICHE;
  const face = north + 0.02;
  const out = north - deep;
  for (const s of [-1, 1]) box([X + s * half, sill, out], [X + s * (half + 0.03), spring, face], { sides: s < 0 ? 'X' : 'x', fine: 6 });
  piece(inward(new THREE.CylinderGeometry(r, r, deep + 0.018, 20, 2, true, -bend, bend * 2).rotateX(-Math.PI / 2)), [X, y, (out + face) / 2], { along: 2 });
  box([X - half - 0.16, sill - 0.045, out], [X + half + 0.16, sill, face + 0.1], { sides: 'xXyYZ', fine: 8, skin: 'panel' });
  box([X - half - 0.11, sill - 0.12, face], [X + half + 0.11, sill - 0.045, face + 0.03], { sides: 'xXyZ', fine: 6, skin: 'dark' });
  for (const s of [-1, 1]) box([X + s * half, sill, face], [X + s * (half + 0.1), spring + 0.02, face + 0.034], { sides: 'xXZ', fine: 6, skin: 'dark', along: 1 });
  piece(band(r + 0.1, 0.1, bend * 1.05, 0.034, 24), [X, y, face + 0.017], { skin: 'dark', along: 0 });
  const z = out + 0.07;
  const bar = (x0: number, y0: number, x1: number, y1: number, thick: number) => box([X + x0, y0, z - thick / 2], [X + x1, y1, z + thick / 2], { sides: 'xXyYZ', fine: 5, tag: 'glazing' });
  for (const s of [-1, 1]) bar(s * half - (s > 0 ? 0.05 : 0), sill, s * half + (s > 0 ? 0 : 0.05), spring + 0.02, 0.05);
  bar(-half, sill, half, sill + 0.06, 0.05);
  piece(band(r, 0.05, bend * 0.99, 0.05, 24), [X, y, z], { along: 0, tag: 'glazing' });
  for (const t of [-1 / 3, 1 / 3]) bar(t * half - 0.026, sill, t * half + 0.026, NICHE.at(t * half) - 0.02, 0.05);
  for (const t of [-2 / 3, 0, 2 / 3]) bar(t * half - 0.01, sill, t * half + 0.01, NICHE.at(t * half) - 0.02, 0.026);
  for (const k of [1, 2, 3]) bar(-half, sill + k * 0.334 - 0.01, half, sill + k * 0.334 + 0.01, 0.026);
}

export const CLOCK = { x: X, y: 4.06, r: 0.25 } as const;
box([X - 0.33, CLOCK.y - 0.31, north], [X + 0.33, CLOCK.y + 0.31, north + 0.03], { sides: 'xXyYZ', fine: 7, skin: 'dark' });

/* The sideboard, and what stands on it --------------------------------------------------------- */

export const SIDEBOARD = { top: 0.8, half: 1.38, back: north + 0.05, front: north + 0.74 } as const;
{
  const { top: high, half, back, front } = SIDEBOARD;
  box([X - half, high - 0.035, back - 0.01], [X + half, high, front], { sides: 'xXyYZ', fine: 20, skin: 'panel' });
  box([X - half + 0.03, 0.17, back], [X + half - 0.03, high - 0.035, front - 0.045], { sides: 'xXyZ', fine: 5, skin: 'dark' });
  for (const s of [-1, 1]) {
    for (const [c, d] of [[0.5, 0.92], [0.92, 1.34]] as const) {
      const [p, q] = [X + s * c, X + s * d].sort((m, n) => m - n) as [number, number];
      const z = front - 0.045;
      box([p + 0.008, 0.19, z], [q - 0.008, high - 0.055, z + 0.02], { sides: 'xXyYZ', fine: 8, along: 1 });
      box([p + 0.06, 0.245, z + 0.02], [q - 0.06, high - 0.11, z + 0.029], { sides: 'xXyYZ', fine: 8, skin: 'panel', along: 1 });
      knob([c < 0.7 === s > 0 ? q - 0.032 : p + 0.032, 0.5, z + 0.02]);
    }
    for (const dz of [0.09, 0.6]) for (const dx of [0.24, 1.24]) piece(turned([[0.014, 0], [0.018, 0.012], [0.03, 0.13], [0.034, 0.17]], 12), [X + s * dx, 0, back + dz]);
  }
  for (const [low, up] of [[0.19, 0.375], [0.385, 0.56], [0.57, high - 0.055]] as const) {
    const z = front - 0.045;
    box([X - 0.488, low, z], [X + 0.488, up, z + 0.02], { sides: 'xXyYZ', fine: 8 });
    box([X - 0.45, low + 0.035, z + 0.02], [X + 0.45, up - 0.035, z + 0.027], { sides: 'xXyYZ', fine: 8, skin: 'panel' });
    for (const s of [-1, 1]) knob([X + s * 0.3, (low + up) / 2, z + 0.027]);
  }
}

/** The record player: the middle of it, and how high its feet stand. Everything that moves on it is in `player/`. */
export const PLAYER = { x: X, y: SIDEBOARD.top, z: north + 0.505, wide: 0.47, deep: 0.37, high: 0.092 } as const;
/** The top of its deck. */
export const DECK = PLAYER.y + PLAYER.high + 0.0012;
/** Where the lamp stands that makes the dots on the platter stand still, from the middle of the player. */
export const STROBE = { x: -0.206, z: 0.094 } as const;
{
  const { x, y, z, wide, deep, high } = PLAYER;
  for (const dx of [-0.19, 0.19]) for (const dz of [-0.14, 0.14]) piece(turned([[0.016, 0], [0.018, 0.003], [0.018, 0.012], [0.014, 0.017]], 14), [x + dx, y, z + dz], { skin: 'brass' });
  // A frame of walnut with round corners, and a deck of enamelled metal let into it.
  piece(cushion(wide, high - 0.017, deep, 0.009, 3), [x, y + 0.017 + (high - 0.017) / 2 - 0.0005, z], { along: 0 });
  box([x - wide / 2 + 0.012, y + high - 0.003, z - deep / 2 + 0.012], [x + wide / 2 - 0.012, DECK, z + deep / 2 - 0.012], { sides: 'xXYzZ', fine: 80, skin: CREAM, tag: 'deck' });
  box([x - wide / 2, y + 0.017, z - deep / 2], [x + wide / 2, y + high - 0.006, z + deep / 2], { sides: '', ghost: true });
  // As far as the light is concerned, the platter is four boxes, and there is an arm next to it.
  for (let k = 0; k < 4; k++) part(x + PLATTER.x, z + PLATTER.z, (k * Math.PI) / 4, [0, y + high + 0.012, 0], [0.288, 0.012, 0.119], { sides: '', ghost: true, white: 0.2 });
  const pivot: Vec = [x + PIVOT.x, DECK, z + PIVOT.z];
  box([pivot[0] - 0.022, DECK, pivot[2] - 0.022], [pivot[0] + 0.022, DECK + 0.022, pivot[2] + 0.022], { sides: '', ghost: true, white: 0.4 });
  // What the arm turns on, what it rests on, and a small lift for it.
  piece(turned([[0.0285, 0], [0.029, 0.002], [0.029, 0.006], [0.0275, 0.0078], [0.0205, 0.0085], [0.02, 0.0095], [0.02, 0.019], [0.0188, 0.0205], [0.012, 0.021], [0, 0.021]], 32), pivot, { skin: 'steel' });
  const at = (long: number, side: number): [number, number] => [pivot[0] - Math.sin(REST) * long + Math.cos(REST) * side, pivot[2] + Math.cos(REST) * long + Math.sin(REST) * side];
  const [rx, rz] = at(0.072, 0.0115);
  piece(turned([[0.0062, 0], [0.0062, 0.0015], [0.0036, 0.0025], [0.0034, 0.036], [0.0024, 0.0385], [0, 0.0388]], 14), [rx, DECK, rz], { skin: 'steel' });
  piece(bent([[0, 0.0265, 0], [-0.0065, 0.0262, 0], [-0.0125, 0.0264, 0], [-0.0172, 0.0275, 0], [-0.0186, 0.0315, 0]], 0.0014, 12, 6), [rx, DECK, rz], { skin: 'steel' });
  // The lamp for the dots on the platter, and something for records with a large hole.
  piece(turned([[0.0092, 0], [0.0092, 0.0035], [0.0078, 0.0045], [0.0078, 0.0165], [0.0068, 0.019], [0.003, 0.0202], [0, 0.0203]], 22), [x + STROBE.x, DECK, z + STROBE.z], { skin: 'steel' });
  piece(turned([[0.0191, 0], [0.0191, 0.0095], [0.018, 0.0108], [0.0075, 0.0118], [0.0044, 0.0114], [0.0038, 0.004]], 32), [x - 0.196, DECK, z - 0.143], { skin: 'brass' });
}

/** The amplifier stands behind it on a bridge, so that its front can be seen over the player. */
export const AMP = { x: X, y: SIDEBOARD.top + 0.146, z: north + 0.3, wide: 0.45, high: 0.15, deep: 0.25 } as const;
{
  const { x, y, z, wide, high, deep } = AMP;
  const low = SIDEBOARD.top;
  box([x - 0.27, y - 0.026, z - deep - 0.005], [x + 0.27, y - 0.006, z + 0.012], { sides: ALL, fine: 14 });
  for (const s of [-1, 1]) box([x + s * 0.27, low, z - deep], [x + s * 0.25, y - 0.026, z + 0.008], { sides: 'xXZ', fine: 14, along: 1 });
  box([x - 0.25, low, z - deep], [x + 0.25, y - 0.026, z - deep + 0.01], { sides: 'Z', fine: 10, skin: 'dark' });
  box([x - wide / 2, y, z - deep], [x + wide / 2, y + high, z], { sides: 'xXYz', fine: 18 });
  box([x - wide / 2, y, z - deep], [x + wide / 2, y + high, z - 0.002], { sides: '', ghost: true });
  box([x - wide / 2 + 0.013, y + 0.013, z - 0.006], [x + wide / 2 - 0.013, y + high - 0.013, z], { sides: 'Z', fine: 24, skin: CHAMPAGNE, along: 0, tag: 'front' });
  for (const s of [-1, 1]) box([x + s * wide / 2, y, z - 0.004], [x + s * (wide / 2 - 0.014), y + high, z + 0.006], { sides: 'xXyYZ', fine: 14, along: 1 });
  for (const [p, q] of [[y, y + 0.014], [y + high - 0.014, y + high]] as const) box([x - wide / 2, p, z - 0.004], [x + wide / 2, q, z + 0.006], { sides: 'yYZ', fine: 14 });
  // Slots for the air on top of it. It gets warm in there.
  for (let i = 0; i < 9; i++) box([x - 0.13, y + high, z - 0.06 - i * 0.015], [x + 0.13, y + high + 0.0006, z - 0.054 - i * 0.015], { sides: 'Y', fine: 12, skin: 'dark' });
}

/** A lamp for all of it, under the window. Records look best with some light from behind. */
export const LAMP: Vec = [X, 1.232, north + 0.37];
{
  const long = 0.46;
  BARS.push({ from: [LAMP[0] - long / 2, LAMP[1], LAMP[2]], long, face: [0, -1, 0], power: 0.4 });
  for (const s of [-1, 1]) piece(bent([[0, 0.008, -0.33], [0, 0.03, -0.22], [0, 0.032, -0.07], [0, 0.01, 0]], 0.0042, 14, 8), [LAMP[0] + s * 0.17, LAMP[1], LAMP[2]], { skin: 'brass' });
}

/** The sleeve of whatever is on stands next to it: the middle of its lower edge. */
export const EASEL = { x: X - 0.462, y: SIDEBOARD.top + 0.024, z: north + 0.44, turn: 0.2, lean: 0.24 } as const;
{
  const { x, z, turn } = EASEL;
  const at = from(EASEL);
  part(x, z, turn, [0, SIDEBOARD.top + 0.011, 0.0], [0.24, 0.022, 0.1], { sides: ALL, fine: 14 });
  part(x, z, turn, [0, SIDEBOARD.top + 0.03, 0.044], [0.24, 0.016, 0.008], { sides: ALL, fine: 14 });
  for (const s of [-1, 1]) piece(rod([0, 0, 0], [0, 0.26, -0.26 * Math.tan(EASEL.lean)], 0.0055, 8), at(s * 0.08, SIDEBOARD.top + 0.02, -0.0185), { turn });
  part(x, z, turn, [0, SIDEBOARD.top + 0.18, -0.02], [0.3, 0.29, 0.016], { sides: '', ghost: true, white: 0.4 });
}

/** A lamp at the other end, and a metronome that nobody has wound up. */
export const TABLE_LAMP: Vec = [X + 1.06, SIDEBOARD.top + 0.375, north + 0.36];
piece(turned([[0.062, 0], [0.064, 0.008], [0.056, 0.016], [0.02, 0.026], [0.014, 0.044], [0.03, 0.074], [0.044, 0.112], [0.04, 0.15], [0.018, 0.182], [0.01, 0.2], [0.0085, 0.3]], 22), [TABLE_LAMP[0], SIDEBOARD.top, TABLE_LAMP[2]], { skin: 'brass' });
{
  const [x, z, turn] = [X + 0.66, north + 0.4, -0.3];
  const at = from({ x, z, turn });
  const [low, high, up] = [0.056, 0.026, 0.215];
  const g = new THREE.CylinderGeometry(high * Math.SQRT2, low * Math.SQRT2, up, 4, 6).rotateY(Math.PI / 4).toNonIndexed();
  g.setIndex(Array.from({ length: g.attributes.position!.count }, (_, i) => i));
  g.computeVertexNormals();
  piece(g.translate(0, up / 2 + 0.012, 0), [x, SIDEBOARD.top, z], { skin: 'panel', turn });
  part(x, z, turn, [0, SIDEBOARD.top + 0.006, 0], [0.128, 0.012, 0.128], { sides: ALL, fine: 18 });
  const tip = Math.atan2(low - high, up);
  piece(new THREE.BoxGeometry(0.036, 0.15, 0.002).rotateX(-tip), at(0, SIDEBOARD.top + 0.13, 0.0425), { skin: CREAM, turn });
  piece(rod([0, -0.07, 0.003], [0.012, 0.1, 0.003], 0.0014, 5).rotateX(-tip), at(0, SIDEBOARD.top + 0.13, 0.0425), { skin: 'steel', turn });
  piece(new THREE.BoxGeometry(0.015, 0.012, 0.005).translate(0.006, 0.02, 0.004).rotateX(-tip), at(0, SIDEBOARD.top + 0.13, 0.0425), { skin: 'brass', turn });
  part(x, z, turn, [0, SIDEBOARD.top + 0.11, 0], [0.085, 0.2, 0.085], { sides: '', ghost: true });
}
/** Dry branches in a pot, at the end on the left. */
{
  const at: Vec = [X - 1.08, SIDEBOARD.top, north + 0.36];
  piece(turned([[0.036, 0], [0.04, 0.004], [0.066, 0.05], [0.074, 0.1], [0.062, 0.15], [0.03, 0.186], [0.026, 0.205], [0.034, 0.222], [0.03, 0.222], [0.022, 0.205]], 24), at, { skin: CLAY });
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + 0.3;
    const [out, up] = [0.07 + random() * 0.1, 0.34 + random() * 0.16];
    const line: Vec[] = [[0, 0.18, 0], [Math.cos(a) * out * 0.35, 0.18 + up * 0.5, Math.sin(a) * out * 0.3], [Math.cos(a) * out, 0.18 + up, Math.sin(a) * out * 0.7]];
    piece(bent(line, 0.0022, 8, 5), at, { skin: 'dark' });
    for (let k = 0; k < 7; k++) {
      const t = 0.3 + k * 0.11;
      const [p, q] = t < 0.5 ? [line[0]!, line[1]!] : [line[1]!, line[2]!];
      const u = (t % 0.5) * 2;
      const side = k % 2 ? 1 : -1;
      piece(ball(0.014, 7, 5).scale(1, 0.35, 0.7).rotateZ(side * 0.6), p.map((v, n) => at[n]! + v + (q[n]! - v) * u + (n === 0 ? side * 0.014 : 0)) as Vec, { skin: LEAF });
    }
  }
}

/** Two loudspeakers, turned to where people sit. */
export const SPEAKERS = [-1, 1].map((s) => ({ x: X + s * 2.36, z: FRONT + 0.36, turn: -s * 0.24 }));
export const SPEAKER = { wide: 0.44, deep: 0.38, foot: 0.05, high: 1.02 } as const;
for (const where of SPEAKERS) {
  const { x, z, turn } = where;
  const { wide, deep, foot, high } = SPEAKER;
  const at = from(where);
  const face = deep / 2;
  part(x, z, turn, [0, foot / 2, -0.01], [wide - 0.05, foot, deep - 0.05], { sides: 'xXzZ', skin: 'dark' });
  part(x, z, turn, [0, (foot + high) / 2, -0.008], [wide, high - foot, deep - 0.016], { sides: 'xXYz', fine: 9, along: 1 });
  part(x, z, turn, [0, (foot + high) / 2, 0], [wide - 0.05, high - foot - 0.05, deep - 0.03], { sides: 'Z', fine: 16, skin: 'dark', along: 1 });
  for (const s of [-1, 1]) {
    part(x, z, turn, [s * (wide / 2 - 0.0125), (foot + high) / 2, face - 0.01], [0.025, high - foot, 0.02], { sides: 'xXZ', fine: 9, along: 1 });
    part(x, z, turn, [0, (foot + high) / 2 + s * ((high - foot) / 2 - 0.0125), face - 0.01], [wide, 0.025, 0.02], { sides: 'yYZ', fine: 9 });
  }
  // A large one for the low notes, one for voices, and a small one for the bells.
  for (const [y, r] of [[0.32, 0.158], [0.635, 0.088], [0.83, 0.05]] as const) {
    const cone = (shape: THREE.BufferGeometry, skin: Some['skin']) => piece(shape.rotateX(Math.PI / 2), at(0, y, face - 0.014), { skin, turn });
    cone(turned([[r, 0], [r * 1.005, 0.007], [r * 0.94, 0.009], [r * 0.9, 0.004]], 40), 'brass');
    cone(turned([[r * 0.9, 0.004], [r * 0.84, 0.008], [r * 0.78, 0.002]], 40), RUBBER);
    cone(turned([[r * 0.78, 0.002], [r * 0.5, -0.05 * (r / 0.158)], [r * 0.3, -0.078 * (r / 0.158)]], 40), r > 0.06 ? CREAM : RUBBER);
    cone(turned([[r * 0.32, -0.074 * (r / 0.158)], [r * 0.24, -0.054 * (r / 0.158)], [r * 0.12, -0.044 * (r / 0.158)], [0, -0.041 * (r / 0.158)]], 28), r > 0.06 ? RUBBER : 'brass');
  }
  part(x, z, turn, [0, foot + 0.045, face - 0.013], [0.07, 0.016, 0.004], { sides: 'xXyYZ', fine: 24, skin: 'brass' });
  part(x, z, turn, [0, (foot + high) / 2, 0], [wide - 0.03, high - foot - 0.02, deep - 0.06], { sides: '', ghost: true });
}

/* Records to look through ---------------------------------------------------------------------- */

/** A bench with three crates on it. The one in the middle is for looking through, the others still have room. */
export const CRATES = { x: X - 3.02, z: north + 2.5, turn: 0.46, top: 0.47 } as const;
/** From the middle of the bench to each crate, and how large they are inside. */
export const CRATE = { apart: 0.47, wide: 0.345, deep: 0.42, high: 0.27, front: 0.15, thick: 0.013 } as const;
/** Sleeves without anything in them, in the crates on both sides: where the lower edge of each stands, and how far back it leans. */
export const LOOSE: { at: Vec; turn: number; lean: number; spot: number }[] = [];
{
  const { x, z, turn, top: high } = CRATES;
  const at = from(CRATES);
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(x, z, turn, d, size, { sides: ALL, fine: 9, ...more });
  put([0, high - 0.0175, 0], [1.56, 0.035, 0.5], { fine: 14, skin: 'bench' });
  put([0, high - 0.075, 0], [1.4, 0.08, 0.38], { sides: 'xXyzZ', skin: 'bench' });
  put([0, 0.14, 0], [1.3, 0.024, 0.34], { skin: 'bench' });
  for (const dx of [-0.66, 0.66]) for (const dz of [-0.17, 0.17]) put([dx, (high - 0.035) / 2, dz], [0.055, high - 0.035, 0.055], { sides: 'xXzZ', skin: 'bench', along: 1 });
  // Whatever did not fit on top: a suitcase, and a box for the small ones.
  put([-0.32, 0.245, 0.0], [0.56, 0.18, 0.31], { skin: 'oxblood' });
  for (const dx of [-0.5, -0.14]) put([dx, 0.245, 0.0], [0.022, 0.184, 0.314], { skin: HIDE });
  put([0.33, 0.235, 0.01], [0.34, 0.16, 0.27], { skin: 'green' });
  put([0.33, 0.32, 0.01], [0.35, 0.02, 0.28], { sides: 'xXyYzZ', skin: 'dark' });
  const { apart, wide, deep, high: up, front, thick } = CRATE;
  for (const k of [-1, 0, 1]) {
    const c = k * apart;
    const [w, d] = [wide / 2 + thick / 2, deep / 2 + thick / 2];
    const wood = { skin: 'crate', fine: 16 } as const;
    put([c, high + 0.006, 0], [wide, 0.012, deep], { sides: 'Y', ...wood });
    // Boards on the sides with a gap in between, lower ones in front, and a hole to carry it by.
    for (const s of [-1, 1]) for (const [y, h] of [[0.06, 0.112], [0.195, 0.14]] as const) put([c + s * w, high + 0.004 + y, 0], [thick, h, deep + thick * 2], wood);
    put([c, high + 0.004 + front / 2, d], [wide, front, thick], wood);
    put([c, high + 0.004 + up / 2, -d], [wide, up, thick], wood);
    for (const s of [-1, 1]) for (const e of [-1, 1]) put([c + s * (wide / 2 - 0.013), high + 0.004 + (e > 0 ? front : up) / 2, e * (deep / 2 - 0.013)], [0.026, e > 0 ? front : up, 0.026], { ...wood, sides: 'xXYzZ' });
    if (!k) {
      put([c, high + 0.16, 0], [SLEEVE, 0.29, deep * 0.8], { sides: '', ghost: true, skin: KRAFT });
      continue;
    }
    // Brown sleeves, one behind the other. They lean a bit, each in its own way.
    let s = -deep / 2 + 0.02;
    while (s < deep / 2 - (k > 0 ? 0.16 : 0.07)) {
      const [side, lean] = [(random() - 0.5) * 0.014, 0.05 + random() * 0.035];
      const y = high + 0.014;
      const [dx, dy] = [c + side, SLEEVE / 2];
      LOOSE.push({ at: at(dx, y, s), turn: turn + (random() - 0.5) * 0.02, lean, spot: plan.spot(at(dx, y + dy * 1.6, s + 0.012), [Math.sin(turn) * 0.8, 0.6, Math.cos(turn) * 0.8]) });
      s += 0.0042 + random() ** 4 * 0.02;
    }
    const long = s + deep / 2;
    put([c, high + 0.16, -deep / 2 + long / 2], [SLEEVE, 0.29, long], { sides: '', ghost: true, skin: KRAFT });
  }
}

/* To sit down ---------------------------------------------------------------------------------- */

/** The rug is round, and the table stands right in the middle of it. */
export const RUG = { x: X, z: north + 5.25, r: 2.2 } as const;
export const CHAIRS = [{ x: X - 1.42, z: north + 5.1, turn: 2.5 }, { x: X + 1.42, z: north + 5.25, turn: -2.56 }] as const;
for (const chair of CHAIRS) armchair(plan, chair, HIDE);

/** A small round table, with a cup of coffee and something to read. */
{
  const [x, z, high] = [RUG.x, RUG.z, 0.5];
  piece(turned([[0.0, high - 0.026], [0.25, high - 0.026], [0.27, high - 0.02], [0.274, high - 0.01], [0.268, high], [0.12, high], [0, high]], 40), [x, 0, z], { skin: 'panel', along: 0 });
  piece(turned([[0.03, 0.16], [0.044, 0.19], [0.03, 0.24], [0.022, 0.3], [0.036, 0.38], [0.03, 0.43], [0.05, 0.474]], 18), [x, 0, z]);
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i / 3) * Math.PI * 2;
    piece(bent([[0, 0.21, 0], [Math.cos(a) * 0.1, 0.17, Math.sin(a) * 0.1], [Math.cos(a) * 0.18, 0.06, Math.sin(a) * 0.18], [Math.cos(a) * 0.25, 0.018, Math.sin(a) * 0.25]], 0.017, 12, 8), [x, 0, z]);
  }
  for (let k = 0; k < 3; k++) part(x, z, (k * Math.PI) / 3, [0, high - 0.014, 0], [0.46, 0.022, 0.27], { sides: '', ghost: true });
  const cup: Vec = [x + 0.12, high, z + 0.05];
  piece(turned([[0.02, 0], [0.05, 0.004], [0.062, 0.011], [0.058, 0.012], [0.02, 0.006], [0, 0.006]], 24), cup, { skin: IVORY });
  piece(turned([[0.016, 0.008], [0.024, 0.014], [0.033, 0.04], [0.035, 0.055], [0.0325, 0.055], [0.03, 0.04], [0.028, 0.038], [0, 0.038]], 24), cup, { skin: IVORY });
  part(x, z, 0.5, [-0.08, high + 0.006, 0.02], [0.21, 0.012, 0.29], { sides: 'xXYzZ', fine: 14, skin: 'paper' });
  part(x, z, 0.62, [-0.08, high + 0.0135, 0.02], [0.16, 0.003, 0.22], { sides: 'xXYzZ', fine: 14, skin: 'oxblood' });
}

/** A lamp on a tall foot, next to the piano. */
export const FLOOR_LAMP: Vec = [X + 3.28, 1.52, north + 5.0];
piece(turned([[0.15, 0], [0.154, 0.01], [0.14, 0.022], [0.05, 0.036], [0.022, 0.05], [0.014, 0.09], [0.012, 0.6], [0.02, 0.63], [0.012, 0.66], [0.0105, 1.54]], 24), [FLOOR_LAMP[0], 0, FLOOR_LAMP[2]], { skin: 'brass' });

/* A piano, for when somebody wants to play instead --------------------------------------------- */

export const PIANO = { x: X + 2.62, z: north + 3.55, turn: -1.02 } as const;
{
  const { x, z, turn } = PIANO;
  const at = from(PIANO);
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(x, z, turn, d, size, { sides: ALL, fine: 9, skin: EBONY, ...more });
  /** Seen from above: straight where the low strings are, and bent in on the other side. The keys are at the front. */
  const outline = (less = 0): [number, number][] => {
    const line: [number, number][] = [[-0.74 + less, -0.02], [0.74 - less, -0.02], [0.74 - less, -0.42]];
    for (let i = 1; i <= 16; i++) {
      const t = i / 16;
      // Out of the right side, across the waist, and around the tail.
      const w = 0.74 - 0.72 * (t * t * (3 - 2 * t)) - 0.02;
      line.push([w - less, -0.42 - t * 1.02]);
    }
    for (let i = 1; i <= 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      line.push([0.0 - less - (0.74 - less * 2) * 0.62 * Math.sin(a) + 0.0, -1.44 - 0.2 * Math.sin(a) * Math.cos(a) * 2 - 0.06 * Math.sin(a)]);
    }
    line.push([-0.74 + less, -1.42]);
    return line;
  };
  const flat = (points: [number, number][], thick: number, bevel: number) => sawn(points.map(([a, b]): [number, number] => [a, -b]), thick, bevel).rotateX(-Math.PI / 2);
  piece(flat(outline(), 0.34, 0.008), at(0, 0.82, 0), { skin: EBONY, turn, along: 0 });
  // Its lid, propped open.
  const lid = flat(outline(-0.012), 0.02, 0.004).translate(0.752, 0, 0).rotateZ(0.5).translate(-0.752, 0, 0);
  piece(lid, at(0, 1.004, 0), { skin: EBONY, turn, along: 0 });
  piece(rod([0.5, 0.99, -0.5], [0.47, 1.6, -0.52], 0.009, 8), [x, 0, z], { skin: EBONY, turn });
  // The keys, in a bed between two cheeks, and a board that keeps the dust away from them.
  put([0, 0.7, 0.13], [1.48, 0.05, 0.3]);
  for (const s of [-1, 1]) put([s * 0.705, 0.775, 0.125], [0.07, 0.11, 0.29]);
  put([0, 0.732, 0.27], [1.34, 0.022, 0.02]);
  put([0, 0.745, 0.19], [1.34, 0.022, 0.15], { sides: 'YZ', fine: 12, skin: IVORY, tag: 'keys' });
  put([0, 0.83, 0.01], [1.34, 0.19, 0.02], { sides: 'YZ' });
  // Something to put the music on.
  piece(sawn([[-0.38, 0], [0.38, 0], [0.38, 0.14], [0.3, 0.21], [0.12, 0.24], [-0.12, 0.24], [-0.3, 0.21], [-0.38, 0.14]], 0.014, 0.003).rotateX(-0.28), at(0, 1.0, -0.1), { skin: EBONY, turn });
  put([-0.09, 1.13, -0.115], [0.2, 0.24, 0.002], { sides: 'Z', fine: 14, skin: 'paper', tag: 'score' });
  put([0.115, 1.13, -0.115], [0.2, 0.24, 0.002], { sides: 'Z', fine: 14, skin: 'paper', tag: 'score' });
  for (const [dx, dz] of [[-0.62, -0.16], [0.62, -0.16], [-0.4, -1.28]] as const) {
    piece(turned([[0.024, 0.05], [0.03, 0.06], [0.026, 0.1], [0.036, 0.3], [0.05, 0.5], [0.056, 0.56], [0.044, 0.58], [0.06, 0.6], [0.062, 0.66]], 14), at(dx, 0, dz), { skin: EBONY });
    piece(ball(0.026, 12, 8), at(dx, 0.026, dz), { skin: 'brass' });
  }
  // The pedals hang from something that looks like a lyre.
  for (const s of [-1, 1]) piece(bent([[s * 0.07, 0.66, 0], [s * 0.1, 0.5, 0], [s * 0.05, 0.3, 0], [s * 0.07, 0.12, 0]], 0.013, 14, 8), at(0, 0, -0.2), { skin: EBONY, turn });
  put([0, 0.12, -0.2], [0.24, 0.05, 0.07]);
  for (const k of [-1, 0, 1]) piece(cushion(0.022, 0.012, 0.13, 0.005, 2), at(k * 0.06, 0.07, -0.11), { skin: 'brass', turn });
  put([0, 0.82, -0.66], [1.2, 0.3, 1.24], { sides: '', ghost: true, skin: EBONY });
  // And a stool.
  const seat = from({ x: at(0, 0, 0.62)[0], z: at(0, 0, 0.62)[2], turn: turn + 0.12 });
  piece(cushion(0.62, 0.07, 0.34, 0.03, 3), seat(0, 0.49, 0), { skin: HIDE, turn: turn + 0.12, along: 0 });
  piece(cushion(0.6, 0.06, 0.32, 0.006, 2), seat(0, 0.43, 0), { skin: EBONY, turn: turn + 0.12, along: 0 });
  for (const s of [-1, 1]) for (const e of [-1, 1]) piece(turned([[0.014, 0], [0.018, 0.02], [0.022, 0.3], [0.026, 0.41]], 10), seat(s * 0.26, 0, e * 0.12), { skin: EBONY });
  const [sx, , sz] = seat(0, 0, 0);
  part(sx, sz, turn + 0.12, [0, 0.46, 0], [0.56, 0.1, 0.3], { sides: '', ghost: true });
}

/* On top of the shelves, and on the wall -------------------------------------------------------- */

/** An old gramophone. It has not made a sound for a long time. */
{
  const where = { x: X - 3.3, z: north + 0.27, turn: 0.42 };
  const { x, z, turn } = where;
  const at = from(where);
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(x, z, turn, [d[0], TOP + d[1], d[2]], size, { sides: ALL, fine: 10, ...more });
  put([0, 0.015, 0], [0.4, 0.03, 0.4], { skin: 'dark' });
  put([0, 0.095, 0], [0.34, 0.13, 0.34], { skin: 'panel' });
  put([0, 0.17, 0], [0.38, 0.02, 0.38], { skin: 'dark' });
  piece(turned([[0.0, 0.19], [0.14, 0.19], [0.142, 0.186], [0.142, 0.18]], 30), [x, TOP, z], { skin: 'oxblood' });
  piece(bent([[0, 0.18, -0.19], [0, 0.3, -0.2], [0, 0.37, -0.16], [0, 0.375, -0.09]], 0.016, 18, 10), [x, TOP, z], { skin: 'brass', turn });
  // The horn opens like a flower.
  const horn = turned([[0.018, 0], [0.024, 0.08], [0.036, 0.16], [0.058, 0.24], [0.096, 0.31], [0.15, 0.36], [0.215, 0.39]], 64);
  const p = horn.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [a, r] = [Math.atan2(p.getX(i), p.getZ(i)), Math.hypot(p.getX(i), p.getZ(i))];
    const k = 1 + 0.07 * Math.abs(Math.cos(a * 4)) * Math.max(0, (r - 0.05) / 0.16);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  horn.computeVertexNormals();
  const both = [horn, inward(horn.clone().scale(0.985, 1, 0.985))];
  for (const [i, g] of both.entries()) piece(g.rotateX(Math.PI / 2 - 0.5), at(0, TOP + 0.37, -0.1), { skin: i ? 'oxblood' : 'brass', turn });
}
/** Two cases for violins, and hat boxes. Every house has some, and nobody knows why. */
for (const [dx, dz, size, skin, turn] of [[-1.98, 0.24, [0.3, 0.17, 0.3], 'crate', 0.1], [2.55, 0.25, [0.78, 0.13, 0.26], 'oxblood', -0.05], [2.5, 0.25, [0.74, 0.12, 0.24], 'dark', 0.08], [3.62, 0.24, [0.36, 0.22, 0.3], 'panel', -0.1], [4.3, 0.24, [0.44, 0.3, 0.3], 'crate', 0.06]] as const) {
  const y = TOP + (dx === 2.5 ? 0.13 : 0);
  part(X + dx, north + dz, turn, [0, y + size[1] / 2, 0], [...size], { sides: 'xXYzZ', fine: 8, skin });
}

/** Pictures in the east, each in a frame. What is on them is up to `patterns.ts`. */
export const PICTURES = [-19.6, -16.95, -14.3].map((z) => ({ z, y: 1.98, wide: 0.86, high: 1.16 }));
for (const [i, { z, y, wide, high }] of PICTURES.entries()) {
  box([east - 0.014, y - high / 2, z - wide / 2], [east, y + high / 2, z + wide / 2], { sides: 'x', fine: 8, skin: 'paper', tag: `picture ${i}` });
  for (const [p, q] of [[[y - high / 2 - 0.06, z - wide / 2 - 0.06], [y - high / 2, z + wide / 2 + 0.06]], [[y + high / 2, z - wide / 2 - 0.06], [y + high / 2 + 0.06, z + wide / 2 + 0.06]], [[y - high / 2, z - wide / 2 - 0.06], [y + high / 2, z - wide / 2]], [[y - high / 2, z + wide / 2], [y + high / 2, z + wide / 2 + 0.06]]] as const)
    box([east - 0.04, p[0], p[1]], [east, q[0], q[1]], { sides: 'xyYzZ', fine: 7, skin: 'dark' });
}

/* Lamps ---------------------------------------------------------------------------------------- */

/** Small shades of cloth: next to the window in the alcove, between the pictures and the windows, and on the chandelier. */
export const SCONCES: Vec[] = [[X - 1.52, 1.98, north + 0.15], [X + 1.52, 1.98, north + 0.15], [east - 0.15, 2.1, -18.27], [east - 0.15, 2.1, -15.62], [west + 0.15, 2.1, -18.15], [west + 0.15, 2.1, -15.45]];
for (const [x, y, z] of SCONCES) {
  const back: Vec = Math.abs(x - X) > 2 ? [Math.sign(x - X), 0, 0] : [0, 0, -1];
  const out = 0.13;
  piece(turned([[0.034, 0], [0.036, 0.006], [0.024, 0.012], [0.01, 0.016]], 16).rotateX(Math.PI / 2).rotateY((-back[0] * Math.PI) / 2), [x + back[0] * out, y - 0.13, z + back[2] * out], { skin: 'brass' });
  piece(bent([[back[0] * out, -0.13, back[2] * out], [back[0] * 0.07, -0.17, back[2] * 0.07], [0, -0.15, 0], [0, -0.06, 0]], 0.0065, 14, 8), [x, y, z], { skin: 'brass' });
  piece(turned([[0.004, -0.075], [0.022, -0.068], [0.024, -0.062], [0.008, -0.056]], 14), [x, y, z], { skin: 'brass' });
}
export const CHANDELIER = { x: X, y: 3.78, z: -16.8, reach: 0.44, arms: 6 } as const;
{
  const { x, y, z, reach, arms } = CHANDELIER;
  piece(rod([0, 0.2, 0], [0, top - y - 0.02, 0], 0.01, 8, 0.01, 4), [x, y, z], { skin: 'brass' });
  piece(turned([[0, -0.2], [0.018, -0.19], [0.03, -0.165], [0.014, -0.14], [0.04, -0.1], [0.075, -0.06], [0.08, -0.02], [0.04, 0.03], [0.02, 0.07], [0.03, 0.12], [0.012, 0.2]], 22), [x, y, z], { skin: 'brass' });
  piece(turned([[0.02, -0.03], [0.07, -0.015], [0.075, 0]], 20), [x, top - 0.005, z], { skin: 'brass' });
  for (let i = 0; i < arms; i++) {
    const a = ((i + 0.5) / arms) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    piece(bent([[c * 0.06, -0.04, s * 0.06], [c * 0.2, -0.13, s * 0.2], [c * 0.35, -0.11, s * 0.35], [c * reach, -0.05, s * reach]], 0.0085, 14, 6), [x, y, z], { skin: 'brass' });
    piece(turned([[0.004, -0.06], [0.03, -0.05], [0.032, -0.042], [0.009, -0.036], [0.009, 0.0]], 12), [x + c * reach, y, z + s * reach], { skin: 'brass' });
  }
}
/** Where all the lamps with a shade are: the middle of the shade, how wide it is, how high, and how much light it gives. */
export const LAMPS: { at: Vec; r: number; high: number; power: number }[] = [
  { at: FLOOR_LAMP, r: 0.215, high: 0.25, power: 1 },
  { at: TABLE_LAMP, r: 0.125, high: 0.15, power: 0.42 },
  ...SCONCES.map((at) => ({ at, r: 0.072, high: 0.105, power: 0.3 })),
  ...Array.from({ length: CHANDELIER.arms }, (_, i) => {
    const a = ((i + 0.5) / CHANDELIER.arms) * Math.PI * 2;
    return { at: [CHANDELIER.x + Math.cos(a) * CHANDELIER.reach, CHANDELIER.y + 0.05, CHANDELIER.z + Math.sin(a) * CHANDELIER.reach] as Vec, r: 0.066, high: 0.095, power: 0.36 };
  }),
];

/* Light ---------------------------------------------------------------------------------------- */

const evening = WINDOWS.map((z): Source => ({ kind: 'pane', points: [4, 7], at: [west - WINDOW.deep + 0.02, (WINDOW.sill + WINDOW.top) / 2, z], across: [0, 0, -WINDOW.half * 2], up: [0, WINDOW.top - WINDOW.sill, 0] }));
const town: Source = { kind: 'pane', points: [7, 5], at: [X, (NICHE.sill + NICHE.at(0)) / 2 - 0.04, north - NICHE.deep + 0.02], across: [NICHE.half * 2, 0, 0], up: [0, NICHE.at(0) - NICHE.sill - 0.08, 0] };
plan.finish({
  walls: ROOM,
  holes: {
    west: ([, y, z]) => inWindow(z, y),
    north: ([x, y]) => inNiche(x - X, y),
    boards: ([x, y]) => inNiche(x - X, y) || y > ALCOVE.at(x - X),
    arch: ([x, y]) => y < ALCOVE.at(x - X),
  },
  lights: [
    evening,
    [town],
    [...LAMPS.map(({ at, power }): Source => ({ kind: 'shade', at, power })), ...BARS.map(({ from: at, long, face, power }): Source => ({ kind: 'strip', from: [at[0], at[1] - 0.02, at[2]], along: 0, length: long, face, power }))],
  ],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [1, 'bounced'], [2, 'direct'], [2, 'bounced']],
  probes: () => ({
    player: [PLAYER.x + PLATTER.x, PLAYER.y + 0.2, PLAYER.z + 0.03],
    amp: [AMP.x, AMP.y + AMP.high / 2, AMP.z + 0.12],
    easel: [EASEL.x, EASEL.y + 0.2, EASEL.z + 0.1],
    crate: [CRATES.x + Math.sin(CRATES.turn) * 0.1, CRATES.top + 0.42, CRATES.z + Math.cos(CRATES.turn) * 0.1],
    clock: [X, CLOCK.y, north + 0.32],
    shade: [X, 1.9, north + 4.6],
    shows: [X - 3.4, rowAt(SHELVES.shows + 1) - 0.1, FRONT + 0.3],
  }),
});
