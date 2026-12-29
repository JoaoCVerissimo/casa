/** The plan of the finance room. See `src/casa/plan.ts` for how plans work. Run `pnpm bake finance` after changing it. */
import * as THREE from 'three';
import { chesterfield, from, palm } from '../casa/furniture.ts';
import { DOORS, WALL } from '../casa/house.ts';
import { arched, band, joinery } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, inward, ring, rod, sawn, stepped, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';
import { dice } from '../lib/dice.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];
const ALL = 'xXyYzZ';

export const MARBLE: Skin = { colour: '#b3a184', grain: 'mottled', depth: 0.05, gloss: 0.62 };
/** Around the floor, and around everything made of steel. */
export const STONE: Skin = { colour: '#48382d', grain: 'mottled', depth: 0.5, gloss: 0.6 };
const PLASTER: Skin = { colour: '#d8c9a9', grain: 'mottled', depth: 0.03, gloss: 0 };
/** The flowers on the ceiling: plaster as well, but somebody has gone over them with gold. */
const ROSE: Skin = { colour: '#c9ab72', grain: 'mottled', depth: 0.06, gloss: 0.12 };
/** What the walls are covered with. The browser presses a pattern into it, see `patterns.ts`. */
export const LEATHER: Skin = { colour: '#59402a', grain: 'leather', depth: 0.16, gloss: 0.2 };
export const WOOD: Skin = { colour: '#5b3b2b', grain: 'straight', depth: 0.5, gloss: 0.46 };
export const DARK: Skin = { colour: '#422b20', grain: 'straight', depth: 0.45, gloss: 0.36 };
export const PANEL: Skin = { colour: '#674433', grain: 'figured', depth: 0.6, gloss: 0.5 };
export const GILT: Skin = { colour: '#ad8746', grain: 'mottled', depth: 0.14, gloss: 0.62, metal: true };
const VELVET: Skin = { colour: '#26392e', grain: 'leather', depth: 0.3, gloss: 0 };
/** The leather a table like this one is covered with. */
const BAIZE: Skin = { colour: '#2f4838', grain: 'leather', depth: 0.3, gloss: 0.26 };
const HIDE: Skin = { colour: '#5e3423', grain: 'leather', depth: 0.42, gloss: 0.5 };
const GUN: Skin = { colour: '#a99d8d', grain: 'mottled', depth: 0.14, gloss: 0.6, metal: true };
/** The board that the letters and numbers hang on. */
export const ENAMEL: Skin = { colour: '#1c1713', grain: 'mottled', depth: 0.08, gloss: 0.24 };
const BULLION: Skin = { colour: '#e0aa3e', grain: 'mottled', depth: 0.06, gloss: 0.84, metal: true };
/** What the vault is lined with, like a box for a ring. */
const LINING: Skin = { colour: '#4a1e1c', grain: 'leather', depth: 0.3, gloss: 0 };
const EBONITE: Skin = { colour: '#1b1614', grain: 'mottled', depth: 0.06, gloss: 0.66 };
const LEAF: Skin = { colour: '#49583b', grain: 'mottled', depth: 0.3, gloss: 0.16 };

/** The middle of the room is right behind its door. */
export const X = DOORS.finance.x;
export const ROOM = { west: X - 5.2, east: X + 5.2, north: -22.6, south: WALL.back, top: 5.2 } as const;
const { west, east, north, south, top } = ROOM;
const { along, cornice, curtain, doors, knobs, panelled, wayBack } = joinery(plan, ROOM, { wood: WOOD, dark: DARK, panel: PANEL });
export { knobs };
/** How high the panelling goes. */
const RAIL = 1.34;

/** Three tall windows in the east, for the morning, when the markets open. */
export const WINDOW = { ...arched(0.66, 2.96, 0.66), sill: 0.76, top: 3.62, deep: 0.34, apart: 2.7 };
export const WINDOWS = [-19.5, -16.8, -14.1] as const;
const inWindow = (z: number, y: number) => WINDOWS.some((c) => Math.abs(z - c) < WINDOW.half && y > WINDOW.sill && y < WINDOW.at(z - c));
export const OPENINGS: Opening[] = [{ kind: 'window', at: [east, (WINDOW.sill + WINDOW.top) / 2, WINDOWS[1]], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, many: 3, apart: WINDOW.apart }];

/* The shell ----------------------------------------------------------------------------------- */

box([west - 0.2, -0.1, north - 0.2], [east + 0.5, 0, south + 0.4], { sides: 'Y', fine: 7, skin: MARBLE, tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: LEATHER, tag: 'north' });
box([west - 0.02, 0, north], [west, top, south], { sides: 'X', fine: 5, skin: LEATHER, tag: 'west' });
box([east, 0, north], [east + 0.02, top, south], { sides: 'x', fine: 5, skin: LEATHER, tag: 'east' });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 3, skin: LEATHER, tag: 'south' });
box([west, top, north], [east, top + 0.06, south], { sides: 'y', fine: 4, skin: PLASTER, tag: 'ceiling' });

/** Beams both ways, and a coffer between any four of them. */
export const COFFER = 2.6;
const LONG = [-1, 0, 1].map((k) => X + k * COFFER);
const BEAMS = [4, 3, 2, 1].map((k) => south - (k * (south - north)) / 5);
{
  const [half, deep] = [0.12, 0.25];
  for (const z of BEAMS) {
    box([west, top - deep, z - half], [east, top, z + half], { sides: 'yzZ', fine: 4, skin: WOOD });
    box([west, top - deep - 0.03, z - 0.07], [east, top - deep, z + 0.07], { sides: 'yzZ', fine: 4, skin: DARK });
  }
  const ends = [north, ...BEAMS, south];
  for (const x of LONG) {
    for (let i = 0; i + 1 < ends.length; i++) {
      const [a, b] = [ends[i]! + (i ? half : 0), ends[i + 1]! - (i + 2 < ends.length ? half : 0)];
      box([x - half, top - deep, a], [x + half, top, b], { sides: 'yxX', fine: 4, skin: WOOD });
      box([x - 0.07, top - deep - 0.03, a], [x + 0.07, top - deep, b], { sides: 'yxX', fine: 4, skin: DARK });
    }
    for (const z of BEAMS) box([x - 0.17, top - deep - 0.06, z - 0.17], [x + 0.17, top - deep + 0.02, z + 0.17], { sides: 'xXyzZ', fine: 6, skin: PANEL });
  }
  /** Four boards along the inside of a coffer. */
  const lining = (c: number, d: number, a: number, b: number, wide: number, low: number, skin: Skin) => {
    box([c, low, a], [d, top, a + wide], { sides: 'yZ', fine: 3, skin });
    box([c, low, b - wide], [d, top, b], { sides: 'yz', fine: 3, skin });
    box([c, low, a + wide], [c + wide, top, b - wide], { sides: 'yX', fine: 3, skin });
    box([d - wide, low, a + wide], [d, top, b - wide], { sides: 'yx', fine: 3, skin });
  };
  const sides = [west + 0.05, ...LONG, east - 0.05];
  const rose = () => turned([[0, -0.052], [0.022, -0.05], [0.036, -0.036], [0.05, -0.03], [0.1, -0.036], [0.128, -0.022], [0.15, -0.026], [0.166, -0.012], [0.17, 0]], 20);
  for (let k = 0; k + 1 < sides.length; k++)
    for (let i = 0; i + 1 < ends.length; i++) {
      const [c, d] = [sides[k]! + half, sides[k + 1]! - half];
      const [a, b] = [ends[i]! + (i ? half : half + 0.05), ends[i + 1]! - (i + 2 < ends.length ? half : half + 0.05)];
      lining(c, d, a, b, 0.16, top - 0.12, DARK);
      lining(c + 0.16, d - 0.16, a + 0.16, b - 0.16, 0.1, top - 0.065, PANEL);
      lining(c + 0.26, d - 0.26, a + 0.26, b - 0.26, 0.028, top - 0.05, GILT);
      piece(rose(), [(c + d) / 2, top, (a + b) / 2], { skin: ROSE });
    }
}
cornice();
{
  // Teeth under it, the way the Greeks did it.
  const teeth = (from: number, to: number, put: (a: number, b: number) => void) => {
    const many = Math.round((to - from) / 0.15);
    for (let i = 0; i < many; i++) put(from + ((i + 0.25) * (to - from)) / many, from + ((i + 0.75) * (to - from)) / many);
  };
  const [low, high] = [top - 0.15, top - 0.09];
  teeth(west + 0.14, east - 0.14, (a, b) => box([a, low, north + 0.09], [b, high, north + 0.14], { sides: 'xXyZ', fine: 1, skin: WOOD }));
  teeth(north + 0.14, south, (a, b) => {
    box([west + 0.09, low, a], [west + 0.14, high, b], { sides: 'XyzZ', fine: 1, skin: WOOD });
    box([east - 0.14, low, a], [east - 0.09, high, b], { sides: 'xyzZ', fine: 1, skin: WOOD });
  });
}

