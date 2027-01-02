/** The plan of the kitchen: an old farmhouse one, from the north of Portugal. See `src/casa/plan.ts` for how plans work. Run `pnpm bake kitchen` after changing it. */
import * as THREE from 'three';
import { DOORS, WALL } from '../casa/house.ts';
import { joinery } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, ring, rod, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';
import { dice } from '../lib/dice.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];
const ALL = 'xXyYzZ';

/** Lime, which has seen a lot of smoke. */
export const LIME: Skin = { colour: '#d6c29a', grain: 'mottled', depth: 0.07, gloss: 0 };
/** Chestnut, because that is what grows there. */
const CHESTNUT: Skin = { colour: '#7a5233', grain: 'straight', depth: 0.56, gloss: 0.32 };
const PANEL: Skin = { colour: '#875c39', grain: 'figured', depth: 0.56, gloss: 0.36 };
const SMOKED: Skin = { colour: '#4a3222', grain: 'straight', depth: 0.5, gloss: 0.2 };
/** What has been scrubbed every evening for a hundred years. */
const SCRUBBED: Skin = { colour: '#a67c50', grain: 'straight', depth: 0.42, gloss: 0.16 };
const LINEN: Skin = { colour: '#6f7f8a', grain: 'leather', depth: 0.3, gloss: 0 };
const COPPER: Skin = { colour: '#c4703f', grain: 'mottled', depth: 0.14, gloss: 0.8, metal: true };
const STOVE: Skin = { colour: '#332e2b', grain: 'mottled', depth: 0.2, gloss: 0.46, metal: true };
const GRANITE: Skin = { colour: '#8d8578', grain: 'mottled', depth: 0.34, gloss: 0.24 };
const CLAY: Skin = { colour: '#9a5537', grain: 'mottled', depth: 0.3, gloss: 0.12 };
const GLAZE: Skin = { colour: '#e0d3b2', grain: 'mottled', depth: 0.06, gloss: 0.66 };
const COBALT: Skin = { colour: '#2c4a7c', grain: 'mottled', depth: 0.1, gloss: 0.66 };
const LEMON: Skin = { colour: '#d9ab2e', grain: 'mottled', depth: 0.1, gloss: 0.3 };
const CRUST: Skin = { colour: '#a5683a', grain: 'mottled', depth: 0.42, gloss: 0.06 };
const GARLIC: Skin = { colour: '#d9c8a6', grain: 'mottled', depth: 0.14, gloss: 0.14 };
const ONION: Skin = { colour: '#a9642c', grain: 'mottled', depth: 0.2, gloss: 0.4 };
const SAUSAGE: Skin = { colour: '#70261a', grain: 'mottled', depth: 0.4, gloss: 0.34 };
const STRAW: Skin = { colour: '#b18f52', grain: 'leather', depth: 0.5, gloss: 0.06 };

const X = DOORS.kitchen.x;
export const ROOM = { west: X - 3.8, east: X + 3.8, north: -18.2, south: WALL.back, top: 3.3 } as const;
const { west, east, north, south, top } = ROOM;
const { along, casement, knob, knobs, panelled, wayBack, doors } = joinery(plan, ROOM, { wood: CHESTNUT, dark: SMOKED, panel: PANEL });
export { knobs };

/** Two windows in the west, over the worktop, where somebody needs the light. */
export const WINDOW = { half: 0.58, sill: 1.02, top: 2.56, deep: 0.34 } as const;
export const WINDOWS = [-16.1, -13.2] as const;
const MIDDLE = (WINDOW.sill + WINDOW.top) / 2;
const inWindow = (z: number, y: number) => WINDOWS.some((c) => Math.abs(z - c) < WINDOW.half) && y > WINDOW.sill && y < WINDOW.top;
export const OPENINGS: Opening[] = WINDOWS.map((z) => ({ kind: 'window', at: [west, MIDDLE, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill }));

/* The shell ------------------------------------------------------------------------------------- */

box([west - 0.5, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: CLAY, tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: LIME });
box([west - 0.02, 0, north], [west, top, south], { sides: 'X', fine: 5, skin: LIME, tag: 'west' });
box([east, 0, north], [east + 0.02, top, south], { sides: 'x', fine: 5, skin: LIME });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 3, skin: LIME });
box([west, top, north], [east, top + 0.06, south], { sides: 'y', fine: 4, skin: LIME });
// Beams, and two that carry them.
for (let z = north + 0.95; z < south - 0.3; z += 1.12) box([west, top - 0.17, z - 0.07], [east, top, z + 0.07], { sides: 'yzZ', fine: 4, skin: SMOKED });
for (const s of [-1, 1]) box([X + s * (east - X) - 0.13, top - 0.3, north], [X + s * (east - X) + 0.13, top - 0.17, south], { sides: s < 0 ? 'yX' : 'yx', fine: 4, skin: SMOKED });
{
  const { half } = WINDOW;
  const edges = [north, ...WINDOWS.flatMap((c) => [c - half - 0.13, c + half + 0.13]), south];
  for (let i = 0; i < edges.length; i += 2) panelled(edges[i]!, edges[i + 1]!, along('west'));
  for (const c of WINDOWS) casement(c, WINDOW, LINEN);
}
panelled(north, south, along('east'));
wayBack(X);

/* The hearth ------------------------------------------------------------------------------------ */

