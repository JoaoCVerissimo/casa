/** The plan of the gym. See `src/casa/plan.ts` for how plans work. Run `pnpm bake gym` after changing it. */
import * as THREE from 'three';
import { DOOR, DOORS, WALL } from '../casa/house.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, inward, ring, rod, sawn, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';

export const plan = new Plan('panel');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];
const ALL = 'xXyYzZ';

export const MAPLE: Skin = { colour: '#a5835e', grain: 'straight', depth: 0.4, gloss: 0.66 };
export const PLASTER: Skin = { colour: '#d9c8a6', grain: 'mottled', depth: 0.07, gloss: 0 };
/** The boards of the vault, and those along the walls. */
export const PINE: Skin = { colour: '#83664b', grain: 'straight', depth: 0.32, gloss: 0.16 };
export const WAINSCOT: Skin = { colour: '#674b37', grain: 'straight', depth: 0.34, gloss: 0.4 };
const HIDE: Skin = { colour: '#74472f', grain: 'leather', depth: 0.42, gloss: 0.42 };
const MATTED: Skin = { colour: '#343e2c', grain: 'leather', depth: 0.4, gloss: 0.3 };
const ROPE: Skin = { colour: '#bfa06c', grain: 'leather', depth: 0.6, gloss: 0 };

/** The middle of the room is right behind its door. */
export const X = DOORS.gym.x;
export const ROOM = { west: X - 5.5, east: X + 5.5, north: -23.2, south: WALL.back, top: 6.3 } as const;
const { west, east, north, south, top } = ROOM;
const middle = (north + south) / 2;

/** The vault: where it begins, and the circle it is a part of. */
export const VAULT = { spring: 3.95, y: -1.647, r: 7.847 } as const;
const BEND = Math.asin((east - X) / VAULT.r);
/** How high the boards are, so far away from the middle. */
const above = (dx: number, less = 0) => VAULT.y + Math.sqrt((VAULT.r - less) ** 2 - dx ** 2);

/** Ribs under it, and a window to each side between any two of them. */
export const RIBS = [-9.86, -12.48, -15.1, -17.72, -20.34, -22.96] as const;
export const BAY = 2.62;
export const BAYS = RIBS.slice(1).map((z) => z + BAY / 2);
export const RIB = { wide: 0.2, deep: 0.25 } as const;

/** Windows with flat arches. `spring` is where the arch begins. */
export const WINDOW = { half: 0.84, sill: 2.28, spring: 3.4, top: 3.7, deep: 0.34 } as const;
const ARCH = (() => {
  const rise = WINDOW.top - WINDOW.spring;
  const r = (WINDOW.half ** 2 + rise ** 2) / (2 * rise);
  return { r, y: WINDOW.top - r, bend: Math.asin(WINDOW.half / r) };
})();
export const archAt = (dz: number): number => ARCH.y + Math.sqrt(Math.max(0, ARCH.r ** 2 - dz ** 2));
const inWindow = (z: number, y: number) => BAYS.some((c) => Math.abs(z - c) < WINDOW.half && y > WINDOW.sill && y < archAt(z - c));

/** Half a circle of glass, high up in the north. */
export const FAN = { r: 1.75, y: 3.55, deep: 0.34 } as const;
const inFan = (x: number, y: number) => y > FAN.y && Math.hypot(x - X, y - FAN.y) < FAN.r;

const hole = { wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, many: BAYS.length, apart: BAY } as const;
export const OPENINGS: Opening[] = [west, east].map((x) => ({ kind: 'window', at: [x, (WINDOW.top + WINDOW.sill) / 2, BAYS[2]!], ...hole }));

/** The mat in the middle. Whoever trains there needs a camera to walk around it, so nothing stands closer to it than 4.4 metres. */
export const MAT = { x: X, z: BAYS[2]!, half: 1.38, high: 0.055 } as const;

/* The shell ----------------------------------------------------------------------------------- */

box([west - 0.2, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: MAPLE, tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: PLASTER, tag: 'north' });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 4, skin: PLASTER, tag: 'south' });
box([west - 0.02, 0, north], [west, 4.1, south], { sides: 'X', fine: 5, skin: PLASTER, tag: 'west' });
box([east, 0, north], [east + 0.02, 4.1, south], { sides: 'x', fine: 5, skin: PLASTER, tag: 'east' });

/** The vault is one bent sheet of boards. Light only knows boxes, so for the light there are steps right above it. */
piece(inward(new THREE.CylinderGeometry(VAULT.r, VAULT.r, south - north, 44, 30, true, -BEND, BEND * 2).rotateX(-Math.PI / 2)), [X, VAULT.y, middle], { skin: PINE, along: 2, tag: 'vault' });
const STEPS = 24;
for (let i = 0; i < STEPS; i++) {
  const [a, b] = [i, i + 1].map((k) => -5.5 + (11 * k) / STEPS) as [number, number];
  box([X + a, Math.max(above(a), above(b)) + 0.02, north], [X + b, top + 0.3, south], { sides: 'y', fine: 1.6, ghost: true, skin: PINE });
}