/* The windows in the east --------------------------------------------------------------------- */

{
  const { half, sill, spring, r, y, bend, deep, top: high } = WINDOW;
  const out = east + deep;
  const edges = [north, ...WINDOWS.flatMap((c) => [c - half - 0.12, c + half + 0.12]), south];
  for (let i = 0; i < edges.length; i += 2) panelled(edges[i]!, edges[i + 1]!, along('east'), RAIL);
  for (const c of WINDOWS) {
    for (const k of [-1, 1]) box([east + 0.001, sill, c + k * half], [out, spring, c + k * (half + 0.03)], { sides: k < 0 ? 'Z' : 'z', fine: 5, skin: WOOD });
    piece(inward(new THREE.CylinderGeometry(r, r, deep - 0.002, 24, 2, true, -bend, bend * 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2)), [east + deep / 2, y, c], { skin: WOOD });
    // Panelling below, a sill as deep as a book, and a frame around it with a keystone.
    panelled(c - half - 0.12, c + half + 0.12, along('east'), sill - 0.14);
    box([out, sill - 0.045, c - half - 0.17], [east - 0.17, sill, c + half + 0.17], { sides: 'xyYzZ', fine: 7, skin: PANEL });
    box([east, sill - 0.1, c - half - 0.14], [east - 0.12, sill - 0.045, c + half + 0.14], { sides: 'xyzZ', fine: 6, skin: DARK });
    for (const k of [-1, 1]) {
      box([east, sill, c + k * half], [east - 0.045, spring, c + k * (half + 0.12)], { sides: 'xzZ', fine: 5, skin: DARK });
      box([east, spring - 0.07, c + k * (half - 0.01)], [east - 0.075, spring, c + k * (half + 0.15)], { sides: 'xyYzZ', fine: 6, skin: WOOD });
    }
    piece(band(r + 0.12, 0.12, bend, 0.046, 30).rotateY(Math.PI / 2), [east - 0.023, y, c], { skin: DARK, along: 2 });
    piece(sawn([[-0.08, 0.2], [0.08, 0.2], [0.052, -0.03], [-0.052, -0.03]], 0.09, 0.008).rotateY(Math.PI / 2), [east - 0.045, high, c], { skin: PANEL });
    // The window itself: two wings, a transom, and three rays above it.
    const x = out - 0.07;
    const bar = (z0: number, y0: number, z1: number, y1: number, thick: number) => box([x - thick / 2, y0, z0], [x + thick / 2, y1, z1], { sides: 'xyYzZ', fine: 4, skin: WOOD, tag: 'glazing' });
    for (const k of [-1, 1]) bar(c + k * half - (k > 0 ? 0.05 : 0), sill, c + k * half + (k > 0 ? 0 : 0.05), spring, 0.05);
    bar(c - half, sill, c + half, sill + 0.08, 0.05);
    bar(c - half, spring - 0.035, c + half, spring + 0.035, 0.06);
    bar(c - 0.035, sill, c + 0.035, spring, 0.055);
    for (const k of [-0.5, 0.5]) bar(c + k * half - 0.011, sill, c + k * half + 0.011, spring, 0.026);
    for (const t of [1, 2, 3]) bar(c - half, sill + t * 0.55 - 0.011, c + half, sill + t * 0.55 + 0.011, 0.026);
    piece(band(r, 0.05, bend * 0.995, 0.05, 28).rotateY(Math.PI / 2), [x, y, c], { skin: WOOD, along: 2, tag: 'glazing' });
    piece(band(r * 0.46, 0.022, bend * 0.995, 0.028, 18).rotateY(Math.PI / 2), [x, y, c], { skin: WOOD, along: 2, tag: 'glazing' });
    for (const k of [1, 2, 3]) {
      const a = (k * Math.PI) / 4;
      piece(rod([0, Math.sin(a) * r * 0.45, Math.cos(a) * r * 0.45], [0, Math.sin(a) * r * 0.97, Math.cos(a) * r * 0.97], 0.012, 6, 0.012, 3), [x, y, c], { skin: WOOD, tag: 'glazing' });
    }
    // Curtains, on a brass rod with a knob at each end.
    const rail = high + 0.32;
    piece(rod([0, 0, -half - 0.56], [0, 0, half + 0.56], 0.015, 8, 0.015, 6), [east - 0.17, rail, c], { skin: 'brass', along: 2 });
    for (const k of [-1, 1] as const) {
      piece(ball(0.034, 12, 9), [east - 0.17, rail, c + k * (half + 0.58)], { skin: 'brass' });
      piece(rod([0, 0, 0], [-0.17, 0, 0], 0.01, 6), [east, rail, c + k * (half + 0.3)], { skin: 'brass', along: 0 });
      curtain([east - 0.115, rail - 0.02, c + k * (half + 0.52)], 0.54, rail - 0.05, -k as 1 | -1, VELVET, -1);
      box([east - 0.19, 0.05, c + k * (half + 0.12)], [east - 0.145, rail - 0.05, c + k * (half + 0.47)], { sides: '', ghost: true, skin: VELVET });
    }
  }
}
panelled(north, south, along('west'), RAIL);
wayBack(X, RAIL);