/** A chimney as wide as a cart, with the stove below it. `half` is how wide the opening is to each side, `high` how high, and `deep` how far it comes out of the wall. */
export const HEARTH = { half: 1.28, pier: 0.27, high: 1.9, deep: 0.92 } as const;
/** The tiles behind the stove. */
export const TILES = { low: 0, high: 1.9 } as const;
{
  const { half, pier, high, deep } = HEARTH;
  const front = north + deep;
  box([X - half, 0, north], [X + half, high, north + 0.012], { sides: 'Z', fine: 9, skin: GLAZE, tag: 'tiles' });
  for (const s of [-1, 1]) {
    const [a, b] = [X + s * half, X + s * (half + pier)];
    box([a, 0, north], [b, high, front], { sides: 'xXZ', fine: 6, skin: LIME });
    box([a - s * 0.02, 0, north], [b + s * 0.02, 0.15, front + 0.02], { sides: 'xXYZ', fine: 5, skin: GRANITE });
    box([a - s * 0.03, high - 0.11, north], [b + s * 0.03, high, front + 0.03], { sides: 'xXyZ', fine: 5, skin: GRANITE });
  }
  // The beam that carries all of it, and a shelf on top of that.
  const wide = half + pier;
  box([X - wide - 0.05, high, north], [X + wide + 0.05, high + 0.22, front + 0.05], { sides: 'xXyZ', fine: 7, skin: SMOKED, along: 0 });
  box([X - wide - 0.12, high + 0.22, north], [X + wide + 0.12, high + 0.265, front + 0.16], { sides: 'xXyYZ', fine: 8, skin: CHESTNUT, along: 0 });
  box([X - wide + 0.12, high + 0.265, north], [X + wide - 0.12, top, front - 0.16], { sides: 'xXZ', fine: 6, skin: LIME, tag: 'hood' });
}
export const MANTEL = HEARTH.high + 0.265;
/** On the front of the chimney, where everybody can see it. */
export const CLOCK = { x: X, y: 2.72, z: north + HEARTH.deep - 0.16, r: 0.2 } as const;

/** The stove: iron, with a rail of brass around it. Its fire is behind the door on the left. */
export const STOVE_AT = { x: X, top: 0.84, wide: 1.7, deep: 0.7, z: north + 0.41 } as const;
export const FIRE = { x: X - 0.56, y: 0.53, z: STOVE_AT.z + STOVE_AT.deep / 2 + 0.019, wide: 0.24, high: 0.1 } as const;
{
  const { x, z, top: high, wide, deep } = STOVE_AT;
  const [a, b, c, d] = [x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2];
  box([a, 0.13, c], [b, high - 0.05, d], { sides: 'xXyZ', fine: 7, skin: STOVE });
  box([a - 0.03, high - 0.05, c], [b + 0.03, high, d + 0.035], { sides: 'xXyYZ', fine: 9, skin: STOVE });
  box([a - 0.012, 0.13, c], [b + 0.012, 0.18, d + 0.014], { sides: 'xXyYZ', fine: 6, skin: STOVE });
  for (const s of [-1, 1]) piece(turned([[0.03, 0], [0.042, 0.02], [0.022, 0.05], [0.036, 0.11], [0.04, 0.14]], 12), [x + s * (wide / 2 - 0.07), 0, d - 0.07], { skin: STOVE });
  // Doors: the fire, the ashes below it, a large oven and a small one.
  const shut = (p: number, q: number, low: number, up: number) => {
    box([x + p, low, d], [x + q, up, d + 0.018], { sides: 'xXyYZ', fine: 9, skin: STOVE });
    for (const t of [0.22, 0.78]) piece(turned([[0.009, -0.03], [0.009, 0.03]], 8), [x + p + 0.004, low + (up - low) * t, d + 0.018], { skin: 'brass' });
    piece(rod([-0.045, 0, 0.03], [0.045, 0, 0.03], 0.008, 8), [x + (p + q) / 2, up - 0.045, d + 0.018], { skin: 'brass' });
    for (const k of [-0.04, 0.04]) piece(rod([k, 0, 0], [k, 0, 0.03], 0.005, 6), [x + (p + q) / 2, up - 0.045, d + 0.018], { skin: 'brass' });
  };
  shut(-0.76, -0.36, 0.42, 0.72);
  shut(-0.76, -0.36, 0.21, 0.39);
  shut(-0.3, 0.36, 0.21, 0.72);
  shut(0.42, 0.76, 0.21, 0.72);
  // A thermometer on the oven that nobody believes.
  piece(turned([[0, 0.006], [0.036, 0.006], [0.042, 0]], 20).rotateX(Math.PI / 2), [x + 0.03, 0.5, d + 0.018], { skin: 'brass' });
  piece(rod([-wide / 2 - 0.02, 0, 0], [wide / 2 + 0.02, 0, 0], 0.012, 10, 0.012, 14), [x, high - 0.075, d + 0.085], { skin: 'brass', along: 0 });
  for (const s of [-1, 0, 1]) piece(rod([0, 0, -0.085], [0, 0, 0], 0.008, 8), [x + s * (wide / 2 - 0.03), high - 0.075, d + 0.085], { skin: 'brass' });
  // Rings in the top.
  for (const [dx, dz, r] of [[-0.56, 0.02, 0.15], [-0.14, 0.02, 0.15], [0.3, 0.02, 0.12]] as const)
    for (const k of [1, 0.62]) piece(ring(r * k, 0.005, 30, 5).rotateX(Math.PI / 2), [x + dx, high + 0.001, z + dz], { skin: STOVE });
  // The pipe.
  piece(turned([[0.085, 0], [0.085, 0.02], [0.07, 0.03], [0.07, 1.1]], 20), [x + 0.66, high, z - 0.2], { skin: STOVE });
  box([x + 0.61, high, z - 0.25], [x + 0.71, high + 1.1, z - 0.15], { sides: '', ghost: true, skin: STOVE });
}

