import * as THREE from 'three';
import { DOOR } from './house.ts';
import type { Plan, Vec, Walls } from './plan.ts';
import { ball, ring, rod, sawn } from './shapes.ts';
import type { Skin, SkinName } from './skins.ts';

/** What joiners and upholsterers have put into more than one room. See `plan.ts` for what a plan is. */

type Some = Partial<Parameters<Plan['box']>[2]>;
type Any = Skin | SkinName;

/** Part of a circle over something `half` as wide to each side, so much higher in the middle than at its ends. */
export const arched = (half: number, spring: number, rise: number) => {
  const r = (half ** 2 + rise ** 2) / (2 * rise);
  const y = spring + rise - r;
  return { half, spring, r, y, bend: Math.asin(half / r), at: (dx: number) => y + Math.sqrt(Math.max(0, r ** 2 - dx ** 2)) };
};
const arc = (r: number, bend: number, steps: number): [number, number][] => Array.from({ length: steps + 1 }, (_, i) => {
  const a = bend * (1 - (2 * i) / steps);
  return [Math.sin(a) * r, Math.cos(a) * r];
});
/** A band that follows a circle, as wide as `wide`. */
export const band = (r: number, wide: number, bend: number, deep: number, steps: number, bevel = 0) => sawn([...arc(r, bend, steps), ...arc(r - wide, bend, steps).reverse()], deep, bevel);

/** How high the panelling goes: up to the back of a chair. */
export const RAIL = 0.98;

/** Puts a box where it belongs, measured along a wall and out from it. `facing` is F for its front, A and B for its two ends, y and Y. */
type Lies = (from: Vec, to: Vec, facing: string, some: Some) => void;