const arc = (r: number, bend: number, steps: number): [number, number][] => Array.from({ length: steps + 1 }, (_, i) => {
  const a = bend * (1 - (2 * i) / steps);
  return [Math.sin(a) * r, Math.cos(a) * r];
});
/** A band that follows a circle, as wide as `wide`. */
const band = (r: number, wide: number, bend: number, deep: number, steps: number, bevel = 0) => sawn([...arc(r, bend, steps), ...arc(r - wide, bend, steps).reverse()], deep, bevel);

for (const z of RIBS) {
  const { wide, deep } = RIB;
  piece(band(VAULT.r + 0.01, deep, BEND, wide, 40), [X, VAULT.y, z], { skin: 'dark', along: 0 });
  // A thinner board underneath makes it look less like a plank.
  piece(band(VAULT.r - deep + 0.001, 0.045, BEND, wide * 0.6, 40), [X, VAULT.y, z], { skin: 'panel', along: 0 });
  for (let i = 0; i < 16; i++) {
    const [a, b] = [i, i + 1].map((k) => -5.5 + (11 * k) / 16) as [number, number];
    box([X + a, Math.max(above(a, deep), above(b, deep)) + 0.01, z - wide / 2 + 0.015], [X + b, Math.max(above(a), above(b)) + 0.02, z + wide / 2 - 0.015], { sides: 'yzZ', fine: 2, ghost: true, skin: 'dark' });
  }
  // The posts they stand on.
  for (const s of [-1, 1]) {
    const wall = s < 0 ? west : east;
    const post = (out: number, half: number, low: number, high: number, some: Partial<Some> = {}) =>
      box([wall, low, Math.max(north, z - half)], [wall - s * out, high, Math.min(south, z + half)], { sides: s < 0 ? 'XyYzZ' : 'xyYzZ', fine: 5, skin: 'dark', ...some });
    post(0.15, 0.13, 0.3, 3.68);
    post(0.2, 0.18, 0, 0.3);
    post(0.18, 0.155, 3.62, 3.68, { skin: 'panel' });
    post(0.24, 0.17, 3.68, 3.86);
    post(0.3, 0.2, 3.86, 3.96, { skin: 'panel' });
  }
}

/** Iron rods keep the walls from falling over. The lamps hang on them. */
export const RODS = RIBS.slice(1, 5);
for (const z of RODS) {
  piece(rod([west + 0.2, 0, 0], [east - 0.2, 0, 0], 0.013, 8, 0.013, 12), [0, 4.02, z], { skin: 'iron', along: 0 });
  for (const s of [-1, 1]) piece(turned([[0.013, -0.09], [0.026, -0.075], [0.026, 0.075], [0.013, 0.09]], 10).rotateZ(Math.PI / 2), [X + s * 1.2, 4.02, z], { skin: 'iron', along: 0 });
}
for (const s of [-1, 1]) {
  const wall = s < 0 ? west : east;
  const run = (out: number, low: number, high: number, some: Partial<Some>) => box([wall, low, north], [wall - s * out, high, south], { sides: s < 0 ? 'XyY' : 'xyY', fine: 4, ...some });
  // Boards up to the windows, with a rail on top and a skirting underneath.
  run(0.025, 0, 2.1, { along: 1, skin: WAINSCOT, tag: 'boards' });
  run(0.05, 0, 0.2, { skin: 'dark' });
  run(0.075, 2.1, 2.15, { skin: 'dark' });
  run(0.05, 2.02, 2.1, { skin: 'dark' });
  run(0.1, 3.84, 3.97, { skin: 'dark' });
}
box([west, 0, north], [east, 2.1, north + 0.025], { sides: 'Z', fine: 5, along: 1, skin: WAINSCOT, tag: 'boards' });
box([west, 0, north], [east, 0.2, north + 0.05], { sides: 'ZY', fine: 4, skin: 'dark' });
box([west, 2.1, north], [east, 2.15, north + 0.075], { sides: 'yZY', fine: 5, skin: 'dark' });
box([west, 2.02, north], [east, 2.1, north + 0.05], { sides: 'yZ', fine: 5, skin: 'dark' });
{
  // The same in the south, with a door in it.
  const [a, b] = [X - DOOR.wide / 2 - DOOR.frame, X + DOOR.wide / 2 + DOOR.frame];
  for (const [c, d] of [[west, a], [b, east]] as const) {
    box([c, 0, south - 0.025], [d, 2.1, south], { sides: 'z', fine: 5, along: 1, skin: WAINSCOT, tag: 'boards' });
    box([c, 0, south - 0.05], [d, 0.2, south], { sides: 'zY', fine: 4, skin: 'dark' });
    box([c, 2.1, south - 0.075], [d, 2.15, south], { sides: 'yzY', fine: 4, skin: 'dark' });
    box([c, 2.02, south - 0.05], [d, 2.1, south], { sides: 'yz', fine: 4, skin: 'dark' });
  }
  for (const s of [-1, 1]) box([X + s * (DOOR.wide / 2), 0, south - 0.06], [X + s * (DOOR.wide / 2 + DOOR.frame), DOOR.high + DOOR.frame, south], { sides: 'xXyYz', fine: 6, skin: 'dark' });
  box([X - DOOR.wide / 2, DOOR.high, south - 0.06], [X + DOOR.wide / 2, DOOR.high + DOOR.frame, south], { sides: 'yYz', fine: 6, skin: 'dark' });
  box([a - 0.05, DOOR.high + DOOR.frame, south - 0.1], [b + 0.05, DOOR.high + DOOR.frame + 0.06, south], { sides: 'xXyYz', fine: 6 });
  // Shut, as far as the light is concerned.
  box([X - DOOR.wide / 2, 0, south - 0.01], [X + DOOR.wide / 2, DOOR.high, south], { sides: 'z', fine: 3, ghost: true, skin: 'walnut' });
}