/** A pot: how far out, how high, and what it is made of. With a lid, if `lid` says so. */
const pot = (at: Vec, r: number, high: number, skin: Skin, lid: boolean, turn = 0) => {
  piece(turned([[0, 0.002], [r * 0.93, 0.002], [r, 0.014], [r, high - 0.006], [r + 0.007, high], [r - 0.004, high], [r - 0.006, lid ? high - 0.004 : 0.02], ...(lid ? [] : [[0, 0.018] as [number, number]])], 32), at, { skin });
  if (lid) {
    piece(turned([[r + 0.005, high], [r + 0.007, high + 0.008], [r * 0.72, high + 0.026], [r * 0.2, high + 0.036], [0.01, high + 0.04], [0.009, high + 0.052], [0.02, high + 0.062], [0.014, high + 0.074], [0, high + 0.077]], 32), at, { skin });
  }
  for (const s of [-1, 1]) piece(bent([[0, 0, -0.045], [s * 0.032, 0.008, -0.03], [s * 0.032, 0.008, 0.03], [0, 0, 0.045]].map(([a, b, c]): Vec => [a! + s * (r - 0.004), b! + high * 0.72, c!]), 0.006, 12, 6), at, { skin: 'brass', turn });
  const s = r * 1.25;
  box([at[0] - s / 2, at[1], at[2] - s / 2], [at[0] + s / 2, at[1] + high, at[2] + s / 2], { sides: '', ghost: true, skin });
};
pot([X - 0.14, STOVE_AT.top, STOVE_AT.z + 0.02], 0.165, 0.2, COPPER, true, 0.3);
pot([X + 0.3, STOVE_AT.top, STOVE_AT.z + 0.02], 0.11, 0.115, COPPER, false, -0.4);
{
  // A kettle, which is always nearly boiling.
  const at: Vec = [X - 0.56, STOVE_AT.top, STOVE_AT.z + 0.02];
  piece(turned([[0, 0.002], [0.115, 0.002], [0.128, 0.02], [0.122, 0.075], [0.096, 0.118], [0.056, 0.136], [0.05, 0.142], [0.02, 0.152], [0.009, 0.156], [0.008, 0.166], [0.015, 0.175], [0.009, 0.184], [0, 0.186]], 30), at, { skin: COPPER });
  piece(bent([[0.1, 0.06, 0], [0.165, 0.085, 0], [0.19, 0.135, 0], [0.215, 0.145, 0]], 0.013, 14, 8), at, { skin: COPPER, turn: 0.5 });
  piece(bent([[-0.08, 0.12, 0], [-0.075, 0.215, 0], [0, 0.25, 0], [0.075, 0.215, 0], [0.08, 0.12, 0]], 0.007, 20, 7), at, { skin: 'brass', turn: 0.5 });
}

/** A pan that hangs on a wall, seen from below. Its handle goes up to the hook. */
const hung = (x: number, y: number, z: number, r: number) => {
  piece(turned([[r + 0.008, 0], [r + 0.004, 0.006], [r, 0.05], [r * 0.9, 0.06], [0, 0.06]], 32).rotateX(Math.PI / 2), [x, y, z], { skin: COPPER });
  piece(rod([0, r - 0.01, 0.014], [0, r + 0.2, 0.008], 0.009, 8, 0.011, 3), [x, y, z], { skin: STOVE });
  piece(ring(0.013, 0.004, 14, 6), [x, y + r + 0.212, z + 0.008], { skin: STOVE });
  piece(bent([[0, 0, -0.012], [0, -0.006, 0.012], [0, 0.012, 0.022]], 0.004, 8, 6), [x, y + r + 0.222, z], { skin: 'brass' });
};
// Largest to smallest, the way somebody hangs them who cannot sleep otherwise.
{
  let x = X - 0.96;
  for (const r of [0.172, 0.15, 0.13, 0.112, 0.096]) {
    hung(x + r, 1.66 - r, north + 0.03, r);
    x += r * 2 + 0.055;
  }
  piece(rod([-1.0, 0, 0], [0.42, 0, 0], 0.008, 8, 0.008, 10), [X, 1.884, north + 0.02], { skin: 'brass', along: 0 });
}
/** Chouriço hangs in the smoke, in loops over a stick. */
{
  const y = 1.8;
  piece(rod([0, 0, 0.2], [0, 0, 0.8], 0.011, 8, 0.011, 4), [X + 1.02, y, north], { skin: SMOKED, along: 2 });
  for (const [k, drop] of [[0, 0.24], [1, 0.27], [2, 0.23]] as const) {
    const z = north + 0.32 + k * 0.17;
    piece(bent([[-0.01, 0.012, 0], [-0.062, -0.05, 0.004], [-0.07, -drop * 0.7, 0], [-0.03, -drop, -0.004], [0.03, -drop, 0], [0.07, -drop * 0.7, 0.004], [0.062, -0.05, 0], [0.01, 0.012, 0]], 0.0165, 40, 10), [X + 1.02, y, z], { skin: SAUSAGE, turn: 0.35 - k * 0.3 });
  }
}

