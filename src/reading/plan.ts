/** The plan of the reading room, right under the roof. See `src/casa/plan.ts` for how plans work. Run `pnpm bake reading` after changing it. */
import * as THREE from 'three';
import { from } from '../casa/furniture.ts';
import { DOORS, WALL } from '../casa/house.ts';
import { arched, joinery } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, inward, ring, rod, sawn, stepped, tufted, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';
import { dice } from '../lib/dice.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];

export const BOARDS: Skin = { colour: '#86603f', grain: 'straight', depth: 0.55, gloss: 0.16 };
/** What carries the roof. */
export const BEAM: Skin = { colour: '#4f3524', grain: 'straight', depth: 0.62, gloss: 0.14 };
export const WOOD: Skin = { colour: '#64432e', grain: 'straight', depth: 0.5, gloss: 0.36 };
export const DARK: Skin = { colour: '#46301f', grain: 'straight', depth: 0.45, gloss: 0.3 };
export const PANEL: Skin = { colour: '#6f4b34', grain: 'figured', depth: 0.6, gloss: 0.42 };
export const FLOOR: Skin = { colour: '#75553c', grain: 'straight', depth: 0.52, gloss: 0.34 };
export const PLASTER: Skin = { colour: '#cdb68c', grain: 'mottled', depth: 0.1, gloss: 0 };
export const BRICK: Skin = { colour: '#80584a', grain: 'mottled', depth: 0.5, gloss: 0 };
/** Brick as well, after a hundred winters. */
export const SOOT: Skin = { colour: '#3a2a23', grain: 'mottled', depth: 0.5, gloss: 0 };
const STONE: Skin = { colour: '#776a5b', grain: 'mottled', depth: 0.5, gloss: 0.22 };
export const IRON: Skin = { colour: '#2b2623', grain: 'mottled', depth: 0.3, gloss: 0.3 };
const BARK: Skin = { colour: '#5b4433', grain: 'straight', depth: 0.8, gloss: 0 };
const SAWN: Skin = { colour: '#b48f61', grain: 'mottled', depth: 0.3, gloss: 0 };
/** The chair by the fire. */
const MOSS: Skin = { colour: '#40514c', grain: 'leather', depth: 0.34, gloss: 0.12 };
const WOOL: Skin = { colour: '#56646a', grain: 'leather', depth: 0.44, gloss: 0 };
const RUST: Skin = { colour: '#7d4631', grain: 'leather', depth: 0.44, gloss: 0 };
const LINEN: Skin = { colour: '#b39a72', grain: 'leather', depth: 0.4, gloss: 0 };
const WAX: Skin = { colour: '#e2d2ab', grain: 'mottled', depth: 0.06, gloss: 0.2 };
const CHINA: Skin = { colour: '#d8cbb0', grain: 'mottled', depth: 0.03, gloss: 0.7 };

/** The middle of the room is right behind its door. */
export const X = DOORS.reading.x;
/** The roof begins at the top of two low walls, `knee` high, and meets in the middle. */
export const ROOF = { half: 3.25, knee: 1.42, ridge: 4.25 } as const;
export const ROOM = { west: X - ROOF.half, east: X + ROOF.half, north: -17.2, south: WALL.back, top: ROOF.ridge } as const;
const { west, east, north, south, top } = ROOM;
const STEEP = (ROOF.ridge - ROOF.knee) / ROOF.half;
const LEAN = Math.atan(STEEP);
/** How high the roof is, so far away from the middle, and so much further in. */
export const roofAt = (dx: number, less = 0): number => ROOF.ridge - Math.abs(dx) * STEEP - less / Math.cos(LEAN);
/** How far away from the middle it is that high. */
const outAt = (y: number, less = 0): number => (ROOF.ridge - y - less / Math.cos(LEAN)) / STEEP;

const { along, doors, knobs, panelled, wayBack } = joinery(plan, ROOM, { wood: WOOD, dark: DARK, panel: PANEL });
export { knobs };
const RAIL = 0.8;

/** A window in the gable, to the left of the fire. It is always raining out there, so the sun never comes in. */
export const WINDOW = { x: X - 1.83, half: 0.58, sill: 0.86, top: 1.97, deep: 0.3 } as const;
const inWindow = (x: number, y: number) => Math.abs(x - WINDOW.x) < WINDOW.half && y > WINDOW.sill && y < WINDOW.top;
/** Every room has to say where the sun comes in. In here, that is nowhere: `reading.ts` leaves it out. */
export const OPENINGS: Opening[] = [{ kind: 'window', at: [west - 3, 1, north], wide: 0.1, high: 0.1 }];

/* The shell ----------------------------------------------------------------------------------- */

box([west - 0.2, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: FLOOR, tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: PLASTER, tag: 'north' });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 3, skin: PLASTER, tag: 'south' });
box([west - 0.02, 0, north], [west, ROOF.knee, south], { sides: 'X', fine: 5, skin: PLASTER });
box([east, 0, north], [east + 0.02, ROOF.knee, south], { sides: 'x', fine: 5, skin: PLASTER });

/** The two halves of the roof. Light only knows boxes, so for the light there are stairs right behind them. */
{
  const long = Math.hypot(ROOF.half, ROOF.ridge - ROOF.knee);
  const mid = (north + south) / 2;
  for (const s of [-1, 1]) {
    const sheet = new THREE.PlaneGeometry(south - north, long, 34, 18).rotateY(s * -Math.PI / 2).rotateZ(s * (Math.PI / 2 - LEAN));
    piece(sheet, [X + (s * ROOF.half) / 2, (ROOF.ridge + ROOF.knee) / 2, mid], { skin: BOARDS, along: 2, tag: 'roof' });
    const steps = 14;
    for (let k = 0; k < steps; k++) {
      const [a, b] = [(k * ROOF.half) / steps, ((k + 1) * ROOF.half) / steps];
      const up = k ? roofAt(((k - 1) * ROOF.half) / steps) : ROOF.ridge + 0.3;
      box([X + s * b, roofAt(a) + 0.02, north], [X + s * a, up + 0.02, south], { sides: s < 0 ? 'yX' : 'yx', fine: 2.4, ghost: true, skin: BOARDS });
    }
  }
}