/* The wall in the north ------------------------------------------------------------------------ */

/** Everything on it lies between two flat columns, or outside of them. */
const COLUMN = 2.45;
panelled(X - COLUMN, X + COLUMN, along('north'), RAIL);
for (const s of [-1, 1]) {
  const post = (half: number, low: number, high: number, out: number, some: Partial<Some> = {}) => box([X + s * COLUMN - half, low, north], [X + s * COLUMN + half, high, north + out], { sides: 'xXyYZ', fine: 5, skin: WOOD, along: 1, ...some });
  post(0.1, 0.3, 4.5, 0.12);
  for (const t of [-0.056, 0, 0.056]) box([X + s * COLUMN + t - 0.015, 0.42, north + 0.12], [X + s * COLUMN + t + 0.015, 4.36, north + 0.13], { sides: 'xXyYZ', fine: 4, skin: PANEL, along: 1 });
  post(0.135, 0, 0.24, 0.17, { skin: DARK });
  post(0.118, 0.24, 0.3, 0.145, { skin: PANEL });
  post(0.112, 4.42, 4.45, 0.135, { skin: GILT, along: 0 });
  post(0.118, 4.5, 4.62, 0.14, { skin: DARK, along: 0 });
  // Two scrolls, as on every bank.
  for (const e of [-1, 1]) piece(stepped([[0.058, 0], [0.058, 0.026], [0.044, 0.03], [0.04, 0.024], [0.026, 0.026], [0.012, 0.034], [0, 0.034]], 24).rotateX(Math.PI / 2), [X + s * COLUMN + e * 0.098, 4.6, north + 0.13], { skin: GILT });
  post(0.16, 4.66, 4.72, 0.2, { skin: PANEL, along: 0 });
}
/** The beam that they carry, all the way across. */
box([west, 4.72, north], [east, 4.98, north + 0.13], { sides: 'yZ', fine: 5, skin: WOOD });
box([west, 4.72, north + 0.13], [east, 4.76, north + 0.155], { sides: 'yYZ', fine: 4, skin: GILT });

/** The board with the prices: letters on small flaps, in four groups. */
export const BOARD = { x: X, z: north + 0.05, top: 3.64, rows: 10, pitch: 0.2, wide: 0.124, high: 0.178, step: 0.131, groups: [5, 11, 8, 6], gap: 0.105 } as const;
const ACROSS = BOARD.groups.reduce((sum, n) => sum + n, 0);
const HALF = (ACROSS * BOARD.step + (BOARD.groups.length - 1) * BOARD.gap) / 2;
/** Where a letter hangs: the middle of it. */
export function cellAt(row: number, col: number): [x: number, y: number] {
  let [group, before] = [0, 0];
  while (col >= before + BOARD.groups[group]!) before += BOARD.groups[group++]!;
  return [BOARD.x - HALF + (col + 0.5) * BOARD.step + group * BOARD.gap, BOARD.top - (row + 0.5) * BOARD.pitch];
}
/** Where the groups begin and end, for what is written above them. */
export const COLUMNS = BOARD.groups.map((n, i) => {
  const first = BOARD.groups.slice(0, i).reduce((sum, m) => sum + m, 0);
  return [cellAt(0, first)[0] - BOARD.step / 2, cellAt(0, first + n - 1)[0] + BOARD.step / 2] as const;
});
/** Light on the board, at every row and in ten places across. */
export const GLIMPSES = Array.from({ length: BOARD.rows }, (_, row) => Array.from({ length: 10 }, (_, k) => plan.spot([BOARD.x + ((k + 0.5) / 5 - 1) * HALF, cellAt(row, 0)[1], BOARD.z + 0.05], [0, 0, 1])));
/** The inside of its frame. */
export const FACE = { half: HALF + 0.07, low: BOARD.top - BOARD.rows * BOARD.pitch - 0.05, high: BOARD.top + 0.17 } as const;
{
  const { half, low, high } = FACE;
  box([X - half, low, north], [X + half, high, BOARD.z], { sides: 'Z', fine: 8, skin: ENAMEL, tag: 'board' });
  const frame = (wide: number, less: number, out: number, skin: Skin) => {
    const [h, a, b] = [half + less, low - less, high + less];
    box([X - h - wide, b, north], [X + h + wide, b + wide, north + out], { sides: 'xXyYZ', fine: 6, skin });
    box([X - h - wide, a - wide, north], [X + h + wide, a, north + out], { sides: 'xXyYZ', fine: 6, skin });
    for (const s of [-1, 1]) box([X + s * h, a, north], [X + s * (h + wide), b, north + out], { sides: 'xXZ', fine: 6, skin, along: 1 });
  };
  frame(0.018, 0, 0.115, GILT);
  frame(0.085, 0.018, 0.145, WOOD);
  box([X - half - 0.14, high + 0.103, north], [X + half + 0.14, high + 0.143, north + 0.2], { sides: 'xXyYZ', fine: 6, skin: DARK });
}
/** Above it, a brass tube with the light on its lower side. */
export const BARS: { from: Vec; long: number; face: Vec; power: number }[] = [{ from: [X - 1.95, FACE.high + 0.14, north + 0.33], long: 3.9, face: [0, -0.8, -0.6], power: 0.6 }];
for (const { from: [x, y, z], long } of BARS) for (const t of [0.05, 0.35, 0.65, 0.95]) piece(bent([[0, -0.02, -0.2], [0, 0.035, -0.12], [0, 0.03, -0.03], [0, 0.012, 0]], 0.0055, 10, 6), [x + long * t, y, z], { skin: 'brass' });

/** Clocks above it. The large one shows what time it is here, and the small ones what time it is where the money is. */
export const CLOCK = { x: X, y: 4.43, r: 0.24 } as const;
export const SMALL = { y: 4.42, r: 0.158, apart: 0.5, plate: 4.17 } as const;
/** From west to east, in the order in which the day gets there last. */
export const CITIES = (['new-york', 'london', 'frankfurt', 'hong-kong', 'tokyo', 'sydney'] as const).map((id, i) => {
  const x = X + (i < 3 ? i - 3 : i - 2) * SMALL.apart + (i < 3 ? -0.12 : 0.12);
  return { id, x, spot: plan.spot([x, SMALL.y, north + 0.08], [0, 0, 1]) };
});
for (const { x } of CITIES) box([x - 0.12, SMALL.plate - 0.028, north], [x + 0.12, SMALL.plate + 0.028, north + 0.012], { sides: 'xXyYZ', fine: 20, skin: 'brass', tag: 'plate' });
box([X - 0.12, 4.098, north], [X + 0.12, 4.098 + 0.05, north + 0.012], { sides: 'xXyYZ', fine: 20, skin: 'brass', tag: 'plate' });