/* The windows --------------------------------------------------------------------------------- */

for (const s of [-1, 1]) {
  const wall = s < 0 ? west : east;
  const { half, sill, spring, deep } = WINDOW;
  const out = wall + s * deep;
  const facing = s < 0 ? 'X' : 'x';
  for (const c of BAYS) {
    // What you see of the wall in the opening.
    for (const k of [-1, 1]) box([wall + s * 0.001, sill, c + k * half], [out, spring, c + k * (half + 0.03)], { sides: k < 0 ? 'Z' : 'z', fine: 5, skin: PLASTER });
    piece(inward(new THREE.CylinderGeometry(ARCH.r, ARCH.r, deep - 0.002, 12, 2, true, -ARCH.bend, ARCH.bend * 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2)), [wall + (s * deep) / 2, ARCH.y, c], { skin: PLASTER });
    box([out, sill - 0.05, c - half - 0.13], [wall - s * 0.09, sill, c + half + 0.13], { sides: `${facing}yYzZ`, fine: 6, skin: 'panel' });
    box([wall, sill - 0.11, c - half - 0.09], [wall - s * 0.03, sill - 0.05, c + half + 0.09], { sides: `${facing}yzZ`, fine: 5, skin: 'dark' });
    // A wooden frame around it.
    for (const k of [-1, 1]) box([wall, sill, c + k * half], [wall - s * 0.035, spring + 0.02, c + k * (half + 0.09)], { sides: `${facing}zZ`, fine: 5, skin: 'dark' });
    piece(band(ARCH.r + 0.09, 0.09, ARCH.bend * 1.07, 0.036, 14).rotateY(Math.PI / 2), [wall - s * 0.018, ARCH.y, c], { skin: 'dark', along: 2 });
    // The window itself: thin bars, which is what draws the pattern on the floor.
    const x = out - s * 0.07;
    const bar = (z0: number, y0: number, z1: number, y1: number, thick: number) => box([x - thick / 2, y0, z0], [x + thick / 2, y1, z1], { sides: `${facing}yYzZ`, fine: 4, skin: 'walnut', tag: 'glazing' });
    for (const k of [-1, 1]) bar(c + k * half - (k > 0 ? 0.05 : 0), sill, c + k * half + (k > 0 ? 0 : 0.05), spring + 0.02, 0.05);
    bar(c - half, sill, c + half, sill + 0.06, 0.05);
    piece(band(ARCH.r, 0.05, ARCH.bend * 0.99, 0.05, 14).rotateY(Math.PI / 2), [x, ARCH.y, c], { skin: 'walnut', along: 2, tag: 'glazing' });
    for (const t of [-0.5, 0, 0.5]) bar(c + t * half - 0.013, sill, c + t * half + 0.013, archAt(t * half) - 0.02, 0.028);
    for (const t of [1, 2]) bar(c - half, sill + (t * (WINDOW.top - sill)) / 3 - 0.013, c + half, sill + (t * (WINDOW.top - sill)) / 3 + 0.013, 0.028);
  }
}
{
  // The big one in the north, like a slice of an orange.
  const { r, y, deep } = FAN;
  const z = north - deep;
  piece(inward(new THREE.CylinderGeometry(r, r, deep - 0.002, 30, 2, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2)), [X, y, north - deep / 2], { skin: PLASTER });
  box([X - r - 0.2, y - 0.07, z], [X + r + 0.2, y, north + 0.09], { sides: 'xXyYZ', fine: 6 });
  box([X - r - 0.14, y - 0.13, north], [X + r + 0.14, y - 0.07, north + 0.04], { sides: 'xXyZ', fine: 5, skin: 'dark' });
  const half = (radius: number, wide: number, thick: number, at: number, some: Parameters<typeof piece>[2]) => piece(band(radius, wide, Math.PI / 2, thick, 34), [X, y, at], some);
  half(r + 0.12, 0.12, 0.04, north + 0.02, { skin: 'dark', along: 0 });
  half(r, 0.055, 0.05, z + 0.07, { skin: 'walnut', along: 0, tag: 'glazing' });
  half(r * 0.42, 0.03, 0.03, z + 0.07, { skin: 'walnut', along: 0, tag: 'glazing' });
  half(r * 0.74, 0.022, 0.026, z + 0.07, { skin: 'walnut', along: 0, tag: 'glazing' });
  box([X - r, y, z + 0.045], [X + r, y + 0.055, z + 0.095], { sides: 'YZ', fine: 5, skin: 'walnut', tag: 'glazing' });
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const from = i % 2 ? 0.42 : 0.4;
    piece(rod([Math.cos(a) * r * from, Math.sin(a) * r * from, 0], [Math.cos(a) * r * 0.985, Math.sin(a) * r * 0.985, 0], 0.012, 6, 0.012, 4), [X, y, z + 0.07], { skin: 'walnut', tag: 'glazing' });
  }
  piece(rod([0, 0, 0], [0, r * 0.41, 0], 0.012, 6), [X, y, z + 0.07], { skin: 'walnut', tag: 'glazing' });
}