/** A straight piece of timber in the plane of the gable, from one point to another. It is `deep` below that line, and has enough corners for the light. */
function timber(a: [number, number], b: [number, number], deep: number, wide: number, z: number, skin: Skin): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  // Down, seen from the line.
  const [nx, ny] = ux > 0 ? [uy, -ux] : [-uy, ux];
  const steps = Math.max(1, Math.round(long / 0.3));
  const on = (t: number, out: number): [number, number] => [a[0] + ux * long * t + nx * out, a[1] + uy * long * t + ny * out];
  const line = Array.from({ length: steps + 1 }, (_, i) => i / steps);
  piece(sawn([...line.map((t) => on(t, 0)), ...line.reverse().map((t) => on(t, deep))], wide, 0.008), [X, 0, z], { skin, along: 0 });
}
export const RAFTERS = [-10.05, -11.25, -12.45, -13.65, -14.85, -16.05, -17.13] as const;
for (const z of RAFTERS) for (const s of [-1, 1]) timber([s * 0.03, roofAt(0.03)], [s * (ROOF.half + 0.02), roofAt(ROOF.half + 0.02)], 0.15, z === RAFTERS[6] ? 0.13 : 0.105, z, BEAM);
/** Every other pair of rafters has a beam across. */
export const TIES = [RAFTERS[2], RAFTERS[4]] as const;
export const TIE = { y: 2.72, high: 0.17, wide: 0.13 } as const;
for (const z of TIES) {
  const half = outAt(TIE.y, 0.02);
  box([X - half, TIE.y - TIE.high, z - TIE.wide / 2], [X + half, TIE.y, z + TIE.wide / 2], { sides: 'yYzZ', fine: 7, skin: BEAM });
  // Two short struts keep it from sagging.
  for (const s of [-1, 1]) timber([s * (half - 0.42), TIE.y - TIE.high + 0.01], [s * outAt(2.12, 0.1), 2.12], 0.075, 0.08, z, BEAM);
}
box([X - 0.07, top - 0.33, north], [X + 0.07, top - 0.1, south], { sides: 'xXy', fine: 5, skin: BEAM });
for (const s of [-1, 1]) {
  // Halfway up, a long beam that all the rafters lie on.
  const [dx, y] = [1.72, roofAt(1.72, 0.15)];
  box([X + s * (dx - 0.075), y - 0.15, north], [X + s * (dx + 0.075), y - 0.005, south], { sides: 'xXyY', fine: 5, skin: BEAM });
  // And where the roof meets the low wall, a board.
  box([X + s * ROOF.half, ROOF.knee - 0.1, north], [X + s * (ROOF.half - 0.09), ROOF.knee + 0.02, south], { sides: s < 0 ? 'XyY' : 'xyY', fine: 5, skin: BEAM });
}
panelled(north, south, along('west'), RAIL);
panelled(north, south, along('east'), RAIL);
wayBack(X, RAIL);

/* The chimney ---------------------------------------------------------------------------------- */

/** How far the bricks come into the room, and the hole for the fire in them. */
export const CHIMNEY = { half: 0.9, out: 0.44, shoulder: 1.58, upper: 0.55, back: 0.34 } as const;
export const HEARTH = { ...arched(0.46, 0.66, 0.14), low: 0.075, top: 0.8, face: north + CHIMNEY.out } as const;
const inHearth = (x: number, y: number) => Math.abs(x - X) < HEARTH.half && y > HEARTH.low && y < HEARTH.at(x - X);
{
  const { half, out, shoulder, upper, back } = CHIMNEY;
  const { low, face } = HEARTH;
  const brick = (a: Vec, b: Vec, sides: string, more: Partial<Some> = {}) => box(a, b, { sides, fine: 7, skin: BRICK, tag: 'brick', along: 0, ...more });
  // The front of it has a hole, so the browser cuts it out of one sheet.
  brick([X - half, 0, face - 0.003], [X + half, shoulder, face], 'Z', { tag: 'breast', fine: 9 });
  box([X - half, 1.02, face - 0.1], [X + half, shoulder, face - 0.01], { sides: 'y', fine: 4, ghost: true, skin: SOOT });
  for (const s of [-1, 1]) brick([X + s * half, 0, north], [X + s * (half - 0.1), shoulder, face], s < 0 ? 'x' : 'X', { along: 2 });
  // It gets narrower in steps, one brick at a time.
  const steps = 5;
  const step = 0.074;
  for (let i = 0; i < steps; i++) {
    const h = half - ((i + 1) * (half - upper)) / steps;
    brick([X - h, shoulder + i * step, north], [X + h, shoulder + (i + 1) * step, face - ((i + 1) * (out - back)) / steps], 'xXYZ');
  }
  brick([X - upper, shoulder + steps * step, north], [X + upper, top, north + back], 'xXZ');
  // Inside, where the fire is.
  const dark = (a: Vec, b: Vec, sides: string, more: Partial<Some> = {}) => brick(a, b, sides, { skin: SOOT, tag: 'soot', fine: 12, ...more });
  dark([X - HEARTH.half - 0.1, low, north], [X + HEARTH.half + 0.1, 1.1, north + 0.03], 'Z');
  for (const s of [-1, 1]) dark([X + s * HEARTH.half, low, north + 0.03], [X + s * (HEARTH.half + 0.1), 1.1, face - 0.1], s < 0 ? 'X' : 'x', { along: 2 });
  box([X - HEARTH.half, 1.0, north + 0.03], [X + HEARTH.half, 1.1, face - 0.1], { sides: 'y', fine: 6, skin: SOOT });
  // The underside of the arch.
  piece(inward(new THREE.CylinderGeometry(HEARTH.r, HEARTH.r, 0.096, 18, 2, true, -HEARTH.bend, HEARTH.bend * 2).rotateX(-Math.PI / 2)), [X, HEARTH.y, face - 0.052], { skin: SOOT, along: 0 });
  for (const s of [-1, 1]) box([X + s * HEARTH.half, low, face - 0.1], [X + s * (HEARTH.half + 0.02), HEARTH.spring, face - 0.004], { sides: s < 0 ? 'X' : 'x', fine: 9, skin: BRICK, tag: 'brick', along: 2 });
  // A slab of stone for whatever falls out.
  box([X - 1.16, 0, north], [X + 1.16, low, face + 0.46], { sides: 'xXYZ', fine: 9, skin: STONE });
}

/** The beam above the fire, where people put what they do not know where to put. */
export const MANTEL = { low: 1.3, top: 1.45, half: 1.02, front: HEARTH.face + 0.19 } as const;
{
  const { low, top: high, half, front } = MANTEL;
  box([X - half, low, north], [X + half, high, front], { sides: 'xXyYZ', fine: 9, skin: BEAM });
  box([X - half - 0.03, high, north], [X + half + 0.03, high + 0.028, front + 0.03], { sides: 'xXyYZ', fine: 9, skin: DARK });
  // Two stones carry it.
  for (const s of [-1, 1]) {
    const x = X + s * 0.78;
    box([x - 0.08, low - 0.075, HEARTH.face], [x + 0.08, low, HEARTH.face + 0.15], { sides: 'xXyZ', fine: 9, skin: STONE });
    box([x - 0.08, low - 0.15, HEARTH.face], [x + 0.08, low - 0.075, HEARTH.face + 0.085], { sides: 'xXyZ', fine: 9, skin: STONE });
  }
}
export const CLOCK = { x: X, y: 2.2, z: north + CHIMNEY.back, r: 0.185 } as const;