/** Steel to the left and to the right of it, both in a frame of dark stone. */
const SAFE = 3.875;
for (const s of [-1, 1]) {
  const [a, b] = s < 0 ? [west, X - COLUMN - 0.1] : [X + COLUMN + 0.1, east];
  box([a, 0, north], [b, 2.86, north + 0.1], { sides: 'xXYZ', fine: 6, skin: STONE, tag: s < 0 ? 'around the vault' : undefined });
  box([a, 0, north], [b, 0.16, north + 0.14], { sides: 'xXYZ', fine: 5, skin: STONE });
  box([a, 2.86, north], [b, 2.92, north + 0.15], { sides: 'xXyYZ', fine: 5, skin: STONE });
  box([a, 2.82, north + 0.1], [b, 2.835, north + 0.112], { sides: 'yYZ', fine: 5, skin: GILT });
}
/** Round heads of bolts, and where they find their light. */
export const STUDS: { at: Vec; r: number; spot: number }[] = [];
const stud = (at: Vec, r: number) => STUDS.push({ at, r, spot: plan.spot([at[0], at[1], at[2] + 0.02], [0, 0, 1]) });

/**
 * A vault behind a round door. The hinge is where the door turns, and `open` how far: any further, and the wheel would
 * scratch the wall. `hole` is how wide the way in is, and `back` how far it goes.
 */
export const VAULT = { x: X - SAFE, y: 1.44, r: 0.95, hole: 0.97, back: north - 0.95, hinge: [X - SAFE - 1.08, 1.44, north + 0.23] as Vec, open: 1.32 } as const;
const inVault = (x: number, y: number) => Math.hypot(x - VAULT.x, y - VAULT.y) < VAULT.hole;
/** The heads of the bolts on its door. They swing along with it. */
export const DOOR_STUDS: typeof STUDS = [];
/** Bars that slide into the frame once somebody turns the wheel: which way they point, how far out the middle of them is, how thick they are, and how far in front of the stone. */
export const BARS_OF_DOOR: { a: number; mid: number; thick: number; out: number; spot: number }[] = [];
/** What moves on its own has a tag, see `things/vault.ts`. */
export const MOVES = { door: 'door of the vault', wheel: 'wheel of the vault' } as const;
{
  const { x, y, r } = VAULT;
  const face = north + 0.1;
  const put = (shape: THREE.BufferGeometry, dx: number, dy: number, out: number, skin: Skin | 'steel' | 'brass', tag?: string, along: 0 | 1 | 2 = 1) => piece(shape, [x + dx, y + dy, face + out], { skin, along, tag });
  const flat = (profile: [number, number][], n = 72) => stepped(profile, n).rotateX(Math.PI / 2);
  const { door, wheel } = MOVES;
  const head = (dx: number, dy: number, out: number, r: number) => DOOR_STUDS.push({ at: [x + dx, y + dy, face + out], r, spot: plan.spot([x + dx, y + dy, face + out + 0.02], [0, 0, 1]) });
  // The frame, and the way in: two steps, which the door fits into like a stopper.
  put(flat([[1.17, 0], [1.17, 0.03], [1.155, 0.05], [1.1, 0.062], [1.0, 0.062], [0.985, 0.05], [0.972, 0]]), 0, 0, 0, GUN);
  put(flat([[0.972, 0], [0.956, 0], [0.955, -0.004], [0.955, -0.066], [0.95, -0.07], [0.902, -0.07], [0.9, -0.074], [0.9, -0.2]]), 0, 0, 0, 'steel');
  put(flat([[r, 0], [r, 0.09], [0.935, 0.105], [0.83, 0.108], [0.822, 0.1], [0.818, 0.074], [0.7, 0.074], [0.694, 0.092], [0.68, 0.106], [0.52, 0.106], [0.512, 0.116], [0.5, 0.15], [0.488, 0.158], [0.17, 0.158], [0.16, 0.15], [0.158, 0.13], [0, 0.13]]), 0, 0, 0, 'steel', door);
  // The side of it that nobody sees before it is open.
  put(stepped([[r, 0], [0.935, 0], [0.935, 0.055], [0.93, 0.06], [0.888, 0.06], [0.885, 0.066], [0.885, 0.145], [0.872, 0.158], [0.78, 0.158], [0.772, 0.15], [0.772, 0.128], [0.5, 0.128], [0.492, 0.136], [0.492, 0.15], [0.48, 0.158], [0.2, 0.158], [0.19, 0.17], [0.18, 0.2], [0.165, 0.208], [0, 0.208]], 72).rotateX(-Math.PI / 2), 0, 0, 0, 'steel', door);
  put(ring(0.635, 0.012, 64, 8), 0, 0, -0.13, 'brass', door);
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * Math.PI * 2;
    head(Math.cos(a) * 0.885, Math.sin(a) * 0.885, 0.106, 0.02);
    if (i % 2) stud([x + Math.cos(a) * 1.06, y + Math.sin(a) * 1.06, face + 0.062], 0.017);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    BARS_OF_DOOR.push({ a, mid: 0.66, thick: 0.026, out: 0.094, spot: plan.spot([x + c * 0.66, y + s * 0.66, face + 0.125], [0, 0, 1]) });
    put(rod([c * 0.655, s * 0.655, 0], [c * 0.705, s * 0.705, 0], 0.036, 12), 0, 0, 0.096, 'brass', door);
  }
  // Those that hold it, all around its edge.
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    BARS_OF_DOOR.push({ a, mid: 0.82, thick: 0.034, out: -0.106, spot: plan.spot([x + Math.cos(a) * 0.83, y + Math.sin(a) * 0.83, face - 0.17], [0, 0, -1]) });
  }
  // The wheel, with five handles to hold on to.
  put(turned([[0.075, 0], [0.075, 0.03], [0.045, 0.045], [0.04, 0.16], [0.062, 0.17], [0.066, 0.2], [0.045, 0.222], [0, 0.228]], 28).rotateX(Math.PI / 2), 0, 0, 0.13, 'brass', wheel);
  put(ring(0.25, 0.0145, 56, 10), 0, 0, 0.318, 'brass', wheel);
  for (let i = 0; i < 5; i++) {
    const a = 0.31 + (i / 5) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    put(rod([c * 0.05, s * 0.05, 0], [c * 0.35, s * 0.35, 0], 0.0115, 10, 0.0095, 4), 0, 0, 0.318, 'brass', wheel);
    put(rod([c * 0.29, s * 0.29, 0], [c * 0.395, s * 0.395, 0], 0.0165, 12, 0.0205, 2), 0, 0, 0.318, EBONITE, wheel);
    put(ball(0.0215, 12, 8), c * 0.397, s * 0.397, 0.318, EBONITE, wheel);
  }
  // Two dials that only somebody with a good memory can use.
  for (const s of [-1, 1]) {
    put(turned([[0.066, 0], [0.066, 0.012], [0.06, 0.018], [0.046, 0.02], [0.044, 0.03], [0.03, 0.034], [0.026, 0.056], [0.02, 0.06], [0, 0.06]], 32).rotateX(Math.PI / 2), s * 0.33, 0.24, 0.158, 'brass', door);
  }
  // And what it hangs on.
  const hinge = -r - 0.13;
  put(rod([0, -0.7, 0], [0, 0.7, 0], 0.042, 16, 0.042, 8), hinge, 0, 0.13, 'steel');
  for (const s of [-1, 1]) {
    put(stepped([[0.066, -0.13], [0.07, -0.12], [0.07, 0.12], [0.066, 0.13], [0.03, 0.132]], 22), hinge, s * 0.46, 0.13, GUN);
    put(turned([[0.05, 0], [0.052, 0.02], [0.03, 0.04], [0.036, 0.06], [0.02, 0.084], [0, 0.088]], 16), hinge, s * 0.7 - (s < 0 ? 0.09 : 0), 0.13, 'brass');
    const long = -hinge - 0.5;
    put(sawn([[0, -0.062], [long, -0.062], [long, 0.062], [0, 0.062]], 0.052, 0.005), hinge, s * 0.46, 0.132, GUN, door, 0);
    for (const dx of [-0.86, -0.74, -0.62]) head(dx, s * 0.46, 0.158, 0.02);
  }
  // The light only knows it closed.
  for (let k = 0; k < 4; k++) {
    const c = Math.cos((k * Math.PI) / 8 + 0.2) * r;
    const h = Math.sin((k * Math.PI) / 8 + 0.2) * r;
    box([x - c, y - h, face], [x + c, y + h, face + 0.09], { sides: '', ghost: true, skin: 'steel', white: 0.5, tag: door });
  }
}