/* The mat ------------------------------------------------------------------------------------- */

box([MAT.x - MAT.half, 0, MAT.z - MAT.half], [MAT.x + MAT.half, MAT.high, MAT.z + MAT.half], { sides: 'xXYzZ', fine: 16, skin: MATTED, tag: 'mat' });

/* Along the wall in the north ----------------------------------------------------------------- */

/** Bars to climb on, or to hang from. */
{
  const [many, wide] = [4, 0.94];
  const from = X - (many * wide) / 2;
  const [a, b] = [north + 0.07, north + 0.2];
  for (let i = 0; i <= many; i++) {
    const x = from + i * wide;
    box([x - 0.022, 0, a], [x + 0.022, 2.44, b], { sides: 'xXYZ', fine: 6, skin: 'bench' });
  }
  for (let i = 0; i < many; i++)
    for (let k = 0; k < 14; k++) {
      const high = 0.2 + k * 0.165;
      const x = from + i * wide;
      piece(rod([x + 0.022, 0, 0], [x + wide - 0.022, 0, 0], 0.0185, 8, 0.0185, 3).scale(1, 1.2, 0.86), [0, high, b - (k === 13 ? -0.02 : 0.045)], { skin: 'bench', along: 0 });
      if (!i) box([from, high - 0.02, b - 0.056], [from + many * wide, high + 0.02, b - 0.034], { sides: '', ghost: true, white: 0.4 });
    }
}

/** The board that counts. What it shows is up to `board.ts`. */
export const BOARD = { x: X, y: 2.98, wide: 2.84, high: 0.74, z: north + 0.12 } as const;
{
  const { x, y, wide, high, z } = BOARD;
  const [w, h] = [wide / 2, high / 2];
  box([x - w, y - h, north], [x + w, y + h, z], { sides: 'xXyYZ', fine: 10, skin: 'dark', tag: 'score' });
  for (const [a, b] of [[[x - w - 0.05, y + h], [x + w + 0.05, y + h + 0.05]], [[x - w - 0.05, y - h - 0.05], [x + w + 0.05, y - h]], [[x - w - 0.05, y - h], [x - w, y + h]], [[x + w, y - h], [x + w + 0.05, y + h]]] as const) box([a[0], a[1], north], [b[0], b[1], z + 0.03], { sides: ALL, fine: 7 });
}

export const CLOCK = { x: X, y: 5.68, r: 0.2 } as const;

/** An old chart of the muscles, rolled down from a nail. */
export const CHART = { x: X + 3.18, y: 1.93, wide: 1.16, high: 1.62, z: north + 0.1 } as const;
{
  const { x, y, wide, high, z } = CHART;
  box([x - wide / 2, y - high / 2, z - 0.004], [x + wide / 2, y + high / 2, z], { sides: 'Z', fine: 16, skin: 'paper', tag: 'chart' });
  for (const [k, more] of [[1, 0.05], [-1, 0.07]] as const) {
    piece(rod([-wide / 2 - more, 0, 0], [wide / 2 + more, 0, 0], 0.017, 12, 0.017, 6), [x, y + k * (high / 2), z], { skin: 'walnut', along: 0 });
    for (const s of [-1, 1]) piece(ball(0.026, 12, 9), [x + s * (wide / 2 + more), y + k * (high / 2), z], { skin: 'walnut' });
  }
  for (const s of [-1, 1]) piece(rod([s * (wide / 2 - 0.1), 0.012, 0], [0, 0.2, -0.03], 0.0035, 5), [x, y + high / 2, z], { skin: ROPE });
  piece(ball(0.014, 10, 8), [x, y + high / 2 + 0.2, z - 0.03], { skin: 'brass' });
}