/** What burns. The flames come from `alive.ts`, and this is where they stand. */
export const FIRE = { x: X, low: HEARTH.low + 0.09, z: north + 0.2, half: 0.33, high: 0.6 } as const;
{
  const { low } = HEARTH;
  // Two iron dogs, and on them three logs, with a fourth on top.
  for (const s of [-1, 1]) {
    box([X + s * 0.24 - 0.012, low + 0.045, north + 0.06], [X + s * 0.24 + 0.012, low + 0.07, HEARTH.face + 0.02], { sides: 'xXyYZ', fine: 10, skin: IRON });
    piece(turned([[0.03, 0], [0.026, 0.02], [0.013, 0.04], [0.012, 0.14], [0.02, 0.15], [0.027, 0.17], [0.022, 0.192], [0, 0.2]], 14), [X + s * 0.24, low, HEARTH.face + 0.03], { skin: IRON });
  }
  const log = (x: number, y: number, z: number, long: number, r: number, turn: number, lean = 0) => {
    const g = new THREE.CylinderGeometry(r * 0.94, r, long, 14, 9);
    const p = g.attributes.position!;
    const bumps = dice(Math.round(x * 100 + y * 1000));
    const [a, b] = [bumps() * 6, bumps() * 6];
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.09 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + a + p.getY(i) * 7) + 0.05 * Math.sin(p.getY(i) * 23 + b);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.rotateZ(Math.PI / 2 + lean).rotateY(turn);
    g.computeVertexNormals();
    piece(g, [X + x, y, z], { skin: BARK, along: 0, tag: 'log' });
  };
  log(-0.02, low + 0.125, north + 0.13, 0.62, 0.055, 0.05);
  log(0.03, low + 0.12, north + 0.27, 0.6, 0.05, -0.08);
  log(-0.06, low + 0.215, north + 0.2, 0.5, 0.043, 0.42, 0.14);
}

/* What stands around it */
{
  // A basket full of logs.
  const [x, z] = [X + 1.42, north + 0.56];
  const wide = 0.2;
  piece(turned([[0.15, 0.02], [0.2, 0.02], [0.225, 0.12], [wide + 0.035, 0.24], [wide + 0.045, 0.3], [wide + 0.05, 0.312], [wide + 0.03, 0.316], [wide + 0.015, 0.3], [0.19, 0.12], [0.16, 0.05], [0, 0.05]], 26), [x, 0, z], { skin: { colour: '#7b5a37', grain: 'leather', depth: 0.7, gloss: 0.05 } });
  for (const y of [0.09, 0.17, 0.25]) piece(ring(0.224 + y * 0.06, 0.007, 30, 6).rotateX(Math.PI / 2), [x, y, z], { skin: { colour: '#5d4128', grain: 'leather', depth: 0.6, gloss: 0.05 } });
  const random = dice(31);
  for (let i = 0; i < 8; i++) {
    const [a, r] = [i * 2.4, i ? 0.075 + random() * 0.05 : 0];
    const [dx, dz, thick] = [Math.cos(a) * r, Math.sin(a) * r, 0.038 + random() * 0.012];
    const [tilt, high] = [0.12 + random() * 0.12, 0.4 + random() * 0.09];
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt));
    piece(new THREE.CylinderGeometry(thick, thick * 1.05, high, 11, 3, true).translate(0, high / 2, 0).applyMatrix4(turn), [x + dx * 0.6, 0.06, z + dz * 0.6], { skin: BARK });
    piece(new THREE.CircleGeometry(thick, 11).rotateX(-Math.PI / 2).translate(0, high, 0).applyMatrix4(turn), [x + dx * 0.6, 0.06, z + dz * 0.6], { skin: SAWN });
  }
  box([x - 0.16, 0.02, z - 0.16], [x + 0.16, 0.4, z + 0.16], { sides: '', ghost: true, skin: BARK, white: 0.2 });
  // A poker and a small shovel, on a stand of their own.
  const [sx, sz] = [X - 1.03, north + 0.66];
  piece(turned([[0.085, 0], [0.088, 0.008], [0.07, 0.018], [0.02, 0.028], [0.008, 0.05], [0.0075, 0.62], [0.018, 0.63], [0.02, 0.65], [0.008, 0.665], [0.013, 0.69], [0, 0.71]], 20), [sx, 0.075, sz], { skin: IRON });
  for (const s of [-1, 1]) {
    piece(rod([0, 0.06, 0], [0, 0.52, 0], 0.0055, 7, 0.0055, 5), [sx + s * 0.055, 0.075, sz + 0.02], { skin: IRON });
    piece(turned([[0.004, 0.52], [0.0105, 0.54], [0.0105, 0.6], [0.013, 0.61], [0, 0.625]], 12), [sx + s * 0.055, 0.075, sz + 0.02], { skin: 'brass' });
  }
  box([sx + 0.03, 0.12, sz + 0.012], [sx + 0.08, 0.22, sz + 0.03], { sides: 'xXyYzZ', fine: 12, skin: IRON });
}

/* On the mantel */
{
  const y = MANTEL.top + 0.028;
  const z = HEARTH.face + 0.02;
  for (const s of [-1, 1]) {
    const x = X + s * 0.86;
    piece(stepped([[0.05, 0], [0.052, 0.006], [0.046, 0.014], [0.02, 0.022], [0.012, 0.04], [0.018, 0.055], [0.011, 0.075], [0.0105, 0.15], [0.018, 0.16], [0.03, 0.166], [0.03, 0.172], [0.014, 0.175]], 22), [x, y, z], { skin: 'brass' });
    piece(turned([[0.0108, 0.168], [0.0108, s < 0 ? 0.29 : 0.262], [0.008, s < 0 ? 0.295 : 0.267], [0, s < 0 ? 0.292 : 0.264]], 12), [x, y, z], { skin: WAX });
  }
  // A ship in a bottle would be too small to see. So this one never got a bottle.
  const [x, w] = [X + 0.42, 0.34];
  const hull: [number, number][] = [[-w * 0.5, 0.075], [-w * 0.42, 0.03], [-w * 0.3, 0.018], [w * 0.3, 0.018], [w * 0.43, 0.04], [w * 0.54, 0.088], [w * 0.4, 0.07], [0, 0.062], [-w * 0.36, 0.07]];
  piece(sawn(hull, 0.05, 0.014), [x, y + 0.018, z], { skin: WOOD, along: 0 });
  box([x - 0.12, y, z - 0.035], [x + 0.12, y + 0.02, z + 0.035], { sides: 'xXYZ', fine: 14, skin: DARK });
  for (const [dx, high] of [[-0.085, 0.24], [0.012, 0.285], [0.1, 0.225]] as const) {
    piece(rod([0, 0.07, 0], [0, high + 0.02, 0], 0.0028, 6, 0.0018, 3), [x + dx, y, z], { skin: DARK });
    for (const [low, up, wide] of [[0.1, 0.16, 0.076], [0.168, 0.215, 0.064], [0.222, 0.262, 0.05]] as const) {
      if (up > high) continue;
      const sail = new THREE.PlaneGeometry(wide, up - low, 4, 3);
      const p = sail.attributes.position!;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.013 * Math.cos((p.getX(i) / wide) * Math.PI) * Math.cos((p.getY(i) / (up - low)) * Math.PI * 0.8));
      sail.computeVertexNormals();
      piece(sail.rotateY(0.55), [x + dx, y + (low + up) / 2, z + 0.002], { skin: LINEN });
    }
  }
  piece(rod([w * 0.42, 0.095, 0], [w * 0.74, 0.135, 0], 0.0024, 6), [x, y, z], { skin: DARK });
}