/** What is in the vault: a pillar in the middle for the one thing that matters, and to both sides of it a bit of gold. */
export const PILLAR = { x: VAULT.x, z: VAULT.back + 0.42, top: 0.97, half: 0.27, front: VAULT.back + 0.66 } as const;
{
  const { x, back } = VAULT;
  const [low, high, half, front] = [0.42, 2.5, 1.12, north - 0.1];
  box([x - half, low, back - 0.02], [x + half, high, back], { sides: 'Z', fine: 9, skin: LINING });
  box([x - half - 0.02, low, back], [x - half, high, front], { sides: 'X', fine: 6, skin: GUN });
  box([x + half, low, back], [x + half + 0.02, high, front], { sides: 'x', fine: 6, skin: GUN });
  box([x - half, low - 0.02, back], [x + half, low, front], { sides: 'Y', fine: 6, skin: STONE });
  box([x - half, high, back], [x + half, high + 0.02, front], { sides: 'y', fine: 6, skin: GUN });
  // A gilded frame on the velvet.
  for (const [a, b] of [[[-0.86, 2.2], [0.86, 2.224]], [[-0.86, 0.6], [0.86, 0.624]], [[-0.86, 0.624], [-0.836, 2.2]], [[0.836, 0.624], [0.86, 2.2]]] as const) box([x + a[0], a[1], back], [x + b[0], b[1], back + 0.014], { sides: 'xXyYZ', fine: 8, skin: GILT });
  const { z, top: up, half: wide, front: near } = PILLAR;
  const deep = near - z;
  box([x - wide, low, z - deep], [x + wide, up - 0.07, near], { sides: 'xXZ', fine: 10, skin: WOOD, along: 1 });
  box([x - wide + 0.05, low + 0.1, near], [x + wide - 0.05, up - 0.2, near + 0.008], { sides: 'xXyYZ', fine: 10, skin: PANEL, along: 1 });
  box([x - wide - 0.02, up - 0.07, z - deep - 0.02], [x + wide + 0.02, up - 0.045, near + 0.02], { sides: 'xXyZ', fine: 12, skin: GILT });
  box([x - wide - 0.045, up - 0.045, z - deep - 0.045], [x + wide + 0.045, up, near + 0.045], { sides: 'xXyYZ', fine: 14, skin: PANEL });
  const bar = () => sawn([[-0.05, 0], [0.05, 0], [0.036, 0.056], [-0.036, 0.056]], 0.25, 0.006);
  for (const s of [-1, 1]) {
    const [a, b] = [x + s * 0.5, x + s * half];
    box([a, low, back], [b, 0.88, back + 0.5], { sides: 'xXZ', fine: 7, skin: WOOD, along: 1 });
    box([a - s * 0.02, 0.88, back], [b, 0.905, back + 0.52], { sides: 'xXyYZ', fine: 12, skin: DARK });
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) piece(bar(), [x + s * 0.78 + (i - (2 - row) / 2) * 0.112, 0.905 + row * 0.0565, back + 0.3 - row * 0.012], { skin: BULLION, along: 2 });
  }
}

/** Boxes that people rent to put things in. There is room for a lot of ideas in here. */
export const SAFES = { x: X + SAFE, low: 0.4, high: 2.64, half: 1.16, across: 10, up: 14 } as const;
export const DOORLETS: { at: Vec; spot: number }[] = [];
{
  const { x, low, high, half, across, up } = SAFES;
  const face = north + 0.1;
  box([x - half, low, face], [x + half, high, face + 0.004], { sides: 'Z', fine: 6, skin: EBONITE });
  for (const [a, b, some] of [[[x - half - 0.05, high], [x + half + 0.05, high + 0.05], 'xXyYZ'], [[x - half - 0.05, low - 0.05], [x + half + 0.05, low], 'xXyYZ'], [[x - half - 0.05, low], [x - half, high], 'xXZ'], [[x + half, low], [x + half + 0.05, high], 'xXZ']] as const) box([a[0], a[1], face], [b[0], b[1], face + 0.055], { sides: some, fine: 8, skin: GUN });
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const at: Vec = [x - half + ((i + 0.5) * half * 2) / across, high - ((j + 0.5) * (high - low)) / up, face + 0.004];
      DOORLETS.push({ at, spot: plan.spot([at[0], at[1], at[2] + 0.035], [0, 0, 1]) });
    }
}

/** Two pieces of paper worth keeping, above the steel. What is on them is up to `patterns.ts`. */
export const PAPERS = [-1, 1].map((s) => ({ x: X + s * SAFE, y: 3.72, wide: 1.34, high: 0.92 }));
for (const [i, { x, y, wide, high }] of PAPERS.entries()) {
  box([x - wide / 2, y - high / 2, north], [x + wide / 2, y + high / 2, north + 0.016], { sides: 'Z', fine: 9, skin: 'paper', tag: `paper ${i}` });
  for (const [more, out, skin] of [[0.016, 0.034, GILT], [0.075, 0.05, WOOD]] as const) {
    const less = more > 0.05 ? 0.016 : 0;
    const [w, h] = [wide / 2 + less, high / 2 + less];
    const t = more - less;
    box([x - w - t, y + h, north], [x + w + t, y + h + t, north + out], { sides: 'xXyYZ', fine: 7, skin });
    box([x - w - t, y - h - t, north], [x + w + t, y - h, north + out], { sides: 'xXyYZ', fine: 7, skin });
    for (const s of [-1, 1]) box([x + s * w, y - h, north], [x + s * (w + t), y + h, north + out], { sides: 'xXZ', fine: 7, skin, along: 1 });
  }
}

/* The counter under the board ------------------------------------------------------------------ */