/** A plate on its edge, leaning against the wall: cream, with a blue rim. */
const plate = (x: number, y: number, z: number, r: number, lean = -0.16) => {
  const set = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2 + lean).translate(0, r * Math.cos(lean), 0);
  piece(set(turned([[r * 0.68, 0.012], [r * 0.6, 0.004], [0, 0.004]], 30)), [x, y, z], { skin: GLAZE });
  piece(set(turned([[r * 0.95, 0.021], [r * 0.68, 0.012]], 30)), [x, y, z], { skin: COBALT });
  piece(set(turned([[r * 0.99, 0.017], [r, 0.023], [r * 0.95, 0.021]], 30)), [x, y, z], { skin: GLAZE });
  piece(set(turned([[r * 0.3, 0.0046], [r * 0.16, 0.0062], [0, 0.012]], 20)), [x, y, z], { skin: COBALT });
};
/** A jug, a jar, or a pot for spoons. */
const JUG: [number, number][] = [[0, 0.002], [0.052, 0.002], [0.06, 0.012], [0.084, 0.07], [0.086, 0.11], [0.062, 0.165], [0.048, 0.195], [0.056, 0.222], [0.05, 0.222], [0.042, 0.195], [0, 0.18]];
const jug = (x: number, y: number, z: number, size: number, skin: Skin, turn: number, band?: Skin) => {
  const fit = ([r, h]: [number, number]): [number, number] => [r * size, h * size];
  piece(turned(JUG.map(fit), 28), [x, y, z], { skin });
  if (band) piece(turned(([[0.0845, 0.068], [0.088, 0.09], [0.0866, 0.112]] as [number, number][]).map(fit), 28), [x, y, z], { skin: band });
  piece(bent([[0.052, 0.19, 0], [0.11, 0.185, 0], [0.118, 0.12, 0], [0.082, 0.08, 0]].map(([a, b, c]): Vec => [a! * size, b! * size, c!]), 0.008 * size, 16, 7), [x, y, z], { skin, turn });
};
/** A jar with a lid of wood. */
const jar = (x: number, y: number, z: number, r: number, high: number, skin: Skin) => {
  piece(turned([[0, 0.001], [r * 0.9, 0.001], [r, 0.012], [r, high * 0.84], [r * 0.86, high * 0.92], [r * 0.86, high]], 24), [x, y, z], { skin });
  piece(turned([[r * 0.97, high], [r * 0.97, high + 0.014], [r * 0.3, high + 0.02], [0.012, high + 0.026], [0.016, high + 0.042], [0, high + 0.048]], 24), [x, y, z], { skin: CHESTNUT });
};
{
  // On the shelf over the fire.
  const z = north + HEARTH.deep - 0.02;
  for (const [dx, r] of [[-1.42, 0.12], [-1.13, 0.135], [1.13, 0.135], [1.42, 0.12]] as const) plate(X + dx, MANTEL, z - 0.105, r, -0.1);
  jug(X - 0.78, MANTEL, z, 1.05, GLAZE, 2.5, COBALT);
  jar(X + 0.58, MANTEL, z, 0.055, 0.15, GLAZE);
  jar(X + 0.73, MANTEL, z, 0.05, 0.125, GLAZE);
  jar(X + 0.865, MANTEL, z, 0.044, 0.1, GLAZE);
  for (const s of [-0.52, 0.4]) {
    piece(turned([[0.046, 0], [0.05, 0.008], [0.02, 0.018], [0.011, 0.04], [0.017, 0.07], [0.009, 0.1], [0.022, 0.13], [0.014, 0.137]], 18), [X + s, MANTEL, z + 0.02], { skin: 'brass' });
    piece(turned([[0.0105, 0.13], [0.0105, 0.24], [0.006, 0.246], [0, 0.247]], 12), [X + s, MANTEL, z + 0.02], { skin: 'paper' });
  }
}

/* On both sides of it --------------------------------------------------------------------------- */