/* The window ------------------------------------------------------------------------------------ */

{
  const { x, half, sill, top: high, deep } = WINDOW;
  const out = north - deep;
  box([x - half - 0.03, sill, out], [x - half, high, north], { sides: 'X', fine: 7, skin: WOOD });
  box([x + half, sill, out], [x + half + 0.03, high, north], { sides: 'x', fine: 7, skin: WOOD });
  box([x - half, high, out], [x + half, high + 0.03, north], { sides: 'y', fine: 7, skin: WOOD });
  box([x - half - 0.12, sill - 0.045, out], [x + half + 0.12, sill, north + 0.1], { sides: 'xXyYZ', fine: 10, skin: PANEL });
  for (const s of [-1, 1]) box([x + s * half, sill, north], [x + s * (half + 0.075), high, north + 0.035], { sides: 'xXZ', fine: 6, skin: DARK, along: 1 });
  box([x - half - 0.075, high, north], [x + half + 0.075, high + 0.075, north + 0.035], { sides: 'xXyYZ', fine: 6, skin: DARK });
  // Two wings with four panes each.
  const z = out + 0.05;
  const bar = (x0: number, y0: number, x1: number, y1: number, thick: number) => box([x + x0, y0, z - thick / 2], [x + x1, y1, z + thick / 2], { sides: 'xXyYZ', fine: 6, skin: WOOD, tag: 'glazing' });
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-half, -0.006] : [0.006, half];
    bar(a, sill, a + 0.045, high, 0.045);
    bar(b - 0.045, sill, b, high, 0.045);
    bar(a, sill, b, sill + 0.06, 0.045);
    bar(a, high - 0.045, b, high, 0.045);
    bar((a + b) / 2 - 0.009, sill, (a + b) / 2 + 0.009, high, 0.024);
    bar(a, sill + 0.64, b, sill + 0.658, 0.024);
  }
  bar(-0.022, sill, 0.022, high, 0.055);
  piece(turned([[0.009, 0], [0.009, 0.018], [0.014, 0.024], [0.014, 0.03], [0, 0.034]], 12).rotateX(Math.PI / 2), [x + 0.012, sill + 0.5, z + 0.026], { skin: 'brass' });
  piece(rod([0, 0, 0], [0, -0.085, 0], 0.0062, 8), [x + 0.012, sill + 0.5, z + 0.054], { skin: 'brass' });
}

/** A bench below it, for days like this one. */
export const SEAT = { west: X - 2.86, east: X - 1.06, top: 0.4, out: 0.52 } as const;
{
  const { west: a, east: b, top: high, out } = SEAT;
  const front = north + out;
  box([a, 0, north], [b, high - 0.035, front - 0.03], { sides: 'xXZ', fine: 6, skin: WOOD });
  box([a - 0.02, high - 0.035, north], [b + 0.02, high, front], { sides: 'xXyYZ', fine: 9, skin: PANEL });
  box([a, 0, front - 0.03], [b, 0.075, front - 0.015], { sides: 'xXYZ', fine: 5, skin: DARK });
  for (let i = 0; i < 2; i++) doors(a + 0.05 + (i * (b - a)) / 2, a - 0.05 + ((i + 1) * (b - a)) / 2, 0.1, high - 0.06, front - 0.03);
  piece(cushion(b - a - 0.04, 0.085, out - 0.05, 0.034, 4), [(a + b) / 2, high + 0.043, north + out / 2 - 0.005], { skin: WOOL, along: 0 });
  box([a + 0.03, high, north], [b - 0.03, high + 0.075, front - 0.04], { sides: '', ghost: true, skin: WOOL });
  // Something to lean on at each end, and a blanket that has slipped.
  for (const [dx, turn, lean, skin] of [[0.25, 0.5, -0.32, LINEN], [b - a - 0.24, -0.55, -0.3, RUST]] as const) piece(cushion(0.4, 0.38, 0.13, 0.062, 4).rotateX(lean), [a + dx, high + 0.255, north + 0.2], { skin, turn });
  const cloth = new THREE.PlaneGeometry(0.42, 0.92, 9, 20);
  const p = cloth.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [p.getX(i), 0.46 - p.getY(i)];
    // Along the cushion first, then around its edge, and down.
    const flat = 0.36;
    const wave = 0.008 * Math.sin(u * 21 + v * 5) + 0.006 * Math.sin(u * 9 - v * 11);
    const bend = Math.min(1, Math.max(0, (v - flat) / 0.09));
    p.setXYZ(i, u + v * 0.05, v < flat ? 0.012 + Math.abs(wave) : 0.012 - 0.05 * bend * bend - Math.max(0, v - flat - 0.07) * 0.98, v < flat ? v : flat + 0.08 * Math.sin((bend * Math.PI) / 2) + wave * bend);
  }
  cloth.computeVertexNormals();
  piece(cloth, [a + 0.86, high + 0.086, north + 0.1], { skin: { colour: '#8d7446', grain: 'leather', depth: 0.6, gloss: 0 } });
}

/* The books ------------------------------------------------------------------------------------- */