/** Clubs for swinging, on a rack. */
{
  const [x0, x1, y] = [X - 4.55, X - 2.75, 1.32];
  box([x0, y, north + 0.025], [x1, y + 0.07, north + 0.17], { sides: 'xXyYZ', fine: 7, skin: 'walnut' });
  box([x0, y + 0.42, north + 0.025], [x1, y + 0.48, north + 0.15], { sides: 'xXyYZ', fine: 7, skin: 'walnut' });
  for (let i = 0; i < 9; i++) {
    const x = x0 + 0.1 + (i * (x1 - x0 - 0.2)) / 8;
    const size = 1 - Math.abs(i - 4) * 0.045;
    // They hang upside down, by the knob at the end of the handle.
    piece(turned([[0.0, -0.12], [0.03, -0.118], [0.05, -0.09], [0.053, -0.02], [0.042, 0.1], [0.026, 0.24], [0.0145, 0.36], [0.013, 0.42], [0.022, 0.445], [0.024, 0.46], [0.014, 0.476], [0, 0.478]].map(([r, h]) => [r! * size, h! * size + 0.07]) as [number, number][], 14), [x, y, north + 0.115], { skin: i % 2 ? 'bench' : 'crate' });
  }
  for (let i = 0; i < 9; i++) box([x0 + 0.06 + (i * (x1 - x0 - 0.2)) / 8, y - 0.04, north + 0.08], [x0 + 0.14 + (i * (x1 - x0 - 0.2)) / 8, y + 0.22, north + 0.15], { sides: '', ghost: true, white: 0.4 });
}
/** Medicine balls, on a shelf along the floor. */
{
  const [x0, x1] = [X - 4.7, X - 2.6];
  box([x0, 0.13, north + 0.03], [x1, 0.17, north + 0.44], { sides: ALL, fine: 6, skin: 'walnut' });
  for (const x of [x0 + 0.03, x1 - 0.07]) box([x, 0, north + 0.05], [x + 0.04, 0.13, north + 0.42], { sides: 'xXZ', fine: 5, skin: 'walnut' });
  box([x0, 0.17, north + 0.4], [x1, 0.22, north + 0.43], { sides: 'yYzZ', fine: 5, skin: 'walnut' });
  [0.17, 0.155, 0.185, 0.16, 0.175].forEach((r, i) => {
    const x = x0 + 0.23 + i * 0.41;
    piece(ball(r, 22, 16).rotateZ(i * 0.7), [x, 0.17 + r, north + 0.225], { skin: i % 2 ? HIDE : 'oxblood' });
    box([x - r * 0.62, 0.17 + r * 0.4, north + 0.225 - r * 0.62], [x + r * 0.62, 0.17 + r * 1.6, north + 0.225 + r * 0.62], { sides: '', ghost: true, white: 0.3 });
  });
}

/* What hangs from the ribs -------------------------------------------------------------------- */