const random = dice(1929);
/** A lamp for people who work late: a foot of brass, and a shade of green glass. Where the middle of the glass is. */
export const DESK_LAMPS: { at: Vec; turn: number }[] = [];
function banker(x: number, y: number, z: number, turn: number): void {
  const at = from({ x, z, turn });
  piece(stepped([[0.088, 0], [0.09, 0.006], [0.086, 0.014], [0.05, 0.022], [0.03, 0.03], [0.018, 0.045], [0.011, 0.07], [0.0095, 0.2], [0.016, 0.21], [0.016, 0.22], [0.0085, 0.23], [0.0075, 0.33]], 26), [x, y, z], { skin: 'brass' });
  piece(bent([[0, 0.326, 0], [0, 0.352, 0.012], [0, 0.358, 0.045], [0, 0.345, 0.066]], 0.0068, 12, 7), [x, y, z], { skin: 'brass', turn });
  for (const s of [-1, 1]) piece(ball(0.011, 10, 7), at(s * 0.142, y + 0.338, 0.066), { skin: 'brass' });
  // A chain to pull.
  for (let i = 0; i < 7; i++) piece(ball(0.0034, 6, 4), at(0.05, y + 0.27 - i * 0.0105, 0.08), { skin: 'brass' });
  DESK_LAMPS.push({ at: at(0, y + 0.32, 0.066), turn });
}
/** An account book, lying down: two boards with paper between them. */
function ledger(x: number, y: number, z: number, turn: number, [wide, thick, deep]: Vec, skin: Skin | 'oxblood' | 'green'): number {
  const put = (dy: number, size: Vec, dx: number, some: Some['skin'], sides: string) => part(x, z, turn, [dx, y + dy, 0], size, { sides, fine: 12, skin: some, along: 0 });
  put(0.002, [wide, 0.004, deep], 0, skin, 'xXYzZ');
  put(thick / 2, [wide - 0.012, thick - 0.008, deep - 0.014], -0.003, 'paper', 'xXzZ');
  put(thick - 0.002, [wide, 0.004, deep], 0, skin, 'xXYzZ');
  put(thick / 2, [0.006, thick, deep], wide / 2 - 0.003, skin, 'xXzZ');
  return y + thick;
}
export const COUNTER = { top: 1.02, half: 2.12, front: north + 0.66 } as const;
{
  const { top: high, half, front } = COUNTER;
  box([X - half - 0.04, high - 0.04, north + 0.03], [X + half + 0.04, high, front + 0.04], { sides: 'xXyYZ', fine: 14, skin: PANEL });
  box([X - half - 0.02, high - 0.065, north], [X + half + 0.02, high - 0.04, front + 0.015], { sides: 'xXyZ', fine: 6, skin: DARK });
  box([X - half, 0.1, north], [X + half, high - 0.065, front - 0.03], { sides: 'xXZ', fine: 5, skin: WOOD });
  box([X - half - 0.02, 0, north], [X + half + 0.02, 0.1, front], { sides: 'xXYZ', fine: 5, skin: DARK });
  const bays = 6;
  const wide = (half * 2) / bays;
  for (let i = 0; i < bays; i++) doors(X - half + i * wide + 0.03, X - half + (i + 1) * wide - 0.03, 0.15, high - 0.11, front - 0.03);
  for (let i = 0; i <= bays; i++) {
    const x = X - half + i * wide;
    box([x - 0.025, 0.1, front - 0.03], [x + 0.025, high - 0.065, front - 0.008], { sides: 'xXZ', fine: 5, skin: DARK, along: 1 });
  }
  // What clerks leave behind when they go home.
  banker(X - 0.92, high, north + 0.34, 0.1);
  banker(X + 0.92, high, north + 0.34, -0.1);
  let y: number = high;
  for (const [turn, wide2, thick, skin] of [[0.06, 0.44, 0.075, 'oxblood'], [-0.05, 0.42, 0.06, 'green'], [0.12, 0.38, 0.05, HIDE], [-0.02, 0.36, 0.055, 'oxblood']] as const) y = ledger(X - 1.62, y, north + 0.36, turn, [wide2, thick, 0.32], skin);
  y = high;
  for (const [turn, wide2, thick, skin] of [[-0.1, 0.42, 0.07, 'green'], [0.05, 0.4, 0.05, HIDE]] as const) y = ledger(X + 0.3, y, north + 0.38, turn, [wide2, thick, 0.3], skin);
  // One of them is open, and somebody has written in it.
  part(X - 0.32, north + 0.42, 0.06, [0, high + 0.008, 0], [0.58, 0.016, 0.38], { sides: 'xXYzZ', fine: 12, skin: HIDE });
  for (const s of [-1, 1]) part(X - 0.32, north + 0.42, 0.06, [s * 0.139, high + 0.022, 0], [0.27, 0.014, 0.35], { sides: 'xXYzZ', fine: 16, skin: 'paper', tag: 'ledger' });
  // A telephone from the time when somebody at the other end had to plug it in.
  const [tx, tz] = [X + 1.5, north + 0.4];
  const at = from({ x: tx, z: tz, turn: -0.35 });
  const put = (shape: THREE.BufferGeometry, dx: number, dy: number, dz: number, skin: Skin | 'brass') => piece(shape, at(dx, high + dy, dz), { skin, turn: -0.35 });
  put(stepped([[0.076, 0], [0.078, 0.01], [0.066, 0.02], [0.04, 0.028], [0.022, 0.05], [0.018, 0.08], [0.0165, 0.24], [0.026, 0.25], [0.03, 0.272], [0.02, 0.292], [0, 0.296]], 26), 0, 0, 0, EBONITE);
  put(turned([[0.014, 0], [0.014, 0.03], [0.02, 0.05], [0.036, 0.072], [0.039, 0.076], [0.034, 0.074], [0.012, 0.05]], 20).rotateX(Math.PI / 2 - 0.25), 0, 0.272, 0.012, EBONITE);
  put(rod([-0.018, 0, 0], [-0.075, -0.004, 0], 0.0045, 7), 0, 0.215, 0, 'brass');
  put(turned([[0.028, 0], [0.03, 0.006], [0.02, 0.03], [0.0145, 0.05], [0.0145, 0.12], [0.02, 0.135], [0.012, 0.15], [0, 0.152]], 18), -0.078, 0.092, 0, EBONITE);
  put(bent([[-0.078, 0.244, 0], [-0.1, 0.2, 0.02], [-0.12, 0.07, 0.03], [-0.1, 0.012, 0.04], [-0.03, 0.008, 0.06]], 0.0035, 20, 5), 0, 0, 0, HIDE);
  box([tx - 0.07, high, tz - 0.07], [tx + 0.07, high + 0.29, tz + 0.07], { sides: '', ghost: true, skin: EBONITE, white: 0.1 });
  // And something to ring, in case nobody comes.
  piece(turned([[0.046, 0], [0.048, 0.004], [0.046, 0.009], [0.0425, 0.012], [0.041, 0.024], [0.032, 0.039], [0.016, 0.047], [0.006, 0.049], [0.0055, 0.056], [0.009, 0.059], [0.007, 0.065], [0, 0.066]], 26), [X + 1.86, high, north + 0.44], { skin: 'brass' });
}

/* The table in the middle ---------------------------------------------------------------------- */