/** The bookcase to the right of the fire. The books that can be read stand on its upper shelves, with their front to the room. */
export const CASE = { west: X + 1.12, east: X + 2.6, deep: 0.3, top: 1.9, shelves: [0.5, 0.82, 1.16, 1.5], board: 0.022 } as const;
export interface Row {
  /** Where books begin and end, along the shelf. */
  from: Vec;
  long: number;
  /** Which way they look: 0 to the south, and turned to the left from there. */
  turn: number;
  clear: number;
  /** The box that stands for them when light is measured. */
  box: number;
  side: 'Z' | 'X' | 'x';
}
export const rows: Row[] = [];
/** Where a book stands that faces the room: the middle of its foot. */
export const SHOWN: { at: Vec; spot: number }[] = [];
{
  const { west: a, east: b, deep, top: high, shelves, board } = CASE;
  const front = north + deep;
  for (const x of [a, b - 0.03]) box([x, 0, north], [x + 0.03, high, front], { sides: 'xXZ', fine: 6, skin: WOOD, along: 1 });
  box([a + 0.03, shelves[0], north], [b - 0.03, high, north + 0.012], { sides: 'Z', fine: 8, skin: DARK, along: 1 });
  box([a - 0.03, high, north], [b + 0.03, high + 0.03, front + 0.03], { sides: 'xXyYZ', fine: 6, skin: PANEL });
  box([a - 0.015, high - 0.05, north + 0.02], [b + 0.015, high, front + 0.014], { sides: 'xXyZ', fine: 6, skin: DARK });
  box([a - 0.015, 0, north], [b + 0.015, 0.09, front + 0.012], { sides: 'xXYZ', fine: 5, skin: DARK });
  box([a + 0.03, 0.09, north], [b - 0.03, shelves[0], front - 0.02], { sides: 'Z', fine: 5, skin: WOOD });
  for (let i = 0; i < 2; i++) doors(a + 0.03 + (i * (b - a - 0.06)) / 2, a + 0.03 + ((i + 1) * (b - a - 0.06)) / 2, 0.11, shelves[0] - 0.045, front - 0.02);
  shelves.forEach((foot, i) => {
    box([a + 0.03, foot - board, north], [b - 0.03, foot, front - 0.004], { sides: 'yYZ', fine: 9, skin: i ? WOOD : PANEL });
    const clear = (shelves[i + 1] ?? high - 0.05) - foot - board;
    if (i < 2) {
      rows.push({ from: [a + 0.034, foot, front - 0.03], long: b - a - 0.068, turn: 0, clear, side: 'Z', box: box([a + 0.034, foot, north + 0.012], [b - 0.034, foot + clear - 0.04, front - 0.03], { sides: 'Z', fine: 5, ghost: true, white: 0.4, skin: 'dark', tag: 'books' }) });
      return;
    }
    // Eight of them fit on a shelf. They lean back a little.
    const many = 8;
    for (let k = 0; k < many; k++) {
      const x = a + 0.03 + ((k + 0.5) * (b - a - 0.06)) / many;
      SHOWN.push({ at: [x, foot, front - 0.09], spot: plan.spot([x, foot + 0.13, front - 0.05], [0, 0.17, 0.985]) });
    }
  });
  // The highest shelf gets filled first. That is where people look.
  SHOWN.sort((p, q) => q.at[1] - p.at[1]);
}
/** Low shelves along both sides, as high as the panelling. */
for (const s of [-1, 1] as const) {
  const [z0, z1] = [-16.4, -12.75];
  const [wall, deep, high] = [s < 0 ? west : east, 0.27, 0.98];
  const face = wall - s * deep;
  const sides = s < 0 ? 'X' : 'x';
  box([wall, high, z0 - 0.03], [wall - s * (deep + 0.03), high + 0.035, z1 + 0.03], { sides: `${sides}YzZ`, dim: 'y', fine: 6, skin: PANEL });
  box([wall, 0, z0], [face, 0.09, z1], { sides: `${sides}YzZ`, fine: 4, skin: DARK });
  const bays = 4;
  for (let i = 0; i <= bays; i++) {
    const z = z0 + (i * (z1 - z0)) / bays;
    // Between books it is dark. What little light there is comes in at the front.
    const ends = `${i ? '' : 'z'}${i < bays ? '' : 'Z'}`;
    box([wall, 0, z - (i ? 0.014 : 0)], [face - s * 0.006, high, z + (i < bays ? 0.014 : 0)], { sides: sides + ends, dim: ends === 'z' ? 'Z' : ends ? 'z' : 'zZ', fine: 5, skin: WOOD, along: 1 });
  }
  for (const [foot, clear] of [[0.09, 0.4], [0.512, 0.445]] as const) {
    if (foot > 0.1) box([wall, foot - 0.022, z0], [face, foot, z1], { sides, dim: 'yY', fine: 5, skin: WOOD });
    for (let i = 0; i < bays; i++) {
      const [a, b] = [i, i + 1].map((k) => z0 + (k * (z1 - z0)) / bays) as [number, number];
      const back = s < 0 ? b - 0.018 : a + 0.018;
      rows.push({ from: [face + s * 0.03, foot, back], long: b - a - 0.036, turn: s < 0 ? Math.PI / 2 : -Math.PI / 2, clear, side: sides, box: box([wall, foot, a + 0.018], [face + s * 0.03, foot + clear - 0.05, b - 0.018], { sides, fine: 4, ghost: true, white: 0.4, skin: 'dark', tag: 'books' }) });
    }
  }
}

/* The table with the book ------------------------------------------------------------------------ */

