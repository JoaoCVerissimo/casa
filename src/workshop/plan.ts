/** The plan of the workshop. See `src/casa/plan.ts` for how plans work. Run `pnpm bake workshop` after changing it. */
import * as THREE from 'three';
import { from } from '../casa/furniture.ts';
import { DOORS, WALL } from '../casa/house.ts';
import { band } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, inward, rod, sawn, turned } from '../casa/shapes.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];
const ALL = 'xXyYzZ';

/** The middle of the room is right behind its door. */
export const X = DOORS.workshop.x;
export const ROOM = { west: X - 5, east: X + 5, north: -22.2, south: WALL.back, top: 5.3 } as const;

/** The roof light: long and narrow, over the way down the middle. */
export const ROOF = { x: X, z: -17, wide: 1.9, deep: 7.4 } as const;
export const OPENINGS: Opening[] = [{ kind: 'flat', at: [ROOF.x, ROOM.top, ROOF.z], wide: ROOF.wide, deep: ROOF.deep }];

/** Three windows with round heads, over the long bench. */
export const WINDOW = { half: 0.92, sill: 1.34, spring: 3.18, deep: 0.3 } as const;
export const WINDOWS = [X - 2.4, X, X + 2.4] as const;
const inWindow = (x: number, y: number, more = 0) =>
  WINDOWS.some((c) => Math.abs(x - c) < WINDOW.half + more && y > WINDOW.sill - more && (y < WINDOW.spring || Math.hypot(x - c, y - WINDOW.spring) < WINDOW.half + more));

/* Where the tools stand ----------------------------------------------------------------------- */

export const BENCH = { top: 0.93, deep: 0.8 } as const;
export const TABLES = { left: { x: X - 2.95, z: -17.1, turn: 0.1 }, right: { x: X + 2.95, z: -17.1, turn: -0.1 } } as const;
export const TABLE = { long: 2.9, wide: 1.06, top: 0.9 } as const;

/** A place on one of the tables, measured from its middle. */
const on = (side: keyof typeof TABLES, dx: number, dz: number): Vec => {
  const { x, z, turn } = TABLES[side];
  return [x + dx * Math.cos(turn) + dz * Math.sin(turn), TABLE.top, z - dx * Math.sin(turn) + dz * Math.cos(turn)];
};
const back = ROOM.north + 0.42;

/** Every tool: where it stands, which way it faces, and how much room it takes. */
export const SPOTS = {
  random: { at: [X - 0.02, BENCH.top, back], turn: -0.04, size: [0.42, 0.56, 0.36] },
  pdf: { at: on('left', -0.86, -0.02), turn: 0.28, size: [0.5, 0.62, 0.4] },
  crop: { at: on('left', 0.62, 0.1), turn: 0.34, size: [0.62, 0.16, 0.48] },
  convert: { at: on('right', -0.42, 0.06), turn: -0.1, size: [0.42, 0.62, 0.3] },
  metadata: { at: on('right', 0.86, 0.1), turn: -0.3, size: [0.52, 0.44, 0.42] },
  hide: { at: [X - 1.42, 0, -20.2], turn: 0.2, size: [0.86, 1.86, 0.7] },
  xray: { at: [X + 4.02, 1.45, ROOM.north + 0.112], turn: 0, size: [0.98, 0.78, 0.12] },
  lock: { at: [X + 1.62, 0, -20.25], turn: -0.24, size: [0.7, 0.98, 0.6] },
  cut: { at: on('right', 0.24, 0.24), turn: -0.16, size: [0.52, 0.24, 0.2] },
  pages: { at: on('left', -0.12, 0.17), turn: 0.16, size: [0.5, 0.13, 0.3] },
  post: { at: [X + 1.17, BENCH.top, ROOM.north + 0.17], turn: 0, size: [0.52, 1.1, 0.32] },
  trunk: { at: [X + 0.12, 0, -20.12], turn: 0.26, size: [1, 0.62, 0.58] },
} satisfies Record<string, { at: Vec; turn: number; size: Vec }>;
export type Spot = keyof typeof SPOTS;
/** The two tubes of the post: how thick they are, how far from the middle, and where the tool ends and the wall begins. */
export const TUBES = { r: 0.046, apart: 0.13, top: 1.12 } as const;

/* The shell ----------------------------------------------------------------------------------- */

const { west, east, north, south, top } = ROOM;
box([west - 0.2, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: 'floor', tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: 'brick', tag: 'north' });
box([west - 0.02, 0, north], [west, top, south], { sides: 'X', fine: 4, skin: 'brick', tag: 'brick' });
box([east, 0, north], [east + 0.02, top, south], { sides: 'x', fine: 4, skin: 'brick', tag: 'brick' });
box([west, 0, south], [east, top, south + 0.1], { sides: 'z', fine: 1, ghost: true, white: 0.4 });
box([west, top, north], [east, top + 0.06, south], { sides: 'y', fine: 4, tag: 'roof', skin: 'panel', along: 2 });