/** Everything a joiner can do in one room. The wood is what most of it is made of, `dark` is for edges, and `panel` for what lies in between. */
export function joinery(plan: Plan, { west, east, north, south, top }: Walls, { wood, dark, panel }: { wood: Any; dark: Any; panel: Any } = { wood: 'walnut', dark: 'dark', panel: 'panel' }) {
  const box = plan.box.bind(plan);
  const piece = plan.piece.bind(plan);
  /** Small brass knobs, and where they find their light. */
  const knobs: { at: Vec; spot: number }[] = [];
  const knob = (at: Vec) => knobs.push({ at, spot: plan.spot([at[0], at[1], at[2] + 0.02], [0, 0, 1]) });

  /** Which sides of a box those are, for each of the walls. */
  const along = (wall: 'west' | 'east' | 'south' | 'north'): Lies => (p, q, facing, some) => {
    const names = { west: ['X', 'z', 'Z'], east: ['x', 'z', 'Z'], south: ['z', 'x', 'X'], north: ['Z', 'x', 'X'] }[wall];
    const sides = facing.replace('F', names[0]!).replace('A', names[1]!).replace('B', names[2]!);
    const put = ([s, y, out]: Vec): Vec => (wall === 'west' ? [west + out, y, s] : wall === 'east' ? [east - out, y, s] : [s, y, wall === 'south' ? south - out : north + out]);
    box(put(p), put(q), { sides, ...some });
  };

  /** Panelling from one point along a wall to another. */
  const panelled = (a: number, b: number, lies: Lies, rail: number = RAIL) => {
    lies([a, 0, 0], [b, rail, 0.022], 'F', { fine: 4, along: 1, skin: wood });
    lies([a, 0, 0], [b, 0.17, 0.045], 'FY', { fine: 4, skin: dark });
    lies([a, rail, 0], [b, rail + 0.045, 0.07], 'FyY', { fine: 5, skin: dark });
    lies([a, rail - 0.055, 0], [b, rail, 0.04], 'Fy', { fine: 4, skin: dark });
    const many = Math.max(1, Math.round((b - a) / 0.62));
    const wide = (b - a) / many;
    for (let i = 0; i < many; i++) {
      const [c, d] = [a + i * wide + 0.07, a + (i + 1) * wide - 0.07];
      lies([c, 0.25, 0], [d, rail - 0.13, 0.034], 'FABY', { fine: 5, skin: dark, along: 1 });
      lies([c + 0.05, 0.3, 0], [d - 0.05, rail - 0.18, 0.046], 'FABY', { fine: 5, skin: panel, along: 1 });
    }
  };

  /**
   * Heavy cloth on a rod, tied back in the middle. It hangs from `at`, falls `high`, and spreads along z, to where
   * `way` says. `into` is which way the room is from there: 1 for a window in the west, -1 for one in the east.
   */
  const curtain = (at: Vec, wide: number, high: number, way: 1 | -1, cloth: Any, into: 1 | -1 = 1) => {
    const [folds, down] = [7, 14];
    const g = new THREE.PlaneGeometry(1, 1, folds * 6, down);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const [u, v] = [p.getX(i) + 0.5, 0.5 - p.getY(i)];
      // Tied back to the wall at two thirds of the way down, and wider again below that.
      const tie = Math.exp(-(((v - 0.62) / 0.16) ** 2));
      const spread = 1 - 0.54 * tie - 0.1 * Math.max(0, v - 0.75);
      const deep = 0.036 * (0.55 + 0.6 * v) * (1 - 0.45 * tie);
      p.setXYZ(i, into * (0.055 + Math.sin(u * folds * Math.PI * 2 + v * 0.7) * deep + 0.03 * tie), -v * high, way * u * wide * spread);
    }
    if (way * into > 0) g.index!.array.forEach((_, i, all) => i % 3 === 0 && ([all[i], all[i + 1]] = [all[i + 1]!, all[i]!]));
    g.computeVertexNormals();
    piece(g, at, { skin: cloth });
    // The cord that ties it.
    piece(ring(0.1, 0.009, 24, 6).rotateX(Math.PI / 2).scale(0.72, 1, 1.42).rotateX(way * 0.16).translate(into * 0.09, -high * 0.62, way * 0.13), at, { skin: 'brass' });
  };

  return {
    knobs,
    knob,
    along,
    panelled,
    curtain,

    /** A tall window in the west, with its middle at `c`: two wings with small panes above them, panelling below its sill, and curtains on a brass rod. */
    casement: (c: number, { half, sill, top: high, deep }: { half: number; sill: number; top: number; deep: number }, cloth: Any) => {
      const out = west - deep;
      for (const k of [-1, 1]) {
        box([west - 0.001, sill, c + k * half], [out, high, c + k * (half + 0.03)], { sides: k < 0 ? 'Z' : 'z', fine: 5, skin: wood });
        box([west, sill, c + k * half], [west + 0.05, high + 0.02, c + k * (half + 0.13)], { sides: 'XzZ', fine: 5, skin: dark });
      }
      box([out, high, c - half], [west - 0.001, high + 0.03, c + half], { sides: 'y', fine: 5, skin: wood });
      box([west, high, c - half - 0.13], [west + 0.055, high + 0.16, c + half + 0.13], { sides: 'XyYzZ', fine: 5, skin: dark });
      box([west, high + 0.16, c - half - 0.19], [west + 0.11, high + 0.21, c + half + 0.19], { sides: 'XyYzZ', fine: 5, skin: panel });
      // Panelling below, and a sill.
      panelled(c - half - 0.13, c + half + 0.13, along('west'), sill - 0.14);
      box([out, sill - 0.045, c - half - 0.18], [west + 0.16, sill, c + half + 0.18], { sides: 'XyYzZ', fine: 7, skin: panel });
      box([west, sill - 0.1, c - half - 0.15], [west + 0.11, sill - 0.045, c + half + 0.15], { sides: 'XyzZ', fine: 6, skin: dark });
      // Two wings, a transom, and small panes above it.
      const x = out + 0.07;
      const bar = (z0: number, y0: number, z1: number, y1: number, thick: number) => box([x - thick / 2, y0, z0], [x + thick / 2, y1, z1], { sides: 'XyYzZ', fine: 4, skin: wood, tag: 'glazing' });
      const cross = high - 0.56;
      for (const k of [-1, 1]) bar(c + k * half - (k > 0 ? 0.05 : 0), sill, c + k * half + (k > 0 ? 0 : 0.05), high, 0.05);
      bar(c - half, sill, c + half, sill + 0.08, 0.05);
      bar(c - half, high - 0.05, c + half, high, 0.05);
      bar(c - half, cross - 0.035, c + half, cross + 0.035, 0.06);
      bar(c - 0.035, sill, c + 0.035, high, 0.055);
      for (const k of [-1, 1]) for (const t of [1, 2, 3]) bar(c + (k * half * t) / 4 - 0.009, cross, c + (k * half * t) / 4 + 0.009, high, 0.022);
      bar(c - half, cross + 0.26, c + half, cross + 0.278, 0.022);
      for (const k of [-0.5, 0.5]) bar(c + k * half - 0.011, sill, c + k * half + 0.011, cross, 0.026);
      for (const t of [1, 2]) bar(c - half, sill + (t * (cross - sill)) / 3 - 0.011, c + half, sill + (t * (cross - sill)) / 3 + 0.011, 0.026);
      // Curtains, on a brass rod with a knob at each end.
      const rail = high + 0.34;
      piece(rod([0, 0, -half - 0.6], [0, 0, half + 0.6], 0.015, 8, 0.015, 6), [west + 0.17, rail, c], { skin: 'brass', along: 2 });
      for (const k of [-1, 1] as const) {
        piece(ball(0.034, 12, 9), [west + 0.17, rail, c + k * (half + 0.62)], { skin: 'brass' });
        piece(rod([0, 0, 0], [0.17, 0, 0], 0.01, 6), [west, rail, c + k * (half + 0.32)], { skin: 'brass', along: 0 });
        curtain([west + 0.115, rail - 0.02, c + k * (half + 0.55)], 0.56, rail - 0.05, -k as 1 | -1, cloth);
        box([west + 0.145, 0.05, c + k * (half + 0.13)], [west + 0.19, rail - 0.05, c + k * (half + 0.49)], { sides: '', ghost: true, skin: cloth });
      }
    },

    /** The wall in the south: panelling, and in the middle of it the way back, shut. */
    wayBack: (x: number, rail: number = RAIL) => {
      const [a, b] = [x - DOOR.wide / 2 - DOOR.frame, x + DOOR.wide / 2 + DOOR.frame];
      panelled(west, a, along('south'), rail);
      panelled(b, east, along('south'), rail);
      box([a, 0, south - 0.06], [b, DOOR.high + DOOR.frame, south], { sides: 'xXYz', fine: 4, skin: dark });
      box([a + DOOR.frame, 0, south - 0.064], [b - DOOR.frame, DOOR.high, south - 0.06], { sides: 'z', fine: 4, skin: wood });
    },

    /** Two doors next to each other in front of a cabinet. */
    doors: (a: number, b: number, low: number, high: number, z: number, some: Some = {}) => {
      const m = (a + b) / 2;
      for (const [c, d, k] of [[a + 0.012, m - 0.004, 1], [m + 0.004, b - 0.012, -1]] as const) {
        box([c, low, z], [d, high, z + 0.018], { sides: 'xXyYZ', fine: 6, along: 1, skin: wood, ...some });
        box([c + 0.055, low + 0.06, z + 0.018], [d - 0.055, high - 0.06, z + 0.027], { sides: 'xXyYZ', fine: 6, skin: panel, along: 1 });
        knob([k > 0 ? d - 0.028 : c + 0.028, (low + high) / 2, z + 0.018]);
      }
    },

    /** Where the walls meet the ceiling. */
    cornice: () => {
      for (const [out, high] of [[0.09, 0.2], [0.17, 0.09]] as const) {
        const y = top - high;
        box([west, y, north], [east, top, north + out], { sides: 'yZ', fine: 4, skin: dark });
        box([west, y, north], [west + out, top, south], { sides: 'yX', fine: 4, skin: dark });
        box([east - out, y, north], [east, top, south], { sides: 'xy', fine: 4, skin: dark });
        box([west, y, south - out], [east, top, south], { sides: 'yz', fine: 3, skin: dark });
      }
    },

  };
}