/** A dresser full of plates on the left. */
{
  const [a, b, deep] = [west + 0.3, X - HEARTH.half - HEARTH.pier - 0.26, 0.46];
  const [front, high] = [north + deep, 0.9];
  box([a, 0.07, north], [b, high - 0.035, front], { sides: 'xXZ', fine: 6, skin: CHESTNUT });
  box([a + 0.03, 0, north], [b - 0.03, 0.07, front - 0.03], { sides: 'xXZ', fine: 4, skin: SMOKED });
  box([a - 0.025, high - 0.035, north], [b + 0.025, high, front + 0.03], { sides: 'xXyYZ', fine: 9, skin: PANEL, along: 0 });
  doors(a + 0.03, b - 0.03, 0.1, 0.64, front);
  const m = (a + b) / 2;
  for (const [c, d] of [[a + 0.045, m - 0.015], [m + 0.015, b - 0.045]] as const) {
    box([c, 0.67, front], [d, high - 0.06, front + 0.016], { sides: 'xXyYZ', fine: 7, skin: PANEL, along: 0 });
    knob([(c + d) / 2, 0.765, front + 0.016]);
  }
  const head = 2.24;
  box([a, high, north], [b, head, north + 0.02], { sides: 'Z', fine: 6, skin: SMOKED, along: 1 });
  for (const s of [a, b - 0.03]) box([s, high, north], [s + 0.03, head, north + 0.25], { sides: 'xXZ', fine: 6, skin: CHESTNUT });
  for (const y of [1.34, 1.78]) {
    box([a + 0.03, y - 0.026, north], [b - 0.03, y, north + 0.23], { sides: 'yYZ', fine: 7, skin: CHESTNUT, along: 0 });
    piece(rod([a + 0.03 - m, 0, 0], [b - 0.03 - m, 0, 0], 0.006, 6, 0.006, 8), [m, y + 0.055, north + 0.215], { skin: CHESTNUT, along: 0 });
  }
  box([a - 0.02, head, north], [b + 0.02, head + 0.05, north + 0.28], { sides: 'xXyYZ', fine: 6, skin: CHESTNUT, along: 0 });
  box([a - 0.05, head + 0.05, north], [b + 0.05, head + 0.09, north + 0.32], { sides: 'xXyYZ', fine: 6, skin: SMOKED, along: 0 });
  const wide = b - a - 0.06;
  for (const [y, many, r] of [[1.34, 5, 0.125], [1.78, 5, 0.125]] as const) for (let i = 0; i < many; i++) plate(a + 0.03 + ((i + 0.5) * wide) / many, y, north + 0.085, r);
  // Cups on hooks below the first shelf.
  for (let i = 0; i < 6; i++) {
    const at: Vec = [a + 0.03 + ((i + 0.5) * wide) / 6, 1.2, north + 0.16];
    piece(turned([[0, 0.002], [0.02, 0.002], [0.024, 0.008], [0.037, 0.034], [0.041, 0.066], [0.038, 0.066], [0.033, 0.034], [0, 0.01]], 20), at, { skin: i % 2 ? GLAZE : COBALT });
    piece(ring(0.019, 0.0042, 16, 6).translate(0.05, 0.038, 0), at, { skin: i % 2 ? GLAZE : COBALT, turn: 0.9 });
  }
  jug(a + 0.28, high, north + 0.27, 1.2, CLAY, 0.4);
  jar(a + 0.62, high, north + 0.25, 0.075, 0.2, GLAZE);
  jar(a + 0.84, high, north + 0.25, 0.066, 0.165, GLAZE);
  pot([b - 0.28, high, north + 0.27], 0.13, 0.1, CLAY, true, 0.5);
  for (const s of [-0.3, 0.3]) piece(turned([[0, 0.01], [0.09, 0.01], [0.12, 0.05], [0.13, 0.12], [0.11, 0.2], [0.07, 0.24], [0.078, 0.26], [0.068, 0.26], [0, 0.22]], 26), [m + s, head + 0.09, north + 0.16], { skin: s < 0 ? CLAY : COPPER });
}
/** And a sink of granite on the right, with shelves above it. */
{
  const [a, b, deep, high] = [X + HEARTH.half + HEARTH.pier + 0.22, east - 0.07, 0.56, 0.88];
  const front = north + deep;
  for (const [c, d] of [[a, a + 0.2], [b - 0.2, b]] as const) box([c, 0, north], [d, high - 0.16, front - 0.03], { sides: 'xXZ', fine: 6, skin: GRANITE });
  box([a + 0.2, 0, north], [b - 0.2, high - 0.16, north + 0.04], { sides: 'Z', fine: 5, skin: SMOKED });
  // The basin is a frame of stone around a hole.
  const [p, q, r, s] = [a + 0.16, b - 0.5, north + 0.1, front - 0.08];
  box([a - 0.02, high - 0.16, s], [b, high, front], { sides: 'xyYZ', fine: 9, skin: GRANITE });
  box([a - 0.02, high - 0.16, north], [b, high, r], { sides: 'xYZ', fine: 8, skin: GRANITE });
  box([a - 0.02, high - 0.16, r], [p, high, s], { sides: 'xyXY', fine: 9, skin: GRANITE });
  box([q, high - 0.16, r], [b, high, s], { sides: 'xyY', fine: 9, skin: GRANITE });
  box([p, high - 0.16, r], [q, high - 0.14, s], { sides: 'Yy', fine: 9, skin: GRANITE });
  // A tap.
  piece(turned([[0, 0.012], [0.03, 0.01], [0.034, 0]], 18).rotateX(Math.PI / 2), [(p + q) / 2, 1.16, north], { skin: 'brass' });
  piece(bent([[0, 0, 0], [0, 0.005, 0.1], [0, 0, 0.17], [0, -0.05, 0.19]], 0.011, 18, 8), [(p + q) / 2, 1.16, north], { skin: 'brass' });
  piece(rod([-0.035, 0.05, 0.08], [0.035, 0.05, 0.08], 0.0065, 8), [(p + q) / 2, 1.16, north], { skin: 'brass' });
  piece(rod([0, 0, 0.08], [0, 0.05, 0.08], 0.006, 8), [(p + q) / 2, 1.16, north], { skin: 'brass' });
  // A cloth in front of what is below it.
  {
    const g = new THREE.PlaneGeometry(b - a - 0.42, high - 0.24, 60, 8);
    const at = g.attributes.position!;
    for (let i = 0; i < at.count; i++) at.setZ(i, Math.sin(at.getX(i) * 46) * 0.016 * (1.2 - (at.getY(i) + 0.32)));
    g.computeVertexNormals();
    piece(g, [(a + b) / 2, (high - 0.16) / 2 + 0.01, front - 0.1], { skin: LINEN });
  }
  box([a + 0.2, 0.02, front - 0.14], [b - 0.2, high - 0.16, front - 0.1], { sides: '', ghost: true, skin: LINEN });
  for (const y of [1.5, 1.92]) {
    box([a, y - 0.032, north], [b, y, north + 0.24], { sides: 'xXyYZ', fine: 8, skin: CHESTNUT, along: 0 });
    for (const t of [a + 0.16, b - 0.16]) {
      box([t - 0.014, y - 0.2, north], [t + 0.014, y - 0.032, north + 0.03], { sides: 'xXyZ', fine: 5, skin: SMOKED, along: 1 });
      piece(rod([0, -0.18, 0.02], [0, -0.03, 0.19], 0.01, 8, 0.01, 2), [t, y, north], { skin: SMOKED });
    }
  }
  const sizes = [0.2, 0.18, 0.16, 0.14, 0.12, 0.1];
  let x = a + 0.11;
  for (const [i, h] of sizes.entries()) {
    const r = 0.046 + h * 0.15;
    jar(x + r, 1.5, north + 0.125, r, h, i % 2 ? CLAY : GLAZE);
    x += r * 2 + 0.05;
  }
  jug(b - 0.24, 1.5, north + 0.12, 0.85, COPPER, 2.7);
  jug(a + 0.2, 1.92, north + 0.12, 1, GLAZE, 2.6, COBALT);
  pot([a + 0.56, 1.92, north + 0.125], 0.105, 0.13, COPPER, true, 0.2);
  plate(a + 0.93, 1.92, north + 0.09, 0.13);
  plate(a + 1.22, 1.92, north + 0.09, 0.12);
  jar(b - 0.18, 1.92, north + 0.12, 0.07, 0.18, CLAY);
}
/** Garlic and onions, plaited together and hung up where it is dry. */
{
  const random = dice(41);
  const plait = (x: number, y: number, z: number, many: number, r: number, skin: Skin) => {
    piece(rod([0, 0.05, 0], [0, -many * r * 0.95, 0], 0.012, 6, 0.016, 6), [x, y, z], { skin: STRAW });
    for (let i = 0; i < many; i++) {
      const s = i % 2 ? 1 : -1;
      const size = r * (0.86 + random() * 0.28);
      piece(turned([[0, -size * 0.84], [size * 0.7, -size * 0.66], [size, -size * 0.06], [size * 0.72, size * 0.58], [size * 0.2, size * 0.92], [size * 0.12, size * 1.3]], 12).rotateZ(-s * 0.5).translate(s * r * 0.74, -i * r * 0.95, r * 0.4 + random() * 0.012), [x, y, z], { skin });
    }
  };
  plait(X + 1.67, 1.78, north + 0.05, 11, 0.034, GARLIC);
  plait(X - 1.69, 1.8, north + 0.06, 9, 0.045, ONION);
}