/** Beams across the room, each on two posts, with a bent bracket in the corner. */
export const BEAMS = [-12.3, -14.6, -16.9, -19.2, -21.5] as const;
const under = top - 0.34;
for (const z of BEAMS) {
  box([west, under, z - 0.13], [east, top, z + 0.13], { sides: 'yzZ', fine: 5, skin: 'dark' });
  for (const s of [-1, 1]) {
    const wall = s < 0 ? west : east;
    box([wall, 0, z - 0.12], [wall - s * 0.24, under, z + 0.12], { sides: s < 0 ? 'XzZ' : 'xzZ', fine: 5, skin: 'dark' });
    box([wall, 0, z - 0.17], [wall - s * 0.29, 0.3, z + 0.17], { sides: s < 0 ? 'XzZY' : 'xzZY', fine: 5, skin: 'dark' });
    const arc: [number, number][] = [];
    for (let i = 0; i <= 8; i++) arc.push([1.05 - 1.05 * Math.cos((i / 8) * (Math.PI / 2)), -1.05 + 1.05 * Math.sin((i / 8) * (Math.PI / 2))]);
    for (let i = 8; i >= 0; i--) arc.push([1.05 - 0.88 * Math.cos((i / 8) * (Math.PI / 2)) - (i === 8 ? 0 : 0), -1.05 + 0.88 * Math.sin((i / 8) * (Math.PI / 2))]);
    const brace = sawn(arc, 0.12, 0.012);
    if (s > 0) brace.rotateY(Math.PI);
    piece(brace, [wall - s * 0.22, under + 0.02, z], { skin: 'dark', along: 1 });
  }
}
/** Thinner ones the other way, except where the light comes in. */
for (let i = -5; i <= 5; i++) {
  const x = X + i * 0.95;
  if (Math.abs(x - ROOF.x) > ROOF.wide / 2 + 0.06) box([x - 0.05, top - 0.15, north], [x + 0.05, top, south], { sides: 'xXy', fine: 3, skin: 'dark' });
}
// The frame of the roof light, and the bars in it.
{
  const [a, b, c, d] = [ROOF.x - ROOF.wide / 2, ROOF.x + ROOF.wide / 2, ROOF.z - ROOF.deep / 2, ROOF.z + ROOF.deep / 2];
  for (const [p, q, sides] of [[[a - 0.08, c], [a, d], 'Xxy'], [[b, c], [b + 0.08, d], 'Xxy'], [[a - 0.08, c - 0.08], [b + 0.08, c], 'zZy'], [[a - 0.08, d], [b + 0.08, d + 0.08], 'zZy']] as const)
    box([p[0], top - 0.12, p[1]], [q[0], top + 0.3, q[1]], { sides, fine: 4 });
  for (let i = 1; i < 4; i++) box([a + (ROOF.wide * i) / 4 - 0.014, top + 0.2, c], [a + (ROOF.wide * i) / 4 + 0.014, top + 0.25, d], { sides: 'xXy', fine: 3, skin: 'iron', tag: 'glazing' });
  for (let i = 1; i < 12; i++) box([a, top + 0.2, c + (ROOF.deep * i) / 12 - 0.014], [b, top + 0.25, c + (ROOF.deep * i) / 12 + 0.014], { sides: 'zZy', fine: 3, skin: 'iron', tag: 'glazing' });
}

/* The windows --------------------------------------------------------------------------------- */

for (const c of WINDOWS) {
  const { half, sill, spring, deep } = WINDOW;
  const out = north - deep;
  for (const s of [-1, 1]) box([c + s * half, sill, out], [c + s * (half + 0.03), spring, north - 0.021], { sides: s < 0 ? 'X' : 'x', fine: 6, skin: 'plaster' });
  piece(inward(new THREE.CylinderGeometry(half, half, deep - 0.02, 24, 2, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2)), [c, spring, north - deep / 2], { skin: 'plaster' });
  box([c - half - 0.12, sill - 0.05, out], [c + half + 0.12, sill, north + 0.07], { sides: 'xXyYZ', fine: 7, skin: 'panel' });
  // A course of bricks on edge around the head, and a wooden frame inside it.
  for (let i = 0; i < 19; i++) {
    const a = ((i + 0.5) / 19) * Math.PI;
    piece(new THREE.BoxGeometry(0.135, 0.23, 0.03).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * (half + 0.125), Math.sin(a) * (half + 0.125), 0), [c, spring, north + 0.012], { skin: { colour: i % 2 ? '#7a4a34' : '#6d4130', grain: 'mottled', depth: 0.4, gloss: 0 } });
  }
  const iron: Partial<Some> = { fine: 5, skin: 'iron', tag: 'glazing' };
  const bar = (a: Vec, b: Vec) => box(a, b, { sides: 'xXyYZ', ...iron });
  const z = out + 0.05;
  for (const s of [-1, 1]) bar([c + s * half, sill, z - 0.02], [c + s * (half - 0.04), spring, z + 0.02]);
  bar([c - half, sill, z - 0.02], [c + half, sill + 0.045, z + 0.02]);
  bar([c - half, spring - 0.02, z - 0.022], [c + half, spring + 0.02, z + 0.022]);
  for (const k of [-0.5, 0, 0.5]) bar([c + k * half - 0.011, sill, z - 0.014], [c + k * half + 0.011, spring, z + 0.014]);
  for (let i = 1; i < 4; i++) bar([c - half, sill + ((spring - sill) * i) / 4 - 0.011, z - 0.014], [c + half, sill + ((spring - sill) * i) / 4 + 0.011, z + 0.014]);
  for (const [r, thick] of [[half - 0.018, 0.02], [half * 0.5, 0.012]] as const) piece(new THREE.TorusGeometry(r, thick, 6, 28, Math.PI), [c, spring, z], { skin: 'iron', tag: 'glazing' });
  for (const a of [0.25, 0.5, 0.75].map((t) => t * Math.PI)) piece(rod([Math.cos(a) * half * 0.5, Math.sin(a) * half * 0.5, 0], [Math.cos(a) * half, Math.sin(a) * half, 0], 0.011, 6), [c, spring, z], { skin: 'iron', tag: 'glazing' });
}

/* The long bench ------------------------------------------------------------------------------ */

/** Small brass things there are many of: handles and knobs, and where they find their light. */
export const pulls: { at: Vec; turn: number; spot: number }[] = [];
/** Paper labels on drawers. Nobody has written on them yet. */
export const labels: { at: Vec; turn: number; spot: number }[] = [];
const pull = (at: Vec, face: Vec) => pulls.push({ at, turn: Math.atan2(face[0], face[2]), spot: plan.spot(at.map((v, i) => v + face[i]! * 0.02) as Vec, face) });