{
  const z = RIBS[4];
  // Two ropes, each with a knot at the end.
  for (const [k, dx] of [-2.7, -3.2].entries()) {
    const high = above(dx, RIB.deep) - 0.03;
    const low = 0.42 + k * 0.05;
    piece(rod([0, low, 0], [0, high, 0], 0.0185, 9, 0.0185, 18), [X + dx, 0, z], { skin: ROPE });
    piece(turned([[0.0, low - 0.09], [0.026, low - 0.085], [0.024, low - 0.03], [0.043, low - 0.015], [0.046, low + 0.02], [0.03, low + 0.05], [0.0185, low + 0.06]], 12), [X + dx, 0, z], { skin: ROPE });
    piece(turned([[0.0195, high - 0.14], [0.026, high - 0.13], [0.026, high - 0.02], [0.012, high]], 12), [X + dx, 0, z], { skin: 'brass' });
  }
  // Two rings, on straps.
  for (const dx of [2.12, 2.62]) {
    const high = above(dx, RIB.deep) - 0.03;
    piece(ring(0.105, 0.0155, 32, 10), [X + dx, 2.93, z], { skin: 'bench', along: 0 });
    piece(new THREE.BoxGeometry(0.034, high - 3.03, 0.005, 1, 14, 1).translate(0, (high + 3.03) / 2, 0), [X + dx, 0, z], { skin: ROPE });
    piece(new THREE.BoxGeometry(0.05, 0.036, 0.016), [X + dx, 3.3, z], { skin: 'iron' });
  }
}
/** A leather bag that does not hit back. It hangs from a chain. */
export const BAG = { x: X + 4.42, z: RIBS[3], low: 0.72, high: 1.86, r: 0.175 } as const;
{
  const { x, z, low, high, r } = BAG;
  const up = above(x - X, RIB.deep) - 0.02;
  piece(turned([[0, low], [r * 0.7, low + 0.004], [r * 0.96, low + 0.035], [r, low + 0.08], [r * 1.02, (low + high) / 2 - 0.2], [r, high - 0.08], [r * 0.97, high - 0.03], [r * 0.8, high], [0, high + 0.004]], 28), [x, 0, z], { skin: HIDE });
  for (const y of [low + 0.09, high - 0.1]) piece(turned([[r * 1.0, y - 0.018], [r * 1.04, y - 0.014], [r * 1.04, y + 0.014], [r * 1.0, y + 0.018]], 28), [x, 0, z], { skin: 'dark' });
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + 0.4;
    piece(rod([Math.cos(a) * r * 0.86, high - 0.02, Math.sin(a) * r * 0.86], [0, high + 0.27, 0], 0.006, 5), [x, 0, z], { skin: 'iron' });
  }
  for (let y = high + 0.28; y < up; y += 0.052) piece(ring(0.017, 0.005, 10, 5).scale(0.8, 1.5, 1).rotateY(Math.round(y / 0.052) % 2 ? Math.PI / 2 : 0), [x, y + 0.02, z], { skin: 'iron' });
  box([x - r * 0.7, low, z - r * 0.7], [x + r * 0.7, high, z + r * 0.7], { sides: '', ghost: true, white: 0.3 });
}

/* What stands around -------------------------------------------------------------------------- */

/** A low bench, the kind you find in every changing room. */
const bench = (x: number, z: number, turn: number, long: number) => {
  const put = (d: Vec, size: Vec, more: Partial<Some> = {}) => part(x, z, turn, d, size, { sides: ALL, ...more });
  for (const dz of [-0.11, 0, 0.11]) put([0, 0.44, dz], [long, 0.035, 0.095], { fine: 7, skin: 'bench' });
  for (const s of [-1, 1]) {
    put([s * (long / 2 - 0.22), 0.21, 0], [0.05, 0.42, 0.28], { sides: 'xXzZ', skin: 'walnut' });
    put([s * (long / 2 - 0.22), 0.02, 0], [0.07, 0.04, 0.36], { skin: 'walnut' });
  }
  put([0, 0.2, 0], [long - 0.44, 0.07, 0.03], { sides: 'yYzZ', skin: 'walnut' });
};
bench(west + 0.3, -15.4, Math.PI / 2, 2.1);
bench(east - 0.3, -20.7, Math.PI / 2, 2.1);
bench(X - 3.2, south - 0.34, 0, 2.2);
bench(X + 3.2, south - 0.34, 0, 2.2);