/* The table ------------------------------------------------------------------------------------- */

export const TABLE = { x: X, z: -14, top: 0.78, long: 2.7, wide: 1.12 } as const;
{
  const { x, z, top: high, long, wide } = TABLE;
  const put = (d: Vec, size: Vec, some: Some) => part(x, z, 0, d, size, some);
  // Five boards, with a crumb's width between them.
  const board = wide / 5;
  for (let i = 0; i < 5; i++) put([0, high - 0.0275, (i - 2) * board], [long, 0.055, board - 0.003], { sides: i === 0 ? 'xXyYz' : i === 4 ? 'xXyYZ' : 'xXyY', fine: 14, skin: SCRUBBED, along: 0 });
  put([0, high - 0.04, 0], [long - 0.02, 0.01, wide - 0.02], { sides: 'Y', fine: 5, skin: SMOKED });
  put([0, high - 0.12, 0], [long - 0.3, 0.13, wide - 0.22], { sides: 'xXyzZ', fine: 7, skin: CHESTNUT, along: 0 });
  for (const k of [-0.62, 0.62]) {
    put([k, high - 0.12, wide / 2 - 0.104], [0.66, 0.09, 0.012], { sides: 'xXyYZ', fine: 8, skin: PANEL, along: 0 });
    knob([x + k, high - 0.12, z + wide / 2 - 0.098]);
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const [dx, dz] = [s * (long / 2 - 0.19), t * (wide / 2 - 0.15)];
    put([dx, high - 0.145, dz], [0.11, 0.19, 0.11], { sides: 'xXyzZ', fine: 7, skin: CHESTNUT, along: 1 });
    piece(turned([[0.04, 0], [0.05, 0.02], [0.05, 0.07], [0.034, 0.1], [0.045, 0.14], [0.05, 0.24], [0.04, 0.4], [0.032, 0.46], [0.05, 0.49], [0.05, 0.54]], 18), [x + dx, 0, z + dz], { skin: CHESTNUT });
  }
}