{
  const front = north + BENCH.deep;
  box([west, BENCH.top - 0.075, north], [east, BENCH.top, front], { sides: 'YyZ', fine: 14, skin: 'bench' });
  box([west, BENCH.top, north], [east, BENCH.top + 0.09, north + 0.025], { sides: 'YZ', fine: 5 });
  box([west, 0, north], [east, 0.09, front - 0.12], { sides: 'Z', fine: 3, skin: 'dark' });
  const wide = 1;
  for (let i = 0; i < 10; i++) {
    const [a, b] = [west + i * wide, west + (i + 1) * wide];
    const face = front - 0.07;
    // Drawers, doors, and now and then nothing but a shelf.
    const kind = [0, 1, 0, 2, 0, 1, 2, 0, 1, 0][i];
    box([a, 0.09, north], [a + 0.05, BENCH.top - 0.075, face + 0.012], { sides: 'XZ', fine: 5 });
    if (i === 9) box([b - 0.05, 0.09, north], [b, BENCH.top - 0.075, face + 0.012], { sides: 'xZ', fine: 5 });
    const [l, r] = [a + 0.05, i === 9 ? b - 0.05 : b];
    if (kind === 2) {
      box([l, 0.09, north], [r, 0.12, face - 0.02], { sides: 'YZ', fine: 5 });
      box([l, 0.46, north], [r, 0.49, face - 0.05], { sides: 'yYZ', fine: 5 });
      box([l, 0.09, north + 0.03], [r, BENCH.top - 0.075, north + 0.05], { sides: 'Z', fine: 4, skin: 'dark' });
      for (const [dx, y, w, h, skin] of [[0.08, 0.12, 0.36, 0.24, 'panel'], [0.52, 0.12, 0.32, 0.28, 'crate'], [0.1, 0.49, 0.4, 0.2, 'crate'], [0.58, 0.49, 0.26, 0.26, 'green']] as const) box([l + dx, y, face - 0.44], [l + dx + w, y + h, face - 0.1], { sides: 'xXYZ', fine: 6, skin });
    } else if (kind === 1) {
      box([l, 0.09, north], [r, BENCH.top - 0.075, face], { sides: 'Z', fine: 5, skin: 'dark' });
      for (const [c, d, k] of [[l + 0.012, (l + r) / 2 - 0.004, 1], [(l + r) / 2 + 0.004, r - 0.012, -1]] as const) {
        box([c, 0.105, face], [d, BENCH.top - 0.09, face + 0.018], { sides: 'xXyYZ', fine: 5 });
        box([c + 0.07, 0.175, face + 0.018], [d - 0.07, BENCH.top - 0.16, face + 0.026], { sides: 'xXyYZ', fine: 5, skin: 'panel' });
        pull([k > 0 ? d - 0.035 : c + 0.035, 0.52, face + 0.02], [0, 0, 1]);
      }
    } else {
      box([l, 0.09, north], [r, BENCH.top - 0.075, face], { sides: 'Z', fine: 5, skin: 'dark' });
      const heights = [0.105, 0.36, 0.58, 0.75, BENCH.top - 0.085];
      for (let k = 0; k < 4; k++) {
        box([l + 0.012, heights[k]!, face], [r - 0.012, heights[k + 1]! - 0.01, face + 0.02], { sides: 'xXyYZ', fine: 6, skin: 'panel' });
        for (const t of [0.25, 0.75]) pull([l + (r - l) * t, (heights[k]! + heights[k + 1]!) / 2, face + 0.022], [0, 0, 1]);
      }
    }
  }
}

/* The two tables ------------------------------------------------------------------------------ */

for (const { x, z, turn } of Object.values(TABLES)) {
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(x, z, turn, d, size, { sides: ALL, ...more });
  const { long, wide, top: high } = TABLE;
  put([0, high - 0.05, 0], [long, 0.1, wide], { fine: 16, skin: 'bench' });
  // A tray for small things along the back, and an apron underneath.
  put([0, high - 0.15, 0], [long - 0.3, 0.12, wide - 0.2], { sides: 'xXyzZ', fine: 6 });
  for (const dx of [-long / 2 + 0.24, long / 2 - 0.24]) {
    for (const dz of [-wide / 2 + 0.13, wide / 2 - 0.13]) put([dx, (high - 0.1) / 2, dz], [0.12, high - 0.1, 0.12], { sides: 'xXzZ', fine: 7 });
    put([dx, 0.12, 0], [0.09, 0.12, wide - 0.38], { sides: 'xXyY' });
  }
  put([0, 0.24, 0], [long - 0.6, 0.035, wide - 0.24], { fine: 7, skin: 'panel' });
  // Whatever ends up on the shelf underneath.
  put([-0.75, 0.38, 0.02], [0.5, 0.24, 0.42], { skin: 'crate' });
  put([-0.1, 0.35, -0.05], [0.42, 0.18, 0.5], { skin: 'green' });
  put([0.62, 0.3, 0.04], [0.9, 0.08, 0.3], { skin: 'panel' });
  put([0.58, 0.37, 0.02], [0.8, 0.06, 0.24]);
  // A vice at the end, with a wooden handle.
  const side = x < X ? 1 : -1;
  put([side * (long / 2 - 0.42), high - 0.14, wide / 2 + 0.075], [0.42, 0.2, 0.07], { fine: 9, skin: 'panel' });
  const [cx, cz] = [side * (long / 2 - 0.42), wide / 2];
  const world = (dx: number, y: number, dz: number): Vec => [x + dx * Math.cos(turn) + dz * Math.sin(turn), y, z - dx * Math.sin(turn) + dz * Math.cos(turn)];
  piece(rod([0, 0, 0], [0, 0, 0.2], 0.02, 12), world(cx, high - 0.14, cz), { skin: 'iron', turn });
  piece(rod([-0.16, 0, 0], [0.16, 0, 0], 0.011, 8), world(cx, high - 0.14, cz + 0.2), { skin: 'panel', turn, along: 0 });
  for (const s of [-1, 1]) piece(ball(0.018, 10, 8), world(cx + s * 0.16 * Math.cos(0), high - 0.14, cz + 0.2), { skin: 'panel', turn });
}