export const TABLE = { x: X - 1.2, z: -13.85, top: 0.755, wide: 1.5, deep: 0.8 } as const;
/** A brass lamp with a shade of parchment. Where its light is, and how large the shade. */
export const SHADES: { at: Vec; r: number; high: number }[] = [];
{
  const { x, z, top: high, wide, deep } = TABLE;
  const [w, d] = [wide / 2, deep / 2];
  box([x - w, high - 0.032, z - d], [x + w, high, z + d], { sides: 'xXyYzZ', fine: 18, skin: PANEL });
  box([x - w + 0.05, high - 0.12, z - d + 0.05], [x + w - 0.05, high - 0.032, z + d - 0.05], { sides: 'xXyzZ', fine: 7, skin: WOOD });
  box([x - 0.24, high - 0.112, z + d - 0.05], [x + 0.24, high - 0.045, z + d - 0.04], { sides: 'xXyYZ', fine: 9, skin: PANEL });
  for (const s of [-1, 1]) knobs.push({ at: [x + s * 0.12, high - 0.078, z + d - 0.04], spot: plan.spot([x + s * 0.12, high - 0.078, z + d - 0.02], [0, 0, 1]) });
  for (const s of [-1, 1]) for (const t of [-1, 1]) piece(turned([[0.024, 0], [0.03, 0.02], [0.034, 0.05], [0.022, 0.075], [0.026, 0.1], [0.034, 0.24], [0.036, 0.36], [0.026, 0.46], [0.022, 0.48], [0.034, 0.5], [0.036, 0.52], [0.036, high - 0.05]], 16), [x + s * (w - 0.09), 0, z + t * (d - 0.09)], { skin: WOOD });
  for (const s of [-1, 1]) box([x + s * (w - 0.09) - 0.014, 0.13, z - d + 0.09], [x + s * (w - 0.09) + 0.014, 0.17, z + d - 0.09], { sides: 'xXyY', fine: 5, skin: WOOD });
  box([x - w + 0.09, 0.135, z - 0.014], [x + w - 0.09, 0.165, z + 0.014], { sides: 'yYzZ', fine: 5, skin: WOOD });
}
/** The rest that the book lies on. It leans back by `lean`, and the pages are as far above the wood as the book is thick. */
export const REST = { x: TABLE.x + 0.06, z: TABLE.z + 0.06, y: TABLE.top + 0.02, lean: 0.56, wide: 0.6, high: 0.4 } as const;
/** A point on it: so far to the right, so far up along the wood, and so far out of it. */
export const onRest = (across: number, up: number, out: number): Vec => {
  const [c, s] = [Math.cos(REST.lean), Math.sin(REST.lean)];
  return [REST.x + across, REST.y + 0.03 + up * s + out * c, REST.z + REST.high * 0.5 * c - up * c + out * s];
};
{
  const { lean, wide, high } = REST;
  const put = (size: Vec, across: number, up: number, out: number, skin: Skin, fine: [number, number, number]) => {
    const g = new THREE.BoxGeometry(size[0], size[2], size[1], fine[0], fine[2], fine[1]).rotateX(lean);
    piece(g, onRest(across, up, out), { skin, along: 0 });
  };
  put([wide, high, 0.018], 0, high / 2, -0.009, WOOD, [12, 8, 1]);
  // The ledge that keeps it from sliding down.
  put([wide + 0.02, 0.016, 0.05], 0, -0.008, 0.007, DARK, [12, 1, 2]);
  for (const s of [-1, 1]) {
    const foot: [number, number][] = [[0, 0], [high * Math.cos(lean), 0], [high * Math.cos(lean), high * Math.sin(lean)], [0, 0.012]];
    piece(sawn(foot, 0.022, 0.003).rotateY(Math.PI / 2), [REST.x + s * (wide / 2 - 0.06), REST.y - 0.02, REST.z + (high * Math.cos(lean)) / 2], { skin: DARK });
  }
  // As far as the light is concerned.
  for (let k = 0; k < 6; k++) {
    const [a, b] = [(k * high) / 6, ((k + 1) * high) / 6];
    const [p, q] = [onRest(0, a, 0), onRest(0, b, 0)];
    box([REST.x - wide / 2 + 0.01, TABLE.top + 0.004, q[2]], [REST.x + wide / 2 - 0.01, Math.max(TABLE.top + 0.01, p[1] - 0.03), p[2]], { sides: '', ghost: true, skin: WOOD });
  }
}
{
  const [x, y, z] = [TABLE.x - 0.5, TABLE.top, TABLE.z - 0.2];
  piece(stepped([[0.085, 0], [0.088, 0.007], [0.08, 0.018], [0.045, 0.028], [0.022, 0.045], [0.014, 0.075], [0.022, 0.11], [0.034, 0.15], [0.03, 0.19], [0.014, 0.225], [0.0095, 0.26], [0.0095, 0.36], [0.016, 0.365], [0.016, 0.38], [0.006, 0.385]], 28), [x, y, z], { skin: 'brass' });
  SHADES.push({ at: [x, y + 0.41, z], r: 0.155, high: 0.19 });
  piece(rod([0, 0.36, 0], [0, 0.535, 0], 0.003, 6), [x, y, z], { skin: 'brass' });
  piece(ball(0.0095, 10, 8), [x, y + 0.538, z], { skin: 'brass' });
  // Tea. It has been there for a while.
  const [cx, cz] = [TABLE.x - 0.5, TABLE.z + 0.17];
  piece(turned([[0.045, 0], [0.05, 0.003], [0.074, 0.012], [0.076, 0.0145], [0.05, 0.0085], [0.03, 0.007], [0, 0.007]], 28), [cx, y, cz], { skin: CHINA });
  piece(turned([[0.02, 0.008], [0.022, 0.013], [0.034, 0.024], [0.041, 0.042], [0.0435, 0.062], [0.0445, 0.0635], [0.042, 0.062], [0.039, 0.044], [0.037, 0.0425]], 28), [cx, y, cz], { skin: CHINA });
  piece(new THREE.CircleGeometry(0.0395, 24).rotateX(-Math.PI / 2), [cx, y + 0.048, cz], { skin: { colour: '#5a2d14', grain: 'mottled', depth: 0.02, gloss: 0.9 } });
  piece(bent([[0.04, 0.054, 0], [0.056, 0.056, 0], [0.062, 0.042, 0], [0.052, 0.028, 0], [0.037, 0.027, 0]], 0.0032, 14, 7), [cx, y, cz], { skin: CHINA, turn: -0.5 });
  // And a pair of glasses.
  const [gx, gz] = [TABLE.x - 0.36, TABLE.z + 0.31];
  for (const s of [-1, 1]) piece(ring(0.02, 0.0014, 22, 5).rotateX(-0.12), [gx + s * 0.026, y + 0.021, gz], { skin: 'brass' });
  piece(bent([[-0.007, 0.024, 0], [0, 0.029, 0.002], [0.007, 0.024, 0]], 0.0013, 8, 5), [gx, y, gz], { skin: 'brass' });
  for (const s of [-1, 1]) piece(bent([[s * 0.046, 0.026, 0], [s * 0.047, 0.027, -0.05], [s * 0.044, 0.004, -0.115]], 0.0012, 10, 5), [gx, y, gz], { skin: 'brass' });
}
/* The press ------------------------------------------------------------------------------------- */