/** What lies on it: the box with the recipes, the list, and the egg timer. `things/` makes them. */
export const BOX = { x: TABLE.x - 0.5, z: TABLE.z + 0.1, turn: 0.16 } as const;
export const PAD = { x: TABLE.x + 0.57, z: TABLE.z + 0.14, turn: -0.2 } as const;
export const EGG = { x: TABLE.x + 0.1, z: TABLE.z + 0.15, turn: 0.1 } as const;
{
  // A loaf on a board, with the knife next to it.
  const [x, y, z, turn] = [TABLE.x + 0.06, TABLE.top, TABLE.z - 0.32, 0.22] as const;
  const lies = (d: Vec, size: Vec, some: Some) => part(x, z, turn, d, size, { fine: 14, ...some });
  lies([0, y + 0.011, 0], [0.52, 0.022, 0.28], { sides: 'xXYzZ', skin: PANEL, along: 0 });
  lies([0.32, y + 0.011, 0], [0.14, 0.02, 0.06], { sides: 'xXYzZ', skin: PANEL, along: 0 });
  const loaf = ball(1, 30, 18);
  const at = loaf.attributes.position!;
  for (let i = 0; i < at.count; i++) {
    const [a, b, c] = [at.getX(i), at.getY(i), at.getZ(i)];
    // Flat below, and cut three times along the top before it went into the oven.
    const cut = b > 0.5 ? Math.max(0, 1 - Math.abs((((a * 2.4 + c * 0.9 + 8.5) % 1) - 0.5) * 9)) * 0.06 : 0;
    at.setXYZ(i, a * 0.142, Math.max(b, -0.5) * 0.086 * (1 - cut * 2) + 0.043, c * 0.104);
  }
  loaf.computeVertexNormals();
  piece(loaf, [x - 0.07, y + 0.022, z], { skin: CRUST, turn });
  piece(rod([0.1, 0.034, 0.08], [0.2, 0.034, 0.03], 0.011, 10, 0.009, 3), [x, y, z], { skin: SMOKED, turn });
  lies([0.03, y + 0.0235, 0.115], [0.2, 0.002, 0.026], { sides: 'Y', skin: 'steel' });
  box([x - 0.17, y + 0.02, z - 0.07], [x + 0.03, y + 0.11, z + 0.07], { sides: '', ghost: true, skin: CRUST });
}
{
  // Lemons in a bowl. They come from the tree in front of the house.
  const [x, y, z] = [TABLE.x + 0.74, TABLE.top, TABLE.z - 0.3];
  piece(turned([[0, 0.004], [0.06, 0.004], [0.066, 0], [0.072, 0.012], [0.12, 0.05], [0.156, 0.094], [0.162, 0.1], [0.152, 0.098], [0.112, 0.054], [0, 0.022]], 36), [x, y, z], { skin: GLAZE });
  piece(turned([[0.1215, 0.0495], [0.1425, 0.0735]], 36), [x, y, z], { skin: COBALT });
  const lemon = () => turned([[0, -0.047], [0.008, -0.043], [0.022, -0.033], [0.031, -0.012], [0.032, 0.008], [0.024, 0.029], [0.011, 0.04], [0.008, 0.046], [0, 0.049]], 18);
  for (const [dx, dy, dz, a, b] of [[-0.06, 0.068, 0.03, 1.3, 0.4], [0.058, 0.07, 0.042, 1.5, 2.1], [0.02, 0.072, -0.066, 1.4, 1.2], [-0.072, 0.082, -0.048, 1.1, 2.7], [0.0, 0.112, 0.004, 1.5, 0.9]] as const) piece(lemon().rotateZ(a).rotateY(b), [x + dx, y + dy, z + dz], { skin: LEMON });
  box([x - 0.1, y + 0.01, z - 0.1], [x + 0.1, y + 0.1, z + 0.1], { sides: '', ghost: true, skin: GLAZE });
}
{
  // Spoons in a jar.
  const [x, y, z] = [TABLE.x - 1.05, TABLE.top, TABLE.z - 0.3];
  piece(turned([[0, 0.002], [0.056, 0.002], [0.064, 0.012], [0.068, 0.15], [0.073, 0.158], [0.064, 0.158], [0.06, 0.02], [0, 0.016]], 26), [x, y, z], { skin: GLAZE });
  piece(turned([[0.0655, 0.06], [0.0685, 0.064], [0.0695, 0.1], [0.067, 0.104]], 26), [x, y, z], { skin: COBALT });
  for (const [a, lean, up] of [[0.3, 0.2, 0.31], [1.7, 0.16, 0.335], [3.1, 0.22, 0.3], [4.6, 0.14, 0.32]] as const) {
    const end: Vec = [Math.cos(a) * lean * up * 1.1, up, Math.sin(a) * lean * up * 1.1];
    piece(rod([-end[0] * 0.3, 0.02, -end[2] * 0.3], end, 0.0055, 7, 0.0065, 4), [x, y, z], { skin: SCRUBBED });
    piece(ball(0.026, 12, 9).scale(1, 1.3, 0.35).rotateY(-a).translate(end[0] * 1.06, up + 0.024, end[2] * 1.06), [x, y, z], { skin: SCRUBBED });
  }
}

/** Chairs with seats of straw. */
for (const [x, z, turn] of [[TABLE.x - 0.62, TABLE.z - 0.94, 0.08], [TABLE.x + 0.66, TABLE.z - 0.92, -0.14], [TABLE.x + 1.8, TABLE.z + 0.1, -1.72]] as const) {
  const put = (shape: THREE.BufferGeometry, more: Parameters<typeof piece>[2] = {}) => piece(shape, [x, 0, z], { skin: CHESTNUT, turn, ...more });
  put(cushion(0.42, 0.035, 0.39, 0.014, 3).translate(0, 0.445, 0), { skin: STRAW });
  for (const s of [-1, 1]) {
    put(rod([s * 0.19, 0, 0.17], [s * 0.19, 0.45, 0.17], 0.016, 10, 0.018, 4));
    put(rod([s * 0.19, 0, -0.17], [s * 0.19, 0.45, -0.17], 0.016, 10, 0.018, 4));
    put(rod([s * 0.19, 0.45, -0.17], [s * 0.2, 0.96, -0.24], 0.018, 10, 0.013, 5));
    put(ball(0.02, 10, 8).translate(s * 0.2, 0.97, -0.241));
    for (const y of [0.14, 0.27]) put(rod([s * 0.19, y, -0.17], [s * 0.19, y, 0.17], 0.01, 7));
  }
  for (const y of [0.18, 0.32]) put(rod([-0.19, y, 0.17], [0.19, y, 0.17], 0.01, 7));
  for (const [y, back] of [[0.62, -0.193], [0.75, -0.211], [0.88, -0.229]] as const) put(cushion(0.37, 0.062, 0.016, 0.006, 2).translate(0, y, back), { along: 0 });
  part(x, z, turn, [0, 0.44, 0], [0.4, 0.04, 0.38], { sides: '', ghost: true, skin: STRAW });
}

/* In the east ----------------------------------------------------------------------------------- */