/** Stools, pushed in or pulled out. */
for (const [x, z, high] of [[X - 1.75, -15.75, 0.62], [X + 2.4, -15.6, 0.62], [X - 4.0, -19.9, 0.66], [X + 3.7, -20.1, 0.66]] as const) {
  piece(turned([[0.02, high - 0.045], [0.15, high - 0.045], [0.17, high - 0.03], [0.172, high - 0.012], [0.16, high], [0.08, high - 0.006], [0, high - 0.008]], 24), [x, 0, z], { skin: 'bench' });
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + 0.6;
    piece(rod([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.1, high - 0.04, Math.sin(a) * 0.1], 0.013, 8, 0.018, 4), [x, 0, z]);
    const b = a + Math.PI / 2;
    piece(rod([Math.cos(a) * 0.164, 0.22, Math.sin(a) * 0.164], [Math.cos(b) * 0.164, 0.22, Math.sin(b) * 0.164], 0.009, 6), [x, 0, z], { along: 0 });
  }
  box([x - 0.12, high - 0.05, z - 0.12], [x + 0.12, high - 0.01, z + 0.12], { sides: '', ghost: true });
}

/* The wall of drawers, in the west ------------------------------------------------------------ */

{
  const [a, b] = [-21.3, -14.8];
  const [deep, high, foot] = [0.42, 2.34, 0.16];
  const face = west + deep;
  box([west, 0, a], [face + 0.03, foot, b], { sides: 'XzZY', fine: 4, skin: 'dark' });
  box([west, foot, a], [face, high, b], { sides: 'XzZ', fine: 4, skin: 'dark' });
  box([west, high, a - 0.05], [face + 0.07, high + 0.07, b + 0.05], { sides: 'XyYzZ', fine: 4 });
  const [cols, rows] = [18, 9];
  const [w, h] = [(b - a - 0.06) / cols, (high - foot - 0.04) / rows];
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const [z, y] = [a + 0.03 + i * w, foot + 0.02 + j * h];
      box([face - 0.01, y + 0.01, z + 0.01], [face + 0.014, y + h - 0.01, z + w - 0.01], { sides: 'XyYzZ', fine: 5, skin: (i * 7 + j * 3) % 5 ? 'panel' : 'walnut', along: 2 });
      pull([face + 0.016, y + h * 0.32, z + w / 2], [1, 0, 0]);
      labels.push({ at: [face + 0.0155, y + h * 0.68, z + w / 2], turn: Math.PI / 2, spot: plan.spot([face + 0.03, y + h * 0.68, z + w / 2], [1, 0, 0]) });
    }
  // On top: whatever did not fit.
  for (const [z, l, t, h2, skin] of [[-20.7, 0.5, 0.3, 0.26, 'crate'], [-19.9, 0.62, 0.3, 0.2, 'panel'], [-19.85, 0.4, 0.26, 0.16, 'oxblood'], [-18.6, 0.36, 0.3, 0.32, 'green'], [-17.7, 0.7, 0.3, 0.22, 'crate'], [-16.4, 0.5, 0.3, 0.3, 'panel']] as const) {
    const y = z === -19.85 ? high + 0.27 : high + 0.07;
    box([west + 0.04, y, z - l / 2], [west + 0.04 + t, y + h2, z + l / 2], { sides: 'XYzZ', fine: 5, skin });
  }
}

/* Shelves with everything a workshop collects, in the east ------------------------------------- */

/** Jars on the shelves. They are made of glass, so they are not part of the walls. */
export const jars: { at: Vec; r: number; high: number; fill: string; spot: number }[] = [];
{
  const [a, b] = [-21.35, -14.8];
  const deep = 0.42;
  const face = east - deep;
  const heights = [0.12, 0.62, 1.12, 1.56, 2.0, 2.44];
  for (let i = 0; i <= 4; i++) {
    const z = a + ((b - a) * i) / 4;
    box([face, 0, z - 0.025], [east, 2.62, z + 0.025], { sides: 'xzZY', fine: 4 });
  }
  heights.forEach((y) => box([face - 0.005, y - 0.035, a], [east, y, b], { sides: 'xyY', fine: 6, along: 2 }));
  const bay = (b - a) / 4;
  const crates: [bay: number, shelf: number, from: number, long: number, high: number, skin: Some['skin']][] = [
    [0, 0, 0.1, 0.6, 0.34, 'crate'], [0, 0, 0.78, 0.7, 0.4, 'panel'], [1, 0, 0.1, 0.9, 0.36, 'crate'], [1, 0, 1.08, 0.42, 0.3, 'green'], [2, 0, 0.16, 0.62, 0.38, 'panel'], [2, 0, 0.9, 0.62, 0.34, 'crate'], [3, 0, 0.12, 0.7, 0.4, 'crate'], [3, 0, 0.94, 0.56, 0.36, 'oxblood'],
    [0, 1, 0.12, 0.5, 0.3, 'oxblood'], [0, 1, 0.72, 0.8, 0.26, 'panel'], [2, 1, 0.1, 0.8, 0.28, 'green'], [2, 1, 1.0, 0.5, 0.34, 'crate'], [3, 2, 0.1, 0.62, 0.26, 'panel'], [1, 3, 0.1, 0.5, 0.26, 'crate'], [2, 4, 0.1, 0.72, 0.24, 'panel'], [0, 5, 0.1, 0.7, 0.3, 'crate'], [1, 5, 0.3, 0.8, 0.24, 'panel'], [3, 5, 0.5, 0.7, 0.28, 'oxblood'],
  ];
  for (const [i, k, from, long, high, skin] of crates) {
    const z = a + bay * i + 0.025 + from;
    box([face + 0.05, heights[k]!, z], [east - 0.04, heights[k]! + high, z + long], { sides: 'xYzZ', fine: 6, skin });
  }
  const fills = ['#c98a3c', '#8c5a2e', '#d8c08a', '#6f7f56', '#a5452f', '#cfc4a6', '#51606a', '#b9773a'];
  let n = 0;
  for (const [i, k, from, many] of [[1, 1, 0.14, 7], [3, 1, 0.12, 7], [0, 2, 0.12, 7], [1, 2, 0.14, 4], [2, 2, 0.14, 7], [0, 3, 0.16, 5], [2, 3, 0.12, 7], [3, 3, 0.16, 6], [0, 4, 0.14, 7], [1, 4, 0.2, 6], [3, 4, 0.12, 7]] as const)
    for (let j = 0; j < many; j++) {
      n++;
      const high = 0.17 + ((n * 7) % 5) * 0.018;
      const at: Vec = [face + 0.15, heights[k]!, a + bay * i + 0.025 + from + j * 0.205];
      jars.push({ at, r: 0.066 + ((n * 3) % 4) * 0.005, high, fill: fills[(n * 5) % fills.length]!, spot: plan.spot([at[0] - 0.09, at[1] + 0.12, at[2]], [-1, 0, 0]) });
    }
  for (const { at: [x, y, z], r, high } of jars) box([x - r * 0.8, y, z - r * 0.8], [x + r * 0.8, y + high, z + r * 0.8], { sides: '', ghost: true, white: 0.5 });
}