/** A horse, with two handles on its back. */
{
  const [x, z, turn] = [X + 3.75, -19.75, -0.42];
  const put = (shape: THREE.BufferGeometry, d: Vec, skin: Some['skin'], along: 0 | 1 | 2 = 1) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return piece(shape, [x + d[0] * c + d[2] * s, d[1], z - d[0] * s + d[2] * c], { skin, along, turn });
  };
  put(cushion(1.56, 0.3, 0.36, 0.13, 5), [0, 1.03, 0], HIDE, 0);
  put(new THREE.BoxGeometry(1.36, 0.05, 0.26), [0, 0.87, 0], 'walnut', 0);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) put(rod([s * 0.52, 0.86, k * 0.09], [s * 0.7, 0, k * 0.33], 0.034, 10, 0.045, 6), [0, 0, 0], 'bench');
    put(rod([s * 0.655, 0.2, -0.27], [s * 0.655, 0.2, 0.27], 0.02, 8), [0, 0, 0], 'bench', 2);
    // A handle: bent wood, with a foot at each end.
    put(bent([[s * 0.22, 1.15, -0.13], [s * 0.22, 1.27, -0.11], [s * 0.22, 1.315, 0], [s * 0.22, 1.27, 0.11], [s * 0.22, 1.15, 0.13]], 0.0175, 22, 10), [0, 0, 0], 'bench', 2);
    put(turned([[0.0, 0], [0.036, 0], [0.036, 0.012], [0.02, 0.03]], 12).translate(s * 0.22, 1.175, -0.128), [0, 0, 0], 'brass');
    put(turned([[0.0, 0], [0.036, 0], [0.036, 0.012], [0.02, 0.03]], 12).translate(s * 0.22, 1.175, 0.128), [0, 0, 0], 'brass');
  }
  part(x, z, turn, [0, 1.02, 0], [1.4, 0.24, 0.28], { sides: '', ghost: true, white: 0.3 });
}
/** A box to jump over, in four storeys, with leather on top. */
{
  const [x, z, turn] = [X - 3.95, -19.55, 0.36];
  const floors = [[0, 0.3], [0.305, 0.56], [0.565, 0.79], [0.795, 0.95]] as const;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const put = (shape: THREE.BufferGeometry, d: Vec, skin: Some['skin'], along: 0 | 1 | 2 = 1) => piece(shape, [x + d[0] * c + d[2] * s, d[1], z - d[0] * s + d[2] * c], { skin, along, turn });
  /** Half as wide as it is at some height. */
  const slope = (y: number): Vec => [0.72 - y * 0.12, y, 0.36 - y * 0.17];
  for (const [a, b] of floors) {
    const [p, q] = [slope(a), slope(b)];
    const g = new THREE.BoxGeometry(1, 1, 1, 6, 2, 3);
    const at = g.attributes.position!;
    for (let i = 0; i < at.count; i++) {
      const t = at.getY(i) + 0.5;
      at.setXYZ(i, at.getX(i) * 2 * (p[0] + (q[0] - p[0]) * t), a + (b - a) * t, at.getZ(i) * 2 * (p[2] + (q[2] - p[2]) * t));
    }
    g.computeVertexNormals();
    put(g, [0, 0, 0], 'bench', 0);
    for (const k of [-1, 1]) put(cushion(0.16, 0.036, 0.01, 0.005, 2), [0, (a + b) / 2 + 0.02, k * (slope((a + b) / 2)[2] + 0.001)], 'dark', 0);
  }
  put(cushion(1.28, 0.15, 0.46, 0.065, 4), [0, 1.02, 0], HIDE, 0);
  part(x, z, turn, [0, 0.52, 0], [1.24, 1.0, 0.46], { sides: '', ghost: true, white: 0.3 });
}

/** Old dumbbells with a globe at each end, from light to heavy. */
{
  const [a, b] = [-20.1, -18.05];
  const x = west + 0.08;
  for (const z of [a, b]) {
    box([x, 0, z - 0.03], [x + 0.06, 0.94, z + 0.03], { sides: 'XYzZ', fine: 6, skin: 'walnut' });
    box([x + 0.4, 0, z - 0.03], [x + 0.46, 0.62, z + 0.03], { sides: 'xXYzZ', fine: 6, skin: 'walnut' });
    box([x, 0.02, z - 0.02], [x + 0.46, 0.08, z + 0.02], { sides: 'XYzZ', fine: 6, skin: 'walnut' });
  }
  for (const [y, dx] of [[0.44, 0.24], [0.82, 0.02]] as const) {
    box([x + dx, y, a - 0.03], [x + dx + 0.24, y + 0.035, b + 0.03], { sides: ALL, fine: 7, skin: 'walnut' });
    box([x + dx + 0.215, y + 0.035, a - 0.03], [x + dx + 0.24, y + 0.065, b + 0.03], { sides: 'xXYzZ', fine: 6, skin: 'walnut' });
    for (let i = 0; i < 8; i++) {
      const r = (y > 0.6 ? 0.04 : 0.056) + i * 0.0022;
      const at: Vec = [x + dx + 0.12, y + 0.035 + r, a + 0.14 + i * 0.252];
      for (const s of [-1, 1]) piece(ball(r, 16, 12), [at[0], at[1], at[2] + s * (0.052 + r * 0.8)], { skin: 'iron' });
      piece(rod([0, 0, -0.07], [0, 0, 0.07], 0.0145, 10), at, { skin: 'iron', along: 2 });
      box([at[0] - r * 0.7, at[1] - r, at[2] - 0.05 - r], [at[0] + r * 0.7, at[1] + r * 0.7, at[2] + 0.05 + r], { sides: '', ghost: true, white: 0.2 });
    }
  }
}