/** The larder, as high as somebody can reach. */
{
  const [a, b, deep, high] = [-16.5, -14.9, 0.46, 2.3];
  const lies = along('east');
  lies([a, 0.08, 0], [b, high, deep], 'FAB', { fine: 6, skin: CHESTNUT, along: 1 });
  lies([a - 0.02, 0, 0], [b + 0.02, 0.1, deep + 0.02], 'FABY', { fine: 5, skin: SMOKED });
  for (const [low, up, out] of [[high, high + 0.05, 0.03], [high + 0.05, high + 0.1, 0.07]] as const) lies([a - out, low, 0], [b + out, up, deep + out], 'FAByY', { fine: 5, skin: SMOKED });
  const m = (a + b) / 2;
  for (const [c, d, k] of [[a + 0.05, m - 0.004, 1], [m + 0.004, b - 0.05, -1]] as const)
    for (const [low, up] of [[0.15, 1.02], [1.06, high - 0.06]] as const) {
      lies([c, low, deep], [d, up, deep + 0.018], 'FAByY', { fine: 6, skin: CHESTNUT, along: 1 });
      // The upper doors have slats in them, so that the cheese gets some air.
      if (low > 1) for (let y = low + 0.09; y < up - 0.09; y += 0.052) lies([c + 0.07, y, deep + 0.018], [d - 0.07, y + 0.034, deep + 0.028], 'FAyY', { fine: 5, skin: PANEL, along: 2 });
      else lies([c + 0.07, low + 0.08, deep + 0.018], [d - 0.07, up - 0.08, deep + 0.028], 'FAByY', { fine: 6, skin: PANEL, along: 1 });
      piece(ball(0.013, 10, 8), [east - deep - 0.03, (low + up) / 2, k > 0 ? d - 0.03 : c + 0.03], { skin: 'brass' });
    }
  // Baskets on top of it.
  for (const [z, r, h] of [[m - 0.42, 0.19, 0.2], [m + 0.3, 0.23, 0.16]] as const) {
    piece(turned([[0, 0.004], [r * 0.78, 0.004], ...Array.from({ length: 9 }, (_, i): [number, number] => [r * (0.8 + i * 0.022) + (i % 2) * 0.006, 0.01 + (i * h) / 9]), [r, h], [r * 0.95, h], [r * 0.9, h * 0.6]], 30), [east - 0.25, high + 0.1, z], { skin: STRAW });
    piece(bent([[0, h, -r * 0.96], [0, h + r * 0.7, -r * 0.62], [0, h + r, 0], [0, h + r * 0.7, r * 0.62], [0, h, r * 0.96]], 0.01, 24, 7), [east - 0.25, high + 0.1, z], { skin: STRAW });
  }
}
/** Ladles and a sieve on a rail, closer to the door. */
{
  const [y, a, b] = [1.86, -14.2, -12.7];
  box([east - 0.03, y - 0.05, a], [east, y + 0.05, b], { sides: 'xyYzZ', fine: 7, skin: CHESTNUT, along: 2 });
  for (let i = 0; i < 5; i++) {
    const z = a + 0.18 + i * 0.285;
    piece(bent([[0, 0.02, 0], [-0.02, 0.004, 0], [-0.03, -0.014, 0], [-0.04, 0.008, 0]], 0.0045, 10, 6), [east - 0.03, y, z], { skin: 'brass' });
    const skin = i % 2 ? COPPER : ({ ...STOVE, colour: '#6a6560' } as Skin);
    piece(rod([-0.032, -0.02, 0], [-0.026, -0.3, 0], 0.0055, 8, 0.0055, 4), [east - 0.03, y, z], { skin });
    const r = [0.05, 0.085, 0.045, 0.1, 0.055][i]!;
    piece(turned([[r, 0], [r * 0.94, 0.02], [r * 0.6, 0.042], [0, 0.05]], 22).rotateZ(Math.PI / 2).translate(-0.004, -0.3 - r * 0.9, 0), [east - 0.03, y, z], { skin });
  }
}

/* Lamps ----------------------------------------------------------------------------------------- */

/** Two lamps of enamel over the table, to the left and the right of the clock. `y` is the rim of the shade. */
export const LAMPS = [-0.92, 0.92].map((dx) => ({ x: TABLE.x + dx, y: 2.12, z: TABLE.z, r: 0.21 }));
for (const { x, y, z, r } of LAMPS) {
  piece(rod([0, r * 0.84, 0], [0, top - y, 0], 0.0055, 7, 0.0055, 6), [x, y, z], { skin: 'brass' });
  piece(turned([[0.012, -0.05], [0.034, -0.04], [0.05, -0.01], [0.052, 0]], 20), [x, top, z], { skin: 'brass' });
  piece(turned([[0.052, r * 0.66], [0.046, r * 0.78], [0.03, r * 0.86], [0.012, r * 0.95], [0, r * 0.96]], 20), [x, y, z], { skin: 'brass' });
}

/* Light ----------------------------------------------------------------------------------------- */

const evening = WINDOWS.map((z): Source => ({ kind: 'pane', points: [5, 6], at: [west - WINDOW.deep + 0.02, MIDDLE, z], across: [0, 0, -WINDOW.half * 2], up: [0, WINDOW.top - WINDOW.sill, 0] }));
plan.finish({
  walls: ROOM,
  holes: { west: ([, y, z]) => inWindow(z, y) },
  lights: [
    evening,
    LAMPS.map(({ x, y, z }): Source => ({ kind: 'shade', at: [x, y + 0.05, z] })),
    // What comes out of the stove, and a small lamp in the chimney, or nobody would see what is in the pots.
    [
      { kind: 'pane', points: [4, 3], at: [FIRE.x, FIRE.y, FIRE.z + 0.02], across: [FIRE.wide, 0, 0], up: [0, FIRE.high * 1.6, 0], power: 1 },
      { kind: 'strip', power: 1.5, from: [X - 0.7, HEARTH.high - 0.05, north + HEARTH.deep - 0.14], along: 0, length: 1.4, face: [0, -0.72, -0.69] },
    ],
  ],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [1, 'bounced'], [2, 'direct'], [2, 'bounced']],
  probes: () => ({
    clock: [CLOCK.x, CLOCK.y, CLOCK.z + 0.3],
    lamp: [LAMPS[0]!.x, LAMPS[0]!.y + 0.1, LAMPS[0]!.z + 0.32],
    box: [BOX.x, TABLE.top + 0.2, BOX.z + 0.12],
    list: [PAD.x, TABLE.top + 0.08, PAD.z],
    egg: [EGG.x, TABLE.top + 0.12, EGG.z + 0.1],
  }),
});