/** A small one of cast iron. Offices copied letters with it, and bookbinders still use them. */
export const PRESS = { x: TABLE.x + 0.56, z: TABLE.z - 0.08, turn: -0.2, wide: 0.29, deep: 0.205, high: 0.27 } as const;
/** A point on it, from the middle of its foot: to the right, up, and to the front. */
export const onPress = (across: number, up: number, out: number): Vec => from(PRESS)(across, TABLE.top + up, out);
/** How high its plate is, and how thick the book that lies on it. */
export const BED = { top: 0.036, book: 0.046 } as const;
{
  const { x, z, turn, wide, deep, high } = PRESS;
  const put = (shape: THREE.BufferGeometry, y: number, skin: Skin | 'brass' = IRON, dx = 0, dz = 0) => piece(shape, onPress(dx, y, dz), { skin, turn });
  put(sawn([[-wide / 2, 0], [wide / 2, 0], [wide / 2, 0.02], [wide / 2 - 0.008, 0.026], [-wide / 2 + 0.008, 0.026], [-wide / 2, 0.02]], deep, 0.003), 0.01);
  for (const s of [-1, 1]) for (const t of [-1, 1]) put(turned([[0.011, 0], [0.014, 0.003], [0.013, 0.01], [0.01, 0.012]], 12), 0, IRON, s * (wide / 2 - 0.02), t * (deep / 2 - 0.02));
  // The arch that holds against the screw. It gets thicker towards the top, where the force is.
  const arch = (inset: number, top: number) => Array.from({ length: 25 }, (_, i): [number, number] => {
    const t = (i / 24) * 2 - 1;
    const a = Math.min(1, Math.abs(t) * 1.6);
    return Math.abs(t) > 0.625 ? [Math.sign(t) * (wide / 2 - 0.022 - inset), 0.16 - (Math.abs(t) - 0.625) * 0.36] : [Math.sign(t) * (wide / 2 - 0.022 - inset) * Math.sin((a * Math.PI) / 2) ** 0.8, 0.16 + (top - 0.16) * Math.cos((a * Math.PI) / 2) ** 0.7];
  });
  put(sawn([...arch(0, high - 0.012), ...arch(0.02, high - 0.046).reverse()], 0.046, 0.004), 0);
  put(stepped([[0.03, high - 0.05], [0.03, high - 0.03], [0.026, high - 0.012], [0.026, high - 0.002], [0.022, high + 0.004], [0.012, high + 0.004]], 22), 0);
  // A name plate without a name.
  put(sawn([[-0.03, 0.006], [0.03, 0.006], [0.03, 0.019], [-0.03, 0.019]], 0.0022, 0.0006), 0.01, 'brass', 0, deep / 2 + 0.001);
  // As far as the light is concerned.
  part(x, z, turn, [0, TABLE.top + 0.022, 0], [wide, 0.028, deep], { sides: '', ghost: true, skin: IRON });
  part(x, z, turn, [0, TABLE.top + 0.075, 0], [wide - 0.07, 0.075, deep - 0.03], { sides: '', ghost: true, skin: IRON });
  for (const s of [-1, 1]) part(x, z, turn, [s * (wide / 2 - 0.032), TABLE.top + 0.11, 0], [0.02, 0.15, 0.046], { sides: '', ghost: true, skin: IRON });
}

/* The chair, and what plays next to it ------------------------------------------------------------- */

{
  const where = { x: X + 1.42, z: -15.35, turn: -1.98 };
  const at = from(where);
  const put = (shape: THREE.BufferGeometry, dx: number, y: number, dz: number, skin: Skin | 'brass' = MOSS) => piece(shape, at(dx, y, dz), { skin, turn: where.turn });
  put(cushion(0.68, 0.2, 0.68, 0.04, 4), 0, 0.26, 0.02);
  put(cushion(0.51, 0.15, 0.56, 0.055, 5), 0, 0.43, 0.08);
  put(tufted(0.5, 0.66, 0.045, 4).rotateX(-0.17), 0, 0.82, -0.215);
  put(cushion(0.62, 0.76, 0.13, 0.06, 5).rotateX(-0.17), 0, 0.8, -0.3);
  put(new THREE.CylinderGeometry(0.075, 0.075, 0.6, 18, 7).rotateZ(Math.PI / 2), 0, 1.16, -0.378);
  for (const s of [-1, 1]) {
    // Ears, against the draught.
    const ear: [number, number][] = [[-0.36, 0.5], [-0.05, 0.54], [0.0, 0.66], [-0.03, 0.8], [0.02, 0.96], [0.005, 1.08], [-0.09, 1.17], [-0.26, 1.2], [-0.42, 1.19], [-0.4, 0.9]];
    put(sawn(ear, 0.085, 0.03).rotateY(-Math.PI / 2), s * 0.31, 0, 0);
    put(cushion(0.12, 0.36, 0.64, 0.045, 4), s * 0.32, 0.42, 0.02);
    put(new THREE.CylinderGeometry(0.078, 0.078, 0.64, 18, 6).rotateX(Math.PI / 2), s * 0.335, 0.6, 0.04);
    put(turned([[0.08, 0], [0.076, 0.008], [0.04, 0.013], [0, 0.01]], 20).rotateX(Math.PI / 2), s * 0.335, 0.6, 0.36);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (-0.15 + (i / 8) * 1.3);
      put(ball(0.0058, 6, 4), s * 0.335 + Math.cos(a) * 0.067, 0.6 + Math.sin(a) * 0.067, 0.3665, 'brass');
    }
    for (const dz of [-0.28, 0.3]) piece(turned([[0.014, 0], [0.028, 0.025], [0.034, 0.08], [0.026, 0.13], [0.032, 0.17]], 12), at(s * 0.28, 0, dz), { skin: DARK });
    part(where.x, where.z, where.turn, [s * 0.33, 0.48, 0.03], [0.12, 0.36, 0.6], { sides: '', ghost: true, skin: MOSS });
  }
  part(where.x, where.z, where.turn, [0, 0.33, 0.04], [0.6, 0.32, 0.6], { sides: '', ghost: true, skin: MOSS });
  part(where.x, where.z, where.turn, [0, 0.8, -0.32], [0.6, 0.74, 0.1], { sides: '', ghost: true, skin: MOSS });
}
/** A lamp on a tall foot, so that whoever sits there can see something. */
{
  const [x, z] = [X + 2.62, -15.72];
  piece(stepped([[0.14, 0], [0.145, 0.01], [0.135, 0.024], [0.06, 0.036], [0.026, 0.06], [0.016, 0.1], [0.0125, 0.16], [0.0125, 0.7], [0.022, 0.71], [0.026, 0.74], [0.022, 0.77], [0.0125, 0.78], [0.0125, 1.34], [0.018, 1.35], [0.018, 1.37], [0.006, 1.375]], 26), [x, 0, z], { skin: 'brass' });
  SHADES.push({ at: [x, 1.42, z], r: 0.2, high: 0.22 });
  piece(rod([0, 1.36, 0], [0, 1.56, 0], 0.003, 6), [x, 0, z], { skin: 'brass' });
  piece(ball(0.011, 10, 8), [x, 1.563, z], { skin: 'brass' });
}