export const TABLE = { x: X, z: -17.42, top: 0.8, wide: 3.5, deep: 1.3 } as const;
{
  const { x, z, top: high, wide, deep } = TABLE;
  const [w, d] = [wide / 2, deep / 2];
  box([x - w, high - 0.04, z - d], [x + w, high, z + d], { sides: ALL, fine: 14, skin: PANEL });
  box([x - w + 0.03, high - 0.07, z - d + 0.03], [x + w - 0.03, high - 0.04, z + d - 0.03], { sides: 'xXyzZ', fine: 6, skin: DARK });
  // Leather, with a gilded line around it.
  box([x - w + 0.12, high, z - d + 0.12], [x + w - 0.12, high + 0.0015, z + d - 0.12], { sides: 'Y', fine: 16, skin: GILT });
  box([x - w + 0.132, high, z - d + 0.132], [x + w - 0.132, high + 0.003, z + d - 0.132], { sides: 'Y', fine: 16, skin: BAIZE });
  // Drawers under it, more of them at both ends.
  box([x - w + 0.06, high - 0.2, z - d + 0.06], [x + w - 0.06, high - 0.07, z + d - 0.06], { sides: 'xXyzZ', fine: 6, skin: WOOD });
  for (const k of [-1, 0, 1]) {
    const c = x + k * 0.56;
    box([c - 0.25, high - 0.185, z + d - 0.06], [c + 0.25, high - 0.085, z + d - 0.048], { sides: 'xXyYZ', fine: 10, skin: PANEL });
  }
  for (const s of [-1, 1]) {
    const c = x + s * (w - 0.42);
    box([c - 0.34, 0.09, z - d + 0.08], [c + 0.34, high - 0.2, z + d - 0.08], { sides: 'xXzZ', fine: 6, skin: WOOD });
    box([c - 0.37, 0, z - d + 0.05], [c + 0.37, 0.09, z + d - 0.05], { sides: 'xXYzZ', fine: 6, skin: DARK });
    for (const [low, up] of [[0.12, 0.34], [0.355, 0.575]] as const) box([c - 0.31, low, z + d - 0.08], [c + 0.31, up, z + d - 0.064], { sides: 'xXyYZ', fine: 9, skin: PANEL });
    // Flat columns at its corners.
    for (const e of [-1, 1]) box([c + e * 0.34, 0.09, z + d - 0.08], [c + e * 0.375, high - 0.07, z + d - 0.05], { sides: 'xXZ', fine: 6, skin: DARK, along: 1 });
  }
  for (const k of [-1, 0, 1]) for (const s of [-1, 1]) pull(x + k * 0.56 + s * 0.12, high - 0.135, z + d - 0.048);
  for (const s of [-1, 1]) for (const y of [0.23, 0.465]) for (const e of [-1, 1]) pull(x + s * (w - 0.42) + e * 0.15, y, z + d - 0.064);
  banker(x - 0.6, high + 0.003, z - 0.36, 0.12);
  banker(x + 0.6, high + 0.003, z - 0.36, -0.12);
}
/** A brass handle on a drawer. */
function pull(x: number, y: number, z: number): void {
  knobs.push({ at: [x, y, z], spot: plan.spot([x, y, z + 0.03], [0, 0, 1]) });
}

/** What stands on the table for people to use, and how much room each of them takes. */
export const SPOTS = {
  gold: { at: [X - 1.12, TABLE.top + 0.003, TABLE.z + 0.06] as Vec, turn: 0.16, size: [0.56, 0.62, 0.3] as Vec },
  cycles: { at: [X, TABLE.top + 0.003, TABLE.z + 0.16] as Vec, turn: 0, size: [0.56, 0.36, 0.28] as Vec },
  bitcoin: { at: [X + 1.12, TABLE.top + 0.003, TABLE.z + 0.04] as Vec, turn: -0.12, size: [0.36, 0.56, 0.36] as Vec },
  savings: { at: [X + 0.61, TABLE.top + 0.003, TABLE.z + 0.06] as Vec, turn: -0.06, size: [0.46, 0.17, 0.12] as Vec },
} as const;
export type SpotId = keyof typeof SPOTS;
for (const [id, share] of [['gold', [0.8, 0.12, 0.8]], ['bitcoin', [0.8, 0.8, 0.8]], ['cycles', [0.95, 0.75, 0.9]], ['savings', [0.94, 0.5, 0.7]]] as const) {
  const { at, turn, size: [w, h, d] } = SPOTS[id];
  part(at[0], at[2], turn, [0, at[1] + 0.004 + (h * share[1]) / 2, 0], [w * share[0], h * share[1], d * share[2]], { sides: 'xXYzZ', fine: 4, ghost: true, white: 0.35 });
}
/** An inkwell and a pile of telegrams, so that the table does not look like a shop. */
{
  const y = TABLE.top + 0.003;
  const [x, z] = [X + 0.52, TABLE.z + 0.36];
  part(x, z, 0.2, [0, y + 0.006, 0], [0.24, 0.012, 0.13], { sides: 'xXYzZ', fine: 14, skin: DARK });
  for (const dx of [-0.055, 0.055]) piece(stepped([[0.026, 0], [0.028, 0.004], [0.028, 0.03], [0.02, 0.038], [0.014, 0.04], [0.016, 0.048], [0.012, 0.054], [0, 0.056]], 18), from({ x, z, turn: 0.2 })(dx, y + 0.012, 0), { skin: dx < 0 ? 'brass' : EBONITE });
  for (let i = 0; i < 6; i++) part(X - 0.56 + random() * 0.02, TABLE.z + 0.36, -0.25 + random() * 0.3, [0, y + 0.0015 + i * 0.0018, 0], [0.21, 0.0016, 0.135], { sides: 'xXYzZ', fine: 14, skin: 'paper' });
  piece(turned([[0.03, 0], [0.034, 0.004], [0.034, 0.02], [0.026, 0.026], [0.01, 0.03], [0.009, 0.04], [0.013, 0.048], [0, 0.056]], 18), [X - 0.55, y + 0.012, TABLE.z + 0.36], { skin: 'brass' });
}

/* To sit down and wait --------------------------------------------------------------------------- */

// As far from the vault as its door needs. `vault.test.ts` knows if it ever stands in the way.
chesterfield(plan, { x: west + 0.56, z: -19.4, turn: Math.PI / 2 }, HIDE);
palm(plan, [west + 0.52, 0, -17.8], 2.05, 4, 'brass', LEAF);
palm(plan, [east - 0.56, 0, -18.15], 2.2, 9, 'brass', LEAF);