/** Lockers, for whatever people take off. */
{
  const [a, b] = [-13.8, -10.35];
  const [deep, high, many] = [0.46, 1.98, 9];
  const face = east - deep;
  box([face, 0.08, a], [east, high, b], { sides: 'xYzZ', fine: 5, skin: 'dark' });
  box([face - 0.03, high, a - 0.03], [east, high + 0.05, b + 0.03], { sides: 'xyYzZ', fine: 5, skin: 'walnut' });
  box([face + 0.04, 0, a + 0.02], [east, 0.08, b - 0.02], { sides: 'xzZ', fine: 4, skin: 'dark' });
  const wide = (b - a) / many;
  for (let i = 0; i < many; i++) {
    const [p, q] = [a + i * wide + 0.012, a + (i + 1) * wide - 0.012];
    box([face - 0.018, 0.1, p], [face, high - 0.015, q], { sides: 'xyYzZ', fine: 6, skin: 'panel' });
    box([face - 0.024, 0.2, p + 0.05], [face - 0.018, 1.36, q - 0.05], { sides: 'xyYzZ', fine: 5, skin: 'walnut' });
    // Slots for the air, and a small plate that has no number yet.
    for (let k = 0; k < 5; k++) box([face - 0.0195, 1.56 + k * 0.045, p + 0.07], [face - 0.018, 1.572 + k * 0.045, q - 0.07], { sides: 'x', fine: 6, skin: 'dark' });
    box([face - 0.021, 1.43, (p + q) / 2 - 0.03], [face - 0.018, 1.47, (p + q) / 2 + 0.03], { sides: 'x', fine: 12, skin: 'brass' });
    piece(ball(0.013, 10, 8), [face - 0.034, 0.95, q - 0.03], { skin: 'brass' });
  }
}
// Hoops on the wall in the west.
for (const [z, r] of [[-12.95, 0.4], [-13.5, 0.36], [-14.02, 0.32]] as const) piece(ring(r, 0.0125, 44, 8).rotateY(Math.PI / 2), [west + 0.05, 1.86 - r, z], { skin: 'bench', along: 2 });
for (const z of [-12.95, -13.5, -14.02]) piece(rod([0, 0, 0], [0.09, 0.012, 0], 0.011, 8), [west + 0.02, 1.83, z], { skin: 'brass' });
// Staves, in a rack.
for (let i = 0; i < 7; i++) piece(rod([0.09 + (i % 2) * 0.05, 0.0, 0], [0.05 + (i % 2) * 0.03, 1.62, 0], 0.0125, 8, 0.0125, 5), [west + 0.02, 0, -11.9 + i * 0.09], { skin: i % 3 ? 'bench' : 'crate' });
box([west, 1.2, -11.99], [west + 0.13, 1.26, -11.27], { sides: 'XyYzZ', fine: 6, skin: 'walnut' });

/* Lamps --------------------------------------------------------------------------------------- */

/** Globes of milk glass. */
export const LAMPS: Vec[] = RODS.flatMap((z) => [-2.75, 2.75].map((dx): Vec => [X + dx, 3.5, z]));
export const GLOBE = 0.15;
for (const [x, y, z] of LAMPS) {
  piece(rod([0, GLOBE + 0.03, 0], [0, 4.02 - y, 0], 0.0085, 8, 0.0085, 2), [x, y, z], { skin: 'brass' });
  piece(turned([[0.062, GLOBE - 0.018], [0.066, GLOBE - 0.004], [0.05, GLOBE + 0.012], [0.022, GLOBE + 0.03], [0.014, GLOBE + 0.05]], 18), [x, y, z], { skin: 'brass' });
  piece(turned([[0.01, 0.42], [0.024, 0.435], [0.03, 0.47], [0.024, 0.515], [0.01, 0.54]], 12), [x, y + 0.04, z], { skin: 'brass' });
}

/* Light --------------------------------------------------------------------------------------- */

const pane = (s: -1 | 1): Source[] => BAYS.map((z) => ({
  kind: 'pane', points: [4, 4], power: 1,
  at: [(s < 0 ? west : east) + s * (WINDOW.deep - 0.02), (WINDOW.sill + WINDOW.top) / 2, z],
  across: [0, 0, s * WINDOW.half * 2], up: [0, WINDOW.top - WINDOW.sill, 0],
}));
/** The north belongs to neither side, so it gets half of each. */
const fan: Source = { kind: 'pane', points: [6, 4], at: [X, FAN.y + FAN.r / 2, north - FAN.deep + 0.02], across: [FAN.r * 2, 0, 0], up: [0, FAN.r, 0], power: 0.5 };

plan.finish({
  walls: ROOM,
  holes: {
    west: ([, y, z]) => inWindow(z, y),
    east: ([, y, z]) => inWindow(z, y),
    north: ([x, y]) => inFan(x, y),
  },
  lights: [[...pane(-1), fan], [...pane(1), fan], LAMPS.map((at): Source => ({ kind: 'globe', at }))],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [1, 'bounced'], [2, 'direct'], [2, 'bounced']],
  probes: () => ({
    coach: [MAT.x, 1.05, MAT.z],
    board: [BOARD.x, BOARD.y, BOARD.z + 0.35],
    clock: [CLOCK.x, CLOCK.y, north + 0.35],
    door: [X, 1.1, south - 0.4],
    lamp: [X, 3.5, MAT.z],
  }),
});