/** A small chest of drawers with the radio on it. */
export const RADIO = { x: X + 1.6, z: -13.95, turn: -0.4, foot: 0.7, wide: 0.36, high: 0.47, deep: 0.22 } as const;
/** A point on the front of the radio, from the middle of its foot: to the right, up, and out of it. */
export const onRadio = (across: number, up: number, out: number): Vec => from(RADIO)(across, RADIO.foot + up, RADIO.deep / 2 + out);
/** Half its width, how high the arch begins, and where the things on its front are. */
export const FRONT = { half: 0.18, spring: 0.25, dial: { y: 0.142, wide: 0.2, high: 0.052 }, eye: { y: 0.2, r: 0.0135 }, knobs: { y: 0.062, apart: 0.098, r: 0.019 }, cloth: { low: 0.232 } } as const;
{
  const { x, z, turn, foot, wide, high, deep } = RADIO;
  const put = ([dx, y, dz]: Vec, size: Vec, sides: string, more: Partial<Some> = {}) => part(x, z, turn, [dx, y, dz], size, { sides, fine: 9, skin: WOOD, ...more });
  const [w, d] = [0.52, 0.4];
  put([0, foot - 0.012, 0], [w + 0.03, 0.024, d + 0.03], 'xXyYzZ', { fine: 20, skin: PANEL, along: 0 });
  put([0, foot / 2 + 0.03, 0], [w, foot - 0.108, d], 'xXzZ', { along: 1 });
  put([0, 0.045, 0], [w + 0.02, 0.08, d + 0.02], 'xXYzZ', { skin: DARK });
  for (let i = 0; i < 3; i++) {
    const [low, up] = [0.1 + i * 0.193, 0.1 + i * 0.193 + 0.181];
    put([0, (low + up) / 2, d / 2 + 0.006], [w - 0.05, up - low, 0.012], 'xXyYZ', { fine: 11, skin: PANEL, along: 0 });
    for (const s of [-1, 1]) {
      const at = from(RADIO)(s * 0.13, (low + up) / 2, d / 2 + 0.012);
      piece(turned([[0.006, 0], [0.005, 0.008], [0.012, 0.014], [0.0135, 0.02], [0.009, 0.026], [0, 0.0275]], 12).rotateX(Math.PI / 2), at, { skin: 'brass', turn });
    }
  }
  // Shaped like the window of a church, as they were in 1931.
  const { half, spring } = FRONT;
  const arch = (r: number, low: number, lift = 0): [number, number][] => {
    const top = high - spring;
    const side = (k: 1 | -1) => Array.from({ length: 13 }, (_, i): [number, number] => {
      const t = i / 12;
      // Steeper at first, and then round, up to a blunt tip.
      return [k * (half - r) * Math.cos((t * Math.PI) / 2) ** 0.82, spring + lift + (top - r) * Math.sin((t * Math.PI) / 2) ** 1.08];
    });
    return [[-(half - r), low], [half - r, low], ...side(1), ...side(-1).reverse().slice(1)];
  };
  const at = from(RADIO);
  const shape = (g: THREE.BufferGeometry, dz: number, skin: Skin, along: 0 | 1 | 2 = 1) => piece(g, at(0, foot, dz), { skin, turn, along });
  shape(sawn(arch(0, 0.022), deep - 0.02, 0.004), -0.01, PANEL);
  shape(sawn(arch(0.012, 0.03), 0.02, 0.006), deep / 2 - 0.006, WOOD);
  put([0, foot + 0.012, 0], [wide + 0.024, 0.024, deep + 0.02], 'xXyYzZ', { fine: 24, skin: DARK, along: 0 });
  part(x, z, turn, [0, foot + 0.19, -0.006], [wide - 0.02, 0.36, deep - 0.03], { sides: '', ghost: true, skin: PANEL });
  part(x, z, turn, [0, foot + 0.4, -0.006], [wide - 0.16, 0.1, deep - 0.03], { sides: '', ghost: true, skin: PANEL });
}
/** Where the parts of the radio that move, and the ones that glow, get their light from. */
export const GLIMPSE = plan.spot(onRadio(0, 0.2, 0.05), [Math.sin(RADIO.turn), 0, Math.cos(RADIO.turn)]);

/* Light ---------------------------------------------------------------------------------------- */

/** A lantern on the beam in the middle. */
export const LANTERN = { x: X + 0.8, y: 2.2, z: TIES[1], r: 0.062 } as const;
{
  const { x, y, z } = LANTERN;
  const up = TIE.y - TIE.high - y;
  piece(rod([0, 0.18, 0], [0, up, 0], 0.0035, 6, 0.0035, 3), [x, y, z], { skin: IRON });
  piece(stepped([[0.075, -0.115], [0.078, -0.108], [0.074, -0.1], [0.05, -0.096], [0.02, -0.094]], 24), [x, y, z], { skin: 'brass' });
  piece(turned([[0.02, -0.14], [0.03, -0.125], [0.05, -0.118], [0.076, -0.115]].reverse() as [number, number][], 20), [x, y, z], { skin: 'brass' });
  piece(stepped([[0.092, 0.092], [0.094, 0.1], [0.07, 0.122], [0.04, 0.142], [0.036, 0.16], [0.02, 0.168], [0, 0.172]], 24), [x, y, z], { skin: 'brass' });
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * Math.PI * 2;
    piece(rod([Math.cos(a) * 0.074, -0.1, Math.sin(a) * 0.074], [Math.cos(a) * 0.074, 0.096, Math.sin(a) * 0.074], 0.004, 6, 0.004, 2), [x, y, z], { skin: 'brass' });
  }
  piece(ring(0.02, 0.003, 18, 6), [x, y + 0.19, z], { skin: 'brass' });
}

/** The rug in front of the fire. */
export const RUG = { x: X - 0.02, z: -15.2, wide: 2.5, deep: 1.66, turn: 0.035 } as const;

const pane: Source = { kind: 'pane', points: [6, 6], at: [WINDOW.x, (WINDOW.sill + WINDOW.top) / 2, north - WINDOW.deep + 0.02], across: [WINDOW.half * 2, 0, 0], up: [0, WINDOW.top - WINDOW.sill, 0] };
plan.finish({
  walls: ROOM,
  holes: { north: ([x, y]) => inWindow(x, y), breast: ([x, y]) => inHearth(x, y) },
  lights: [
    [pane],
    [...SHADES.map(({ at, r }): Source => ({ kind: 'shade', at, power: r > 0.18 ? 1.15 : 0.9 })), { kind: 'globe', at: [LANTERN.x, LANTERN.y, LANTERN.z], power: 0.4 }],
    // A fire is not one point, and most of it is not far above the logs.
    [-0.14, 0.02, 0.16].map((dx, i): Source => ({ kind: 'globe', at: [FIRE.x + dx, FIRE.low + [0.16, 0.27, 0.14][i]!, FIRE.z + 0.06], power: 0.33 })),
  ],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [1, 'bounced'], [2, 'direct'], [2, 'bounced']],
  probes: () => ({
    book: onRest(0, REST.high / 2, 0.09), radio: onRadio(0, 0.2, 0.1), clock: [CLOCK.x, CLOCK.y, CLOCK.z + 0.25],
    shade: [SHADES[0]!.at[0], SHADES[0]!.at[1], SHADES[0]!.at[2] + 0.3], tall: [SHADES[1]!.at[0], SHADES[1]!.at[1], SHADES[1]!.at[2] + 0.34], lantern: [LANTERN.x, LANTERN.y, LANTERN.z + 0.2],
    shelf: [(CASE.west + CASE.east) / 2, 1.45, north + 0.6],
    press: onPress(0, 0.18, 0.14),
  }),
});