/** Pictures in the west, each in a frame. */
export const PICTURES = [-19.4, -16.6, -13.7].map((z) => ({ z, y: 2.42, wide: 1.3, high: 0.92 }));
for (const [i, { z, y, wide, high }] of PICTURES.entries()) {
  box([west, y - high / 2, z - wide / 2], [west + 0.016, y + high / 2, z + wide / 2], { sides: 'X', fine: 8, skin: 'paper', tag: `picture ${i}` });
  for (const [t, less, out, skin] of [[0.016, 0, 0.034, GILT], [0.07, 0.016, 0.052, WOOD]] as const) {
    const [w, h] = [wide / 2 + less, high / 2 + less];
    for (const [p, q] of [[[y - h - t, z - w - t], [y - h, z + w + t]], [[y + h, z - w - t], [y + h + t, z + w + t]], [[y - h, z - w - t], [y + h, z - w]], [[y - h, z + w], [y + h, z + w + t]]] as const) box([west, p[0], p[1]], [west + out, q[0], q[1]], { sides: 'XyYzZ', fine: 7, skin });
  }
}

/* Lamps ---------------------------------------------------------------------------------------- */

/** Globes of white glass: on a chandelier over the table, on four rods, on the columns, and between the pictures. */
export const CHANDELIER = { x: X, y: 3.98, z: BEAMS[1]!, reach: 0.54, arms: 6 } as const;
export const GLOBES: { at: Vec; r: number; power: number }[] = [];
{
  const { x, y, z, reach, arms } = CHANDELIER;
  const under = top - 0.31;
  piece(rod([0, 0.3, 0], [0, under - y, 0], 0.012, 8, 0.012, 4), [x, y, z], { skin: 'brass' });
  piece(turned([[0, -0.26], [0.02, -0.25], [0.034, -0.225], [0.016, -0.195], [0.045, -0.15], [0.085, -0.1], [0.092, -0.05], [0.05, 0.0], [0.024, 0.05], [0.036, 0.12], [0.022, 0.2], [0.03, 0.27], [0.012, 0.31]], 24), [x, y, z], { skin: 'brass' });
  for (let i = 0; i < arms; i++) {
    const a = ((i + 0.5) / arms) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    piece(bent([[c * 0.07, -0.07, s * 0.07], [c * 0.22, -0.19, s * 0.22], [c * 0.42, -0.2, s * 0.42], [c * reach, -0.12, s * reach]], 0.0105, 16, 7), [x, y, z], { skin: 'brass' });
    piece(turned([[0.004, -0.135], [0.03, -0.125], [0.052, -0.105], [0.056, -0.085], [0.05, -0.083]], 16), [x + c * reach, y, z + s * reach], { skin: 'brass' });
    GLOBES.push({ at: [x + c * reach, y - 0.008, z + s * reach], r: 0.094, power: 0.42 });
  }
}
for (const dx of [-COFFER, COFFER])
  for (const z of [BEAMS[1]!, BEAMS[2]!]) {
    const [y, r] = [3.68, 0.15];
    piece(rod([0, r + 0.05, 0], [0, top - 0.33 - y, 0], 0.009, 8, 0.009, 4), [X + dx, y, z], { skin: 'brass' });
    piece(turned([[0.066, r - 0.018], [0.07, r - 0.008], [0.06, r + 0.02], [0.026, r + 0.04], [0.02, r + 0.075], [0.009, r + 0.085]], 20), [X + dx, y, z], { skin: 'brass' });
    piece(turned([[0.012, -r - 0.03], [0.018, -r - 0.018], [0.014, -r - 0.004]], 12), [X + dx, y, z], { skin: 'brass' });
    piece(turned([[0.02, -0.04], [0.075, -0.025], [0.08, 0]], 18), [X + dx, top - 0.31, z], { skin: 'brass' });
    GLOBES.push({ at: [X + dx, y, z], r, power: 1 });
  }
for (const [x, y, z] of [[X - COLUMN, 2.5, north + 0.32], [X + COLUMN, 2.5, north + 0.32], [west + 0.22, 2.5, -18.16], [west + 0.22, 2.5, -15.15]] as Vec[]) {
  // The wall behind it, and the way out from there.
  const side = Math.abs(x - X) > 4;
  const out = side ? 0.22 : 0.19;
  const at = (u: number, v: number): Vec => (side ? [u - out, v, 0] : [0, v, u - out]);
  piece(turned([[0.042, 0], [0.045, 0.008], [0.03, 0.016], [0.012, 0.022]], 18).rotateX(Math.PI / 2).rotateY(side ? Math.PI / 2 : 0), [x + at(0, 0)[0], y - 0.12, z + at(0, 0)[2]], { skin: 'brass' });
  piece(bent([at(0, -0.12), at(0.07, -0.19), at(0.16, -0.19), at(out, -0.1)], 0.0075, 16, 8), [x, y, z], { skin: 'brass' });
  piece(turned([[0.004, -0.115], [0.026, -0.105], [0.042, -0.088], [0.046, -0.07], [0.041, -0.068]], 16), [x, y, z], { skin: 'brass' });
  GLOBES.push({ at: [x, y, z], r: 0.078, power: 0.2 });
}

/* Light ---------------------------------------------------------------------------------------- */

const morning = WINDOWS.map((z): Source => ({ kind: 'pane', points: [4, 7], at: [east + WINDOW.deep - 0.02, (WINDOW.sill + WINDOW.top) / 2 - 0.04, z], across: [0, 0, WINDOW.half * 2], up: [0, WINDOW.top - WINDOW.sill - 0.12, 0] }));
const infront = (id: SpotId, up: number, out: number): Vec => {
  const { at, turn } = SPOTS[id];
  return [at[0] + Math.sin(turn) * out, at[1] + up, at[2] + Math.cos(turn) * out];
};
plan.finish({
  walls: ROOM,
  holes: { east: ([, y, z]) => inWindow(z, y), north: ([x, y]) => inVault(x, y), 'around the vault': ([x, y]) => inVault(x, y) },
  lights: [
    morning,
    GLOBES.map(({ at, power }): Source => ({ kind: 'globe', at, power })),
    // These are on all day long.
    [...DESK_LAMPS.map(({ at: [x, y, z] }): Source => ({ kind: 'shade', at: [x, y + 0.04, z], power: 0.3 })), ...BARS.map(({ from: at, long, face, power }): Source => ({ kind: 'strip', from: [at[0], at[1] - 0.02, at[2]], along: 0, length: long, face, power })),
      // And three in the vault, above the way in and to both sides of it, where nobody sees them.
      { kind: 'strip', from: [VAULT.x - 0.75, 2.46, north - 0.125], along: 0, length: 1.5, face: [0, -0.8, -0.6], power: 1.1 } satisfies Source,
      ...[-1, 1].map((s): Source => ({ kind: 'globe', at: [VAULT.x + s * 1.02, VAULT.y + 0.15, north - 0.13], power: 0.42 }))],
  ],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [1, 'bounced'], [2, 'direct'], [2, 'bounced']],
  probes: () => ({
    gold: infront('gold', 0.34, 0.3), bitcoin: infront('bitcoin', 0.3, 0.3), cycles: infront('cycles', 0.24, 0.3), savings: infront('savings', 0.16, 0.16),
    clock: [X, CLOCK.y, north + 0.32], globe: [X, 3.2, -16.2], bar: [X, FACE.high + 0.2, north + 0.7], glass: [X - 0.6, TABLE.top + 0.36, TABLE.z], vault: [VAULT.x, VAULT.y + 0.1, PILLAR.z + 0.12],
  }),
});