/* Tools on the wall --------------------------------------------------------------------------- */

/** The boards they hang on, left and right of the windows. There are hooks for more. */
export const BOARDS = [{ x: X - 4.18, side: -1 }, { x: X + 4.18, side: 1 }] as const;
export const BOARD = { half: 0.7, low: 1.34, high: 3.0 } as const;
/** Shadows painted where something is missing. */
export const pegs: Vec[] = [];
for (const { x, side } of BOARDS) {
  const face = north + 0.035;
  const { half, low, high } = BOARD;
  box([x - half, low, north], [x + half, high, face], { sides: 'xXyYZ', fine: 14, skin: { colour: '#46544a', grain: 'mottled', depth: 0.2, gloss: 0.05 }, tag: side < 0 ? 'pegs left' : 'pegs right' });
  for (const [a, b] of [[[x - half - 0.04, low - 0.04], [x + half + 0.04, low]], [[x - half - 0.04, high], [x + half + 0.04, high + 0.04]], [[x - half - 0.04, low], [x - half, high]], [[x + half, low], [x + half + 0.04, high]]] as const) box([a[0], a[1], north], [b[0], b[1], face + 0.018], { sides: 'xXyYZ', fine: 5 });
  const z = face + 0.02;
  const hang = (shape: THREE.BufferGeometry, dx: number, y: number, skin: Some['skin'], along: 0 | 1 | 2 = 1) => {
    piece(shape, [x + dx, y, z], { skin, along });
    return shape;
  };
  const peg = (dx: number, y: number) => {
    piece(rod([0, 0, -0.02], [0, 0.004, 0.035], 0.006, 6), [x + dx, y, z], { skin: 'steel' });
    pegs.push([x + dx, y, z]);
  };
  if (side < 0) {
    // A saw, two hammers, chisels, and a square.
    hang(sawn([[0, 0], [0.5, 0.055], [0.5, 0.1], [0, 0.17]], 0.004), -0.36, 2.66, 'steel', 0);
    hang(sawn([[-0.13, -0.02], [0.02, -0.01], [0.02, 0.18], [-0.09, 0.19], [-0.14, 0.12], [-0.1, 0.08]], 0.022, 0.006), -0.36, 2.66, 'panel');
    for (const [dx, r] of [[-0.5, 1], [-0.27, 0.8]] as const) {
      hang(rod([0, 0, 0], [0, 0.3 * r, 0], 0.013 * r, 10, 0.011 * r), dx, 2.1, 'panel');
      hang(new THREE.BoxGeometry(0.12 * r, 0.04 * r, 0.04 * r).translate(0, 0.3 * r, 0), dx, 2.1, 'iron');
      peg(dx - 0.03, 2.1 + 0.27 * r);
    }
    for (let i = 0; i < 5; i++) {
      const wide = 0.008 + i * 0.004;
      hang(turned([[0.011, 0], [0.016, 0.02], [0.013, 0.06], [0.017, 0.11], [0.008, 0.125]], 10), 0.06 + i * 0.105, 2.24, 'panel');
      hang(new THREE.BoxGeometry(wide * 2, 0.15, 0.004).translate(0, -0.075, 0), 0.06 + i * 0.105, 2.24, 'steel');
    }
    hang(new THREE.BoxGeometry(0.62, 0.022, 0.03), 0.25, 2.27, 'panel', 0);
    hang(sawn([[0, 0], [0.3, 0], [0.3, 0.035], [0.035, 0.035], [0.035, 0.2], [0, 0.2]], 0.004), 0.22, 2.68, 'steel');
    // Spanners, from small to large.
    for (let i = 0; i < 4; i++) {
      const s = 0.62 + i * 0.13;
      hang(sawn([[-0.01, 0.03], [-0.026, 0.0], [-0.026, -0.03], [-0.008, -0.012], [0.008, -0.012], [0.026, -0.03], [0.026, 0], [0.01, 0.03], [0.01, 0.2], [0.024, 0.225], [0.024, 0.255], [0.008, 0.24], [-0.008, 0.24], [-0.024, 0.255], [-0.024, 0.225], [-0.01, 0.2]].map(([a, b]) => [a! * s, b! * s]), 0.007), -0.48 + i * 0.115, 1.56, 'steel');
      peg(-0.48 + i * 0.115, 1.56 + 0.2 * s);
    }
    peg(0.18, 1.86);
    peg(0.42, 1.86);
    // A coil of rope.
    for (const r of [0.13, 0.118, 0.106]) hang(new THREE.TorusGeometry(r, 0.0085, 6, 32).translate(0, 0, (0.13 - r) * 0.6), 0.3, 1.66, 'rope');
  } else {
    // A plane, a drill with a crank and pliers. The light box hangs under them.
    hang(sawn([[-0.16, 0], [0.16, 0], [0.16, 0.05], [0.05, 0.055], [0.02, 0.11], [-0.03, 0.11], [-0.05, 0.055], [-0.16, 0.05]], 0.05, 0.006), -0.38, 2.6, 'panel', 0);
    hang(bent([[0, 0.3, 0], [0, 0.22, 0], [0.09, 0.2, 0], [0.09, 0.08, 0], [0, 0.06, 0], [0, -0.14, 0]], 0.0085, 40, 8), 0.0, 2.5, 'steel');
    hang(turned([[0.01, 0], [0.035, 0.012], [0.03, 0.03], [0.01, 0.035]], 14), 0, 2.8, 'panel');
    hang(rod([0, 0, 0], [0, 0.1, 0], 0.016, 12), 0.09, 2.59, 'panel');
    for (const [dx, y] of [[0.3, 2.56], [0.48, 2.6]] as const) {
      for (const s of [-1, 1]) hang(bent([[s * 0.008, 0.09, 0], [s * 0.012, 0.03, 0], [-s * 0.006, 0, 0], [-s * 0.03, -0.06, 0], [-s * 0.022, -0.15, 0]], 0.008, 16, 6), dx, y, dx < 0.4 ? 'oxblood' : 'iron');
      peg(dx, y + 0.02);
    }
    for (const [dx, y] of [[-0.41, 2.2], [0.09, 2.2], [0.45, 2.2], [0.45, 1.85], [0.45, 1.5]] as const) peg(dx, y);
  }
}

/* What stands around -------------------------------------------------------------------------- */

// Planks against the east wall, and brooms in the corner.
for (const [dx, wide, high, skin] of [[0, 0.16, 3.1, 'panel'], [0.13, 0.12, 2.7, 'crate'], [0.24, 0.2, 3.4, 'bench']] as const) {
  piece(new THREE.BoxGeometry(0.028, high, wide, 1, 12, 1).translate(0, high / 2, 0).rotateZ(-0.09), [east - 0.62 + dx * 0.3, 0, -14.2 + dx * 1.1], { skin });
}
// Pots with pencils and brushes, on the long bench and on the tables.
for (const at of [[X - 3.25, BENCH.top, back - 0.1], [X + 0.72, BENCH.top, back - 0.12], on('left', -0.02, -0.36), on('right', 0.36, -0.38)] as Vec[]) {
  piece(turned([[0.04, 0], [0.046, 0.004], [0.044, 0.1], [0.048, 0.106], [0.042, 0.106], [0.04, 0.012], [0, 0.01]], 18), at, { skin: 'brass' });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1;
    const lean = 0.012 + (i % 3) * 0.007;
    piece(rod([Math.cos(a) * 0.02, 0.012, Math.sin(a) * 0.02], [Math.cos(a) * (0.02 + lean), 0.17 + (i % 4) * 0.016, Math.sin(a) * (0.02 + lean)], 0.0042, 6), at, { skin: (['oxblood', 'panel', 'green', 'crate', 'walnut', 'panel'] as const)[i] });
  }
  box([at[0] - 0.035, at[1], at[2] - 0.035], [at[0] + 0.035, at[1] + 0.1, at[2] + 0.035], { sides: '', ghost: true, white: 0.4 });
}
// Notebooks and sheets of paper.
const pile = (at: Vec, turn: number, list: [w: number, d: number, h: number, skin: Some['skin']][]) => {
  let y = at[1];
  list.forEach(([w, d, h, skin], i) => {
    part(at[0], at[2], turn + (i % 2 ? 0.12 : -0.05), [0, y + h / 2, 0], [w, h, d], { sides: 'xXYzZ', fine: 14, skin });
    y += h;
  });
};
pile([X - 0.95, BENCH.top, back + 0.06], 0.3, [[0.3, 0.22, 0.03, 'oxblood'], [0.26, 0.2, 0.024, 'green'], [0.22, 0.17, 0.02, 'panel']]);
pile([X + 3.35, BENCH.top, back + 0.02], -0.2, [[0.32, 0.24, 0.035, 'green'], [0.28, 0.2, 0.026, 'oxblood']]);
pile([X - 1.62, BENCH.top, back + 0.14], -0.24, [[0.3, 0.21, 0.004, 'paper']]);


/** Where there is no tool yet, somebody has left a few things. They can go as soon as there is one. */
const corner = (x: number, z: number, turn: number) => {
  const at = from({ x, z, turn });
  return {
    put: (d: Vec, size: Vec, more: Partial<Some> = {}) => part(x, z, turn, [d[0], BENCH.top + d[1], d[2]], size, { sides: 'xXYzZ', fine: 12, ...more }),
    lay: (shape: THREE.BufferGeometry, [dx, y, dz]: Vec, skin: Some['skin'], along: 0 | 1 | 2 = 1) => piece(shape, at(dx, BENCH.top + y, dz), { skin, along, turn }),
    pull: (dx: number, y: number, dz: number) => pull(at(dx, BENCH.top + y, dz), [Math.sin(turn), 0, Math.cos(turn)]),
  };
};
{
  // A chest with small drawers, for whatever is smaller than a thumb.
  const { put, pull: knob } = corner(X - 4.0, back + 0.02, 0.2);
  put([0, 0.012, 0], [0.6, 0.024, 0.3], { skin: 'dark' });
  put([0, 0.2, 0], [0.57, 0.352, 0.272]);
  put([0, 0.386, 0], [0.6, 0.026, 0.3], { skin: 'panel' });
  for (const [y, h, many] of [[0.33, 0.066, 4], [0.254, 0.07, 3], [0.168, 0.084, 2], [0.07, 0.096, 1]] as const)
    for (let i = 0; i < many; i++) {
      const wide = 0.545 / many;
      const dx = -0.2725 + (i + 0.5) * wide;
      put([dx, y, 0.139], [wide - 0.007, h, 0.01], { sides: 'xXyYZ', skin: 'panel' });
      for (const s of many === 1 ? [-1, 1] : [0]) knob(dx + s * 0.16, y, 0.146);
    }
}
{
  // A plane, and what it has taken off.
  const { lay } = corner(X - 2.36, back + 0.06, 0.32);
  lay(sawn([[-0.2, 0], [0.2, 0], [0.2, 0.052], [0.075, 0.056], [0.05, 0.075], [-0.05, 0.06], [-0.2, 0.052]], 0.068, 0.005), [0, 0, 0], 'panel', 0);
  lay(turned([[0.012, 0], [0.024, 0.014], [0.026, 0.03], [0.012, 0.044], [0, 0.046]], 16), [0.135, 0.052, 0], 'dark');
  lay(sawn([[-0.03, 0], [0.03, 0], [0.024, 0.05], [-0.012, 0.094], [-0.05, 0.1], [-0.052, 0.082], [-0.026, 0.05]], 0.022, 0.006), [-0.13, 0.05, 0], 'dark');
  lay(new THREE.BoxGeometry(0.004, 0.13, 0.05).rotateZ(0.62), [0.012, 0.085, 0], 'steel');
  lay(turned([[0.014, -0.02], [0.016, 0.02]], 12).rotateX(Math.PI / 2), [0.028, 0.074, 0], 'brass');
  for (const [dx, dz, r, turns, lean] of [[0.27, 0.04, 0.019, 5.4, 0.4], [0.33, -0.05, 0.023, 4.6, 1.5], [0.245, 0.115, 0.017, 6, 2.4], [0.39, 0.055, 0.015, 5, 0.9], [0.12, 0.13, 0.021, 4.2, 2.9]] as const) lay(band(r, 0.0016, turns / 2, 0.034, 20).rotateY(lean), [dx, r, dz], 'crate', 0);
}
{
  // A box to carry tools in, with a bar to carry it by.
  const { put, lay } = corner(X + 2.42, back + 0.04, -0.16);
  for (const s of [-1, 1]) {
    lay(sawn([[-0.14, 0], [0.14, 0], [0.14, 0.12], [0.036, 0.29], [-0.036, 0.29], [-0.14, 0.12]], 0.018, 0.002).rotateY(Math.PI / 2), [s * 0.27, 0.004, 0], 'bench');
    put([0, 0.066, s * 0.132], [0.52, 0.124, 0.014], { sides: 'xXyYzZ', skin: 'bench' });
  }
  put([0, 0.012, 0], [0.52, 0.016, 0.25], { sides: 'Y', skin: 'dark' });
  lay(rod([-0.29, 0, 0], [0.29, 0, 0], 0.014, 14, 0.014, 5), [0, 0.262, 0], 'panel', 0);
  for (const [dx, dz, lean, high, skin] of [[-0.19, -0.06, -0.2, 0.25, 'panel'], [-0.11, 0.05, 0.16, 0.22, 'oxblood'], [0.02, -0.04, -0.12, 0.24, 'green'], [0.12, 0.06, 0.24, 0.21, 'panel'], [0.2, -0.03, 0.1, 0.23, 'oxblood']] as const) {
    lay(turned([[0.009, 0], [0.013, 0.03], [0.011, 0.07], [0.016, 0.1], [0.012, 0.118], [0, 0.122]], 12).translate(0, high - 0.122, 0).rotateZ(-lean), [dx, 0.02, dz], skin);
    lay(rod([0, 0, 0], [0, high - 0.118, 0], 0.0045, 8).rotateZ(-lean), [dx, 0.02, dz], 'steel');
  }
}

/** A round clock between the beams, over the middle window. */
export const CLOCK = { x: X, y: 4.57, r: 0.27 } as const;
box([X - 0.33, CLOCK.y - 0.33, north], [X + 0.33, CLOCK.y + 0.33, north + 0.03], { sides: 'xXyYZ', fine: 7, skin: 'dark', tag: 'dial' });

/* Lamps --------------------------------------------------------------------------------------- */

/** Enamel shades on long cords: over the tables, and over the long bench. */
export const LAMPS: { at: Vec; r: number }[] = [
  ...[-0.75, 0.75].map((d) => ({ at: [TABLES.left.x + d, 2.5, TABLES.left.z + 0.05] as Vec, r: 0.21 })),
  ...[-0.75, 0.75].map((d) => ({ at: [TABLES.right.x + d, 2.5, TABLES.right.z + 0.05] as Vec, r: 0.21 })),
  ...[-3.65, -1.2, 1.2, 3.65].map((d) => ({ at: [X + d, 2.42, north + 0.72] as Vec, r: 0.17 })),
];
for (const { at: [x, y, z], r } of LAMPS) {
  piece(rod([0, 0.2, 0], [0, top - y - 0.12, 0], 0.006, 6, 0.006, 8), [x, y, z], { skin: 'iron' });
  piece(turned([[0.018, 0.22], [0.034, 0.2], [0.036, 0.12], [0.05, 0.1], [0.046, 0.085]], 16), [x, y, z], { skin: 'brass' });
  piece(turned([[0.02, 0], [0.05, 0.012], [0.05, 0.03]], 16), [x, top - 0.18, z], { skin: 'brass' });
  box([x - r * 0.7, y + 0.02, z - r * 0.7], [x + r * 0.7, y + 0.05, z + r * 0.7], { sides: '', ghost: true, white: 0.5 });
}

/* The tools themselves stop the light too ------------------------------------------------------ */

/** Where the nose of the stapler is, seen from the pile of paper, and which way it looks. */
export const STAPLER = { x: -0.082, z: -0.11, turn: -0.62 } as const;
export const SCREEN = { at: on('right', -1.08, -0.3), turn: 0.42, wide: 0.52, high: 0.39, up: 0.2 } as const;
for (const [id, { at, turn, size }] of Object.entries(SPOTS) as [Spot, { at: Vec; turn: number; size: Vec }][]) {
  const [w, h, d] = size;
  // Roughly: most of them are thinner than the room they take.
  const share = { random: [0.85, 0.7, 0.8], pdf: [0.8, 0.75, 0.75], crop: [1, 0.3, 1], convert: [0.6, 0.75, 0.5], metadata: [0.9, 0.12, 0.9], hide: [0.8, 0.62, 0.08], xray: [0.98, 0.92, 0.9], lock: [1, 1, 1], cut: [0.94, 0.4, 0.7], pages: [0.37, 0.12, 0.85], post: [0.94, 0.7, 0.5], trunk: [0.94, 0.86, 0.92] }[id] as Vec;
  const low = id === 'hide' ? 0.62 : 0.004;
  part(at[0], at[2], turn, [0, at[1] + low + (h * share[1]) / 2, 0], [w * share[0], h * share[1], d * share[2]], { sides: 'xXYzZ', fine: 4, ghost: true, white: 0.35 });
}
{
  const { at, turn, wide, high, up } = SCREEN;
  part(at[0], at[2], turn, [0, at[1] + up + high / 2, 0], [wide, high, 0.012], { sides: 'zZ', fine: 8, ghost: true, white: 0.8 });
}
{
  // The stapler reaches over the pile from behind, and is much narrower than it.
  const { at, turn } = SPOTS.pages;
  const { x, z, turn: its } = STAPLER;
  part(at[0], at[2], turn, [x - Math.cos(its) * 0.1, at[1] + 0.022, z + Math.sin(its) * 0.1], [0.15, 0.032, 0.04], { sides: 'xXYzZ', fine: 4, ghost: true, white: 0.35 });
}

// The tubes go on up the wall. One of them leaves through the roof, and the other one along the wall to the next house.
{
  const { at } = SPOTS.post;
  const { r, apart, top: end } = TUBES;
  const [a, b, z] = [at[0] - apart, at[0] + apart, at[2]];
  const from = BENCH.top + end;
  const along = 4.62;
  const cuff = (x: number, y: number) => {
    piece(turned([[r, -0.02], [r + 0.012, -0.02], [r + 0.014, 0], [r + 0.012, 0.02], [r, 0.02]], 20), [x, y, z], { skin: 'brass' });
    box([x - 0.014, y - 0.012, north], [x + 0.014, y + 0.012, z - r], { sides: 'xXyY', skin: 'iron' });
  };
  piece(rod([0, 0, 0], [0, top - from, 0], r, 18, r, 8), [a, from, z], { skin: 'brass' });
  for (const y of [2.75, 3.65, 4.55]) cuff(a, y);
  piece(turned([[r, -0.03], [r + 0.05, -0.012], [r + 0.052, 0]], 20), [a, top, z], { skin: 'brass' });
  piece(rod([0, 0, 0], [0, along - 0.28 - from, 0], r, 18, r, 6), [b, from, z], { skin: 'brass' });
  for (const y of [2.75, 3.65]) cuff(b, y);
  piece(bent([[0, -0.28, 0], [0, -0.16, 0], [0.047, -0.047, 0], [0.16, 0, 0], [0.28, 0, 0]], r, 16, 18), [b, along, z], { skin: 'brass' });
  piece(rod([0, 0, 0], [east - b - 0.28, 0, 0], r, 18, r, 8), [b + 0.28, along, z], { skin: 'brass', along: 0 });
  for (const x of [b + 0.9, b + 2, b + 3.1]) piece(turned([[r, -0.02], [r + 0.012, -0.02], [r + 0.014, 0], [r + 0.012, 0.02], [r, 0.02]], 20).rotateZ(Math.PI / 2), [x, along, z], { skin: 'brass' });
}

/* Light --------------------------------------------------------------------------------------- */

const panes = WINDOWS.map((x): Source => ({ kind: 'pane', points: [4, 7], at: [x, (WINDOW.sill + WINDOW.spring + 0.72) / 2, north - WINDOW.deep + 0.02], across: [WINDOW.half * 2, 0, 0], up: [0, WINDOW.spring + 0.72 - WINDOW.sill, 0], power: 0.85 }));
const above: Source = { kind: 'pane', points: [5, 16], at: [ROOF.x, top + 0.27, ROOF.z], across: [ROOF.wide, 0, 0], up: [0, 0, ROOF.deep], power: 1.15 };
const [cos, sin] = [Math.cos(SCREEN.turn), Math.sin(SCREEN.turn)];
const screen: Source = { kind: 'pane', points: [4, 4], at: [SCREEN.at[0] + sin * 0.02, SCREEN.at[1] + SCREEN.up + SCREEN.high / 2, SCREEN.at[2] + cos * 0.02], across: [cos * SCREEN.wide, 0, -sin * SCREEN.wide], up: [0, SCREEN.high, 0] };

const infront = (id: Spot, up: number, out: number): Vec => {
  const { at, turn } = SPOTS[id];
  return [at[0] + Math.sin(turn) * out, at[1] + up, at[2] + Math.cos(turn) * out];
};
plan.finish({
  walls: ROOM,
  holes: {
    roof: ([x, , z]) => Math.abs(x - ROOF.x) < ROOF.wide / 2 && Math.abs(z - ROOF.z) < ROOF.deep / 2,
    north: ([x, y]) => inWindow(x, y),
  },
  lights: [[...panes, above], LAMPS.map(({ at, r }): Source => ({ kind: 'shade', at, power: r > 0.2 ? 1 : 0.62 })), [screen]],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [2, 'all'], [1, 'bounced']],
  probes: () => ({
    random: infront('random', 0.3, 0.3), pdf: infront('pdf', 0.36, 0.36), crop: infront('crop', 0.22, 0.2), convert: infront('convert', 0.36, 0.3), metadata: infront('metadata', 0.3, 0.26),
    hide: infront('hide', 1.2, 0.4), xray: infront('xray', 0.36, 0.3), lock: infront('lock', 0.6, 0.5), cut: infront('cut', 0.2, 0.2), pages: infront('pages', 0.16, 0.24), post: infront('post', 0.5, 0.34), trunk: infront('trunk', 0.55, 0.5), screen: [SCREEN.at[0] + sin * 0.2, SCREEN.at[1] + 0.4, SCREEN.at[2] + cos * 0.2],
    clock: [X, CLOCK.y, north + 0.3], lamp: [TABLES.left.x, 2.5, TABLES.left.z + 0.4],
  }),
});
