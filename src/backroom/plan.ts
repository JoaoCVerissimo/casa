/** The plan of the back room. See `src/casa/plan.ts` for how plans work. Run `pnpm bake backroom` after changing it. */
import * as THREE from 'three';
import { armchair, chesterfield, deskLamp, from } from '../casa/furniture.ts';
import { FURTHER } from '../casa/house.ts';
import { joinery } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, rod, stepped, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';
import { dice } from '../lib/dice.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const piece = plan.piece.bind(plan);

export const WOOD: Skin = { colour: '#5f3d2a', grain: 'straight', depth: 0.5, gloss: 0.46 };
export const DARK: Skin = { colour: '#40281b', grain: 'straight', depth: 0.45, gloss: 0.38 };
const PANEL: Skin = { colour: '#6e4730', grain: 'figured', depth: 0.6, gloss: 0.52 };
export const OAK: Skin = { colour: '#6d4c34', grain: 'straight', depth: 0.5, gloss: 0.56 };
/** What the walls are covered with. The browser prints a pattern on it, see `patterns.ts`. */
export const PAPER: Skin = { colour: '#61261f', grain: 'leather', depth: 0.1, gloss: 0.05 };
const PLASTER: Skin = { colour: '#c4ae86', grain: 'mottled', depth: 0.05, gloss: 0 };
const GILT: Skin = { colour: '#ad8746', grain: 'mottled', depth: 0.14, gloss: 0.62, metal: true };
export const FELT: Skin = { colour: '#1f5c43', grain: 'leather', depth: 0.08, gloss: 0 };
export const BAIZE: Skin = { colour: '#5c1e27', grain: 'leather', depth: 0.08, gloss: 0 };
const GREEN: Skin = { colour: '#2c4637', grain: 'leather', depth: 0.36, gloss: 0.4 };
const HIDE: Skin = { colour: '#5a3120', grain: 'leather', depth: 0.42, gloss: 0.48 };
const EBONY: Skin = { colour: '#2b1b13', grain: 'straight', depth: 0.35, gloss: 0.7 };
/** The glass behind the bottles has gone blind a little, as old mirrors do. */
const MIRROR: Skin = { colour: '#a8997e', grain: 'mottled', depth: 0.16, gloss: 0.9, metal: true };
const CHINA: Skin = { colour: '#d8cdb8', grain: 'mottled', depth: 0.03, gloss: 0.85 };
const COFFEE: Skin = { colour: '#2a1710', grain: 'mottled', depth: 0.05, gloss: 0.9 };
const LABEL: Skin = { colour: '#dccba0', grain: 'mottled', depth: 0.05, gloss: 0.1 };
const FELTED: Skin = { colour: '#231d1a', grain: 'leather', depth: 0.3, gloss: 0.05 };

/** The middle of the room is right behind the bookcase. */
export const X = FURTHER.backroom.x;
export const ROOM = { west: X - 3.9, east: X + 3.9, north: -28.4, south: FURTHER.backroom.back, top: 3.3 } as const;
const { west, east, north, south, top } = ROOM;
const { along, cornice, doors, knobs, panelled, wayBack } = joinery(plan, ROOM, { wood: WOOD, dark: DARK, panel: PANEL });
export { knobs };
const RAIL = 1.2;
/** Nobody has ever thought of a window in here. */
export const OPENINGS: Opening[] = [];

/** The beam that the lamp hangs from. */
export const BEAM = { z: -25.3, half: 0.1, deep: 0.22 } as const;

/* The shell ----------------------------------------------------------------------------------- */

box([west - 0.2, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: OAK, tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: PAPER, tag: 'north' });
box([west - 0.02, 0, north], [west, top, south], { sides: 'X', fine: 5, skin: PAPER, tag: 'west' });
box([east, 0, north], [east + 0.02, top, south], { sides: 'x', fine: 5, skin: PAPER, tag: 'east' });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 3, skin: PAPER });
box([west, top, north], [east, top + 0.06, south], { sides: 'y', fine: 4, skin: PLASTER });
cornice();
{
  // Heavy beams across, and between them two along the room.
  const across = [-27, BEAM.z, -23.3];
  const { half, deep } = BEAM;
  for (const z of across) {
    box([west, top - deep, z - half], [east, top, z + half], { sides: 'yzZ', fine: 4, skin: WOOD });
    box([west, top - deep - 0.024, z - 0.055], [east, top - deep, z + 0.055], { sides: 'yzZ', fine: 4, skin: DARK });
  }
  const ends = [north, ...across, south];
  for (const x of [X - 1.4, X + 1.4])
    for (let i = 0; i + 1 < ends.length; i++) box([x - 0.075, top - 0.16, ends[i]! + (i ? half : 0)], [x + 0.075, top, ends[i + 1]! - (i + 2 < ends.length ? half : 0)], { sides: 'yxX', fine: 4, skin: WOOD });
}
panelled(north, south, along('west'), RAIL);
panelled(north, south, along('east'), RAIL);
wayBack(X, RAIL);

/* The bar ---------------------------------------------------------------------------------------- */

export const BAR = { half: 1.5, deep: 0.5, low: 0.98, top: 2.4 } as const;
/** How high its shelves are. */
const SHELVES = [BAR.low, 1.45, 1.92] as const;
panelled(west, X - BAR.half, along('north'), RAIL);
panelled(X + BAR.half, east, along('north'), RAIL);
{
  const { half, deep, low, top: high } = BAR;
  const [a, b, front] = [X - half, X + half, north + deep];
  box([a, 0.1, north], [b, low - 0.05, front], { sides: 'xXZ', fine: 5, skin: WOOD, along: 1 });
  box([a + 0.03, 0, north], [b - 0.03, 0.1, front - 0.04], { sides: 'xXZ', fine: 5, skin: DARK });
  box([a - 0.05, low - 0.05, north], [b + 0.05, low, front + 0.06], { sides: 'xXyYZ', fine: 10, skin: EBONY });
  for (let i = 0; i < 3; i++) doors(a + i + 0.05, a + i + 0.95, 0.16, low - 0.11, front);
  // The mirror, what stands in front of it, and a light under every board where nobody sees it.
  const out = north + 0.27;
  box([a, low, north], [b, high, north + 0.014], { sides: 'Z', fine: 9, skin: MIRROR });
  for (const k of [0, 1, 2, 3]) box([a + k - 0.03, low, north], [a + k + 0.03, high, out + 0.02], { sides: 'xXZ', fine: 6, skin: WOOD, along: 1 });
  for (const y of SHELVES.slice(1)) {
    box([a, y - 0.024, north], [b, y, out], { sides: 'yY', fine: 9, skin: WOOD });
    box([a, y - 0.05, out - 0.012], [b, y + 0.004, out + 0.008], { sides: 'yYzZ', fine: 7, skin: DARK });
  }
  box([a - 0.06, high, north], [b + 0.06, high + 0.1, out + 0.06], { sides: 'xXyYZ', fine: 5, skin: WOOD });
  box([a - 0.11, high + 0.1, north], [b + 0.11, high + 0.16, out + 0.12], { sides: 'xXyYZ', fine: 5, skin: DARK });

  /** Bottles, as they have come in over the years. How far out they are at every height, from the foot up. */
  const SHAPES: [number, number][][] = [
    [[0.036, 0], [0.038, 0.012], [0.038, 0.19], [0.03, 0.225], [0.0145, 0.25], [0.0135, 0.3], [0.0165, 0.302], [0.0165, 0.318], [0, 0.32]],
    [[0.043, 0], [0.045, 0.012], [0.045, 0.15], [0.04, 0.18], [0.016, 0.21], [0.0145, 0.265], [0.018, 0.267], [0.018, 0.285], [0, 0.287]],
    [[0.034, 0], [0.036, 0.01], [0.037, 0.16], [0.028, 0.22], [0.0155, 0.275], [0.014, 0.33], [0.0165, 0.332], [0.0165, 0.345], [0, 0.347]],
    [[0.05, 0], [0.056, 0.02], [0.058, 0.07], [0.045, 0.12], [0.017, 0.15], [0.016, 0.19], [0.022, 0.192], [0.024, 0.215], [0, 0.23]],
  ];
  const GLASSES = ['#2c4a2a', '#5a3216', '#9a5a1c', '#35252a', '#7a2a1a', '#3f5a4a', '#b58a3a'];
  const random = dice(41);
  for (const [i, y] of SHELVES.entries())
    for (let bay = 0; bay < 3; bay++)
      for (let x = a + bay + 0.1; x < a + bay + 0.92; x += 0.093 + random() * 0.05) {
        // Somebody has had some of it already.
        if (random() < 0.16) continue;
        const shape = SHAPES[Math.floor(random() * SHAPES.length)]!;
        const [grow, z] = [0.92 + random() * 0.18, north + 0.09 + random() * 0.08];
        const colour = GLASSES[Math.floor(random() * GLASSES.length)]!;
        piece(turned(shape.map(([r, u]) => [r * grow, u * grow]), 14), [x, y, z + (i ? 0 : 0.03)], { skin: { colour, grain: 'mottled', depth: 0.06, gloss: 0.92 } });
        const wide = Math.max(...shape.map(([r]) => r)) * grow + 0.0007;
        if (shape !== SHAPES[3]) piece(new THREE.CylinderGeometry(wide, wide, 0.075 * grow, 12, 1, true, -1.1, 2.2), [x, y + 0.095 * grow, z + (i ? 0 : 0.03)], { skin: LABEL });
      }
  // On the counter: a tray with two decanters, a bucket for the ice, and four glasses upside down.
  const on = (dx: number, dz: number): Vec => [X + dx, low, north + 0.42 + dz];
  piece(stepped([[0.0, 0.004], [0.17, 0.004], [0.185, 0.02], [0.19, 0.02], [0.176, 0]], 40), on(-0.72, 0), { skin: 'brass' });
  for (const [dx, colour] of [[-0.8, '#8a4a18'], [-0.65, '#5c1f1a']] as const) piece(turned([[0.045, 0.006], [0.052, 0.02], [0.05, 0.075], [0.03, 0.12], [0.015, 0.15], [0.015, 0.18], [0.024, 0.19], [0.013, 0.194], [0.022, 0.21], [0.02, 0.235], [0, 0.245]], 16), on(dx, 0), { skin: { colour, grain: 'mottled', depth: 0.04, gloss: 0.95 } });
  piece(turned([[0.06, 0], [0.066, 0.008], [0.078, 0.14], [0.084, 0.142], [0.084, 0.15], [0.072, 0.148], [0.06, 0.02], [0, 0.018]], 26), on(0.52, 0.01), { skin: { colour: '#bdb7ac', grain: 'mottled', depth: 0.06, gloss: 0.85, metal: true } });
  for (const k of [0, 1, 2, 3]) piece(turned([[0.032, 0], [0.034, 0.003], [0.029, 0.085], [0.0, 0.088]], 14), on(0.74 + (k % 2) * 0.08, k < 2 ? -0.02 : 0.055), { skin: { colour: '#b9ab90', grain: 'mottled', depth: 0.03, gloss: 0.95 } });
}

/* What hangs on the walls ------------------------------------------------------------------------ */

/** Something in a frame: `s` along the wall, `y` its middle. */
const framed = (wall: 'north' | 'west' | 'east', s: number, y: number, wide: number, high: number, tag: string) => {
  const lies = along(wall);
  lies([s - wide / 2, y - high / 2, 0], [s + wide / 2, y + high / 2, 0.018], 'F', { fine: 9, skin: 'paper', tag });
  for (const [t, less, out, wood] of [[0.018, 0, 0.034, GILT], [0.07, 0.018, 0.052, DARK]] as const) {
    const [w, h] = [wide / 2 + less, high / 2 + less];
    for (const k of [-1, 1]) {
      lies([s - w - t, y + Math.min(k * h, k * (h + t)), 0], [s + w + t, y + Math.max(k * h, k * (h + t)), out], 'FAByY', { fine: 7, skin: wood });
      lies([s + Math.min(k * w, k * (w + t)), y - h, 0], [s + Math.max(k * w, k * (w + t)), y + h, out], 'FAB', { fine: 7, skin: wood, along: 1 });
    }
  }
};
/** A king and a queen, much larger than they are in the pack, and the four suits to each side of the room. */
export const PRINTS = [
  { tag: 'king', wall: 'north', s: X - 2.72, y: 2.02, wide: 0.66, high: 0.925 },
  { tag: 'queen', wall: 'north', s: X + 2.72, y: 2.02, wide: 0.66, high: 0.925 },
  { tag: 'suits west', wall: 'west', s: -24.85, y: 1.98, wide: 1.72, high: 0.5 },
  { tag: 'suits east', wall: 'east', s: -24.85, y: 1.98, wide: 1.72, high: 0.5 },
] as const;
for (const { tag, wall, s, y, wide, high } of PRINTS) framed(wall, s, y, wide, high, tag);
export const CLOCK = { x: X, y: 2.83, r: 0.19 } as const;

/* The table -------------------------------------------------------------------------------------- */

/** Its middle, and how high the cloth is. It is as long as `half` to each side of a middle part, and round at both ends. */
export const TABLE = { x: X, z: BEAM.z, top: 0.77, half: 0.54, r: 0.7 } as const;
/** From its edge to where the cloth begins: first the leather to lean on, and then wood to put a glass on. */
const [LEAN, CLOTH] = [0.1, 0.19];
export const FIELD = { r: TABLE.r - CLOTH, x: TABLE.half + TABLE.r - CLOTH } as const;
/** All the way around it, `r` away from the line in the middle. */
export const oval = (r: number, steps = 18): [x: number, z: number][] =>
  [1, -1].flatMap((side) => Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const a = (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (i / steps) * Math.PI;
    return [side * TABLE.half + Math.cos(a) * r, Math.sin(a) * r];
  }));
/** A flat ring of wood, lying down. */
const ringed = (outer: number, inner: number, thick: number, bevel: number) => {
  const shape = new THREE.Shape(oval(outer).map(([x, y]) => new THREE.Vector2(x, y)));
  if (inner) shape.holes.push(new THREE.Path(oval(inner).map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, bevel, 0);
};
{
  const { x, z, top: high, half, r } = TABLE;
  box([x - FIELD.x, high - 0.02, z - FIELD.r], [x + FIELD.x, high, z + FIELD.r], { sides: 'Y', fine: 18, skin: FELT, tag: 'felt' });
  piece(ringed(r - LEAN + 0.03, r - CLOTH, 0.03, 0.005), [x, high - 0.016, z], { skin: PANEL, along: 0 });
  // Stuffed leather on the edge, and small brass nails under it.
  const lean = bent(oval(r - 0.058, 12).filter((_, i) => i % 13 !== 12).map(([p, q]): Vec => [p, 0, q]), 0.058, 120, 12, true).scale(1, 0.72, 1);
  piece(lean, [x, high + 0.012, z], { skin: HIDE });
  piece(ringed(r - 0.03, 0, 0.1, 0.006), [x, high - 0.13, z], { skin: WOOD, along: 0 });
  piece(ringed(r - 0.045, 0, 0.02, 0.004), [x, high - 0.15, z], { skin: DARK, along: 0 });
  for (let i = 0; i < 64; i++) {
    const [p, q] = oval(r - 0.028, 32)[i + (i > 32 ? 1 : 0)]!;
    piece(ball(0.0065, 6, 4), [x + p, high - 0.022, z + q], { skin: 'brass' });
  }
  // Brass rings to put a glass into, one for everybody.
  for (const s of [-1, 1]) {
    piece(turned([[0.05, 0], [0.058, 0.012], [0.095, 0.03], [0.12, 0.09], [0.075, 0.15], [0.062, 0.3], [0.085, 0.42], [0.12, 0.47], [0.16, 0.485], [0.16, 0.505], [0, 0.507]], 24), [x + s * half, 0.115, z], { skin: WOOD });
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      piece(bent([[c * 0.03, 0.2, d * 0.03], [c * 0.16, 0.17, d * 0.16], [c * 0.29, 0.07, d * 0.29], [c * 0.36, 0.035, d * 0.36]], 0.028, 14, 9), [x + s * half, 0, z], { skin: WOOD });
      piece(ball(0.034, 10, 7), [x + s * half + c * 0.37, 0.034, z + d * 0.37], { skin: 'brass' });
    }
  }
  piece(rod([-half, 0, 0], [half, 0, 0], 0.03, 12, 0.03, 6), [x, 0.27, z], { skin: DARK, along: 0 });
  for (const s of [-1, 0, 1]) box([x + s * half - 0.5, 0.3, z - 0.5], [x + s * half + 0.5, high - 0.16, z + 0.5], { sides: '', ghost: true, white: 0.05 });
}

/** Which way each of the six chairs is from the table. The first one belongs to whoever looks, and the others follow like the hands of a clock. */
const WAYS = [[0, 1], [-0.82, 0.57], [-0.82, -0.57], [0, -1], [0.82, -0.57], [0.82, 0.57]] as const;
/** A place at the table, so far in from its edge, measured from its middle. */
export const place = (seat: number, inwards: number): [x: number, z: number] => {
  const [a, b] = WAYS[seat]!;
  return [Math.sign(a) * TABLE.half + a * (TABLE.r - inwards), b * (TABLE.r - inwards)];
};
{
  const chair = (x: number, z: number, turn: number) => {
    const at = from({ x, z, turn });
    const put = (shape: THREE.BufferGeometry, [dx, y, dz]: Vec, skin: Skin = WOOD, way: 0 | 1 | 2 = 1) => piece(shape, at(dx, y, dz), { skin, turn, along: way });
    put(cushion(0.47, 0.075, 0.45, 0.034, 3), [0, 0.475, 0.01], GREEN, 0);
    put(cushion(0.5, 0.04, 0.48, 0.016, 2), [0, 0.42, 0.01], WOOD, 0);
    for (const s of [-1, 1]) {
      put(rod([0, 0, 0], [-s * 0.035, 0.41, -0.03], 0.015, 9, 0.02, 3), [s * 0.23, 0, 0.23]);
      put(rod([0, 0, 0], [-s * 0.035, 0.41, 0.04], 0.015, 9, 0.02, 3), [s * 0.22, 0, -0.25]);
      put(rod([0, 0, 0], [0, 0, 0.42], 0.0095, 7), [s * 0.212, 0.17, -0.225], WOOD, 2);
    }
    // One piece of bent wood goes from the front of one arm around to the other.
    const rail = (k: number): Vec => [Math.sin(k) * 0.275, 0.735 + Math.max(0, Math.cos(k)) * 0.05, -Math.cos(k) * 0.265 + 0.02];
    const bow = Array.from({ length: 13 }, (_, i) => rail(-1.95 + (i / 12) * 3.9));
    put(bent(bow, 0.021, 26, 8), [0, 0, 0]);
    put(bent(bow.slice(4, 9).map(([p, q, s]): Vec => [p * 0.96, q + 0.055, s + 0.004]), 0.024, 12, 8), [0, 0, 0]);
    for (const k of [-1.8, -1.15, -0.72, -0.36, 0, 0.36, 0.72, 1.15, 1.8]) {
      const [p, q, s] = rail(k);
      put(rod([p * 0.84, 0.44, s * 0.86], [p, q, s], 0.0085, 7, 0.0085, 2), [0, 0, 0]);
    }
    plan.part(x, z, turn, [0, 0.45, 0.01], [0.44, 0.06, 0.42], { sides: '', ghost: true });
  };
  WAYS.forEach(([a, b], k) => {
    if (!k) return;
    const [p, q] = place(k, -0.27);
    chair(TABLE.x + p, TABLE.z + q, Math.atan2(-a, -b));
  });
  // This one has been pulled out already.
  chair(TABLE.x + 0.66, TABLE.z + 1.52, Math.PI - 0.62);
}
export const RUG = { x: X, z: TABLE.z + 0.02, wide: 4.5, deep: 3.3 } as const;
box([RUG.x - RUG.wide / 2, 0, RUG.z - RUG.deep / 2], [RUG.x + RUG.wide / 2, 0.012, RUG.z + RUG.deep / 2], { sides: 'xXYzZ', fine: 9, skin: 'carpet', tag: 'rug' });

/* The small tables -------------------------------------------------------------------------------- */

/** Square, the way every café in Portugal has them: for four people, forty cards, and something to drink. `cloth` is how far that goes. */
/** The `rim` is how much higher the wood around the cloth is. */
export const SMALL = { x: X - 2.64, z: -26.98, top: 0.74, half: 0.45, cloth: 0.372, rim: 0.006 } as const;
/** And an even smaller one in the other corner, for two people and three cards each. */
export const PAIR = { x: X + 2.64, z: -26.98, top: 0.74, half: 0.4, cloth: 0.326, rim: 0.006 } as const;
type Small = Record<keyof typeof SMALL, number>;
/** What both have in common: the cloth, a frame around it, a drawer and four legs. */
const small = ({ x, z, top: high, half, cloth, rim }: Small, tag: string) => {
  const square = (r: number, round: number) => {
    const k = r - round;
    return ([[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const).flatMap(([a, b, q]) =>
      Array.from({ length: 5 }, (_, i) => new THREE.Vector2(a * k + Math.cos((q + i / 4) * (Math.PI / 2)) * round, b * k + Math.sin((q + i / 4) * (Math.PI / 2)) * round)));
  };
  const slab = (outline: THREE.Vector2[], thick: number, bevel: number) =>
    new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, bevel, 0);
  box([x - cloth - 0.004, high - 0.02, z - cloth - 0.004], [x + cloth + 0.004, high, z + cloth + 0.004], { sides: 'Y', fine: 22, skin: BAIZE, tag });
  // The frame is four boards, and they meet in the middle of every corner.
  const [outer, inner] = [square(half, 0.045), square(cloth, 0.012)];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [k * 5, ((k + 1) % 4) * 5];
    const board = [...outer.slice(a + 2, a + 5), ...outer.slice(b, b + 3), ...inner.slice(b, b + 3).reverse(), ...inner.slice(a + 2, a + 5).reverse()];
    piece(slab(board, 0.032, 0.005), [x, high + rim - 0.032, z], { skin: PANEL, along: k % 2 ? 2 : 0 });
  }
  piece(slab(square(half - 0.012, 0.045), 0.014, 0.004), [x, high - 0.04, z], { skin: DARK, along: 0 });
  const [low, in_] = [high - 0.115, half - 0.055];
  box([x - in_, low, z - in_], [x + in_, high - 0.038, z + in_], { sides: 'xXzZ', fine: 9, skin: WOOD });
  // A drawer for the cards, on the side where somebody comes in.
  box([x - 0.15, low + 0.012, z + in_], [x + 0.15, high - 0.05, z + in_ + 0.007], { sides: 'xXyYZ', fine: 12, skin: PANEL });
  piece(ball(0.0095, 10, 7), [x, low + 0.036, z + in_ + 0.016], { skin: 'brass' });
  for (const a of [-1, 1])
    for (const b of [-1, 1]) piece(rod([a * 0.018, 0, b * 0.018], [0, high - 0.04, 0], 0.0155, 12, 0.029, 5), [x + a * (in_ - 0.02), 0, z + b * (in_ - 0.02)], { skin: WOOD, along: 1 });
  box([x - half, high - 0.06, z - half], [x + half, high - 0.02, z + half], { sides: '', ghost: true, white: 0.08 });
};
/** Cups on the wood, out of everybody's way. */
const cups = ({ x, z, top: high, half }: Small, all: readonly (readonly [a: number, b: number, full: number])[]) => {
  for (const [a, b, full] of all) {
    const at: Vec = [x + a * (half - 0.052), high + 0.006, z + b * (half - 0.052)];
    piece(turned([[0, 0], [0.026, 0], [0.045, 0.0062], [0.046, 0.0085], [0.043, 0.0075], [0.024, 0.002], [0, 0.002]], 26), at, { skin: CHINA });
    piece(turned([[0.013, 0.004], [0.016, 0.007], [0.0235, 0.026], [0.0265, 0.047], [0.0272, 0.048], [0.0255, 0.047], [0.0222, 0.026], [0.014, 0.011], [0, 0.01]], 22), at, { skin: CHINA });
    piece(new THREE.TorusGeometry(0.0105, 0.0028, 6, 12), [at[0] + 0.033, at[1] + 0.03, at[2]], { skin: CHINA });
    if (full) piece(new THREE.CircleGeometry(0.0245, 20).rotateX(-Math.PI / 2), [at[0], at[1] + 0.038, at[2]], { skin: COFFEE });
  }
};
/**
 * Bent beech and a round seat. The back is one long piece of wood, from the floor up and down again. Every corner of it has
 * to be sent along with its light, and there are six of these chairs, so they have no more corners than anybody can see.
 */
const bentwood = ({ x, z }: Small, dx: number, dz: number, turn: number) => {
  const at = from({ x: x + dx, z: z + dz, turn });
  const put = (shape: THREE.BufferGeometry, skin: Skin = DARK, way: 0 | 1 | 2 = 1) => piece(shape, at(0, 0, 0), { skin, turn, along: way });
  put(turned([[0, 0.43], [0.176, 0.43], [0.196, 0.434], [0.203, 0.446], [0.2, 0.458], [0.184, 0.466], [0.168, 0.458], [0.08, 0.455], [0, 0.455]], 28), PANEL, 0);
  const ring = Array.from({ length: 16 }, (_, i): Vec => [Math.cos((i / 16) * Math.PI * 2) * 0.158, 0.25, Math.sin((i / 16) * Math.PI * 2) * 0.158]);
  put(bent(ring, 0.0085, 26, 5, true));
  for (const s of [-1, 1]) put(rod([s * 0.182, 0, 0.172], [s * 0.135, 0.438, 0.128], 0.0115, 9, 0.0155, 3));
  const both = (side: Vec[], crown: Vec): Vec[] => [...side, crown, ...side.map(([p, q, r]): Vec => [-p, q, r]).reverse()];
  put(bent(both([[-0.196, 0, -0.232], [-0.176, 0.24, -0.186], [-0.166, 0.45, -0.158], [-0.17, 0.64, -0.196], [-0.142, 0.8, -0.232]], [0, 0.885, -0.25]), 0.0142, 40, 6));
  put(bent(both([[-0.082, 0.45, -0.166], [-0.106, 0.6, -0.192]], [0, 0.752, -0.226]), 0.0102, 22, 6));
  plan.part(x + dx, z + dz, turn, [0, 0.42, 0], [0.3, 0.02, 0.3], { sides: '', ghost: true });
};
{
  small(SMALL, 'baize');
  // One of them is still full.
  cups(SMALL, [[1, -1, 1], [-1, 1, 0]]);
  const out = SMALL.half + 0.12;
  // Whoever sat on the first one has just got up.
  bentwood(SMALL, 0.1, out + 0.2, Math.PI - 0.38);
  bentwood(SMALL, out, 0.02, -Math.PI / 2 + 0.05);
  bentwood(SMALL, -0.03, -out, 0.04);
  bentwood(SMALL, -out, -0.01, Math.PI / 2 - 0.07);
}

/* Along the walls -------------------------------------------------------------------------------- */

chesterfield(plan, { x: west + 0.64, z: -24.85, turn: Math.PI / 2 }, HIDE, 2.2);
for (const dz of [-0.98, 0.98]) armchair(plan, { x: east - 0.62, z: -24.85 + dz, turn: -Math.PI / 2 - Math.sign(dz) * 0.16 }, HIDE);
/** A small round table between them, with a lamp on it. */
export const READING = { x: east - 0.5, y: 0.6, z: -24.85 } as const;
{
  const { x, y, z } = READING;
  piece(stepped([[0, y], [0.26, y], [0.268, y - 0.008], [0.268, y - 0.022], [0.25, y - 0.03]], 34), [x, 0, z], { skin: PANEL });
  piece(turned([[0.03, 0.12], [0.045, 0.16], [0.028, 0.24], [0.022, 0.42], [0.04, 0.5], [0.05, 0.56], [0.1, 0.575]], 16), [x, 0, z], { skin: WOOD });
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 3;
    piece(bent([[0, 0.17, 0], [Math.cos(a) * 0.09, 0.15, Math.sin(a) * 0.09], [Math.cos(a) * 0.19, 0.05, Math.sin(a) * 0.19], [Math.cos(a) * 0.24, 0.016, Math.sin(a) * 0.24]], 0.016, 12, 8), [x, 0, z], { skin: WOOD });
  }
  deskLamp(plan, [x, y, z]);
}
/** A stand for coats in the corner, with a hat that somebody has forgotten. */
{
  const [x, z] = [east - 0.42, north + 0.46];
  piece(turned([[0.024, 0], [0.026, 0.5], [0.036, 0.56], [0.022, 0.62], [0.02, 1.5], [0.034, 1.56], [0.02, 1.62], [0.018, 1.8], [0.034, 1.84], [0, 1.88]], 14), [x, 0.03, z], { skin: DARK });
  for (let i = 0; i < 4; i++) {
    const a = 0.35 + (i * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    piece(bent([[0, 0.3, 0], [c * 0.12, 0.24, s * 0.12], [c * 0.23, 0.08, s * 0.23], [c * 0.29, 0.014, s * 0.29]], 0.014, 12, 8), [x, 0, z], { skin: DARK });
    piece(bent([[0, 1.6, 0], [c * 0.09, 1.6, s * 0.09], [c * 0.17, 1.68, s * 0.17], [c * 0.16, 1.78, s * 0.16]], 0.011, 14, 8), [x, 0, z], { skin: DARK });
    piece(ball(0.017, 10, 7), [x + c * 0.16, 1.79, z + s * 0.16], { skin: 'brass' });
  }
  const a = 0.35 + Math.PI / 2;
  piece(turned([[0.155, 0.02], [0.16, 0.012], [0.13, 0], [0.098, 0.006], [0.096, 0.07], [0.086, 0.11], [0.05, 0.132], [0, 0.136]], 30).rotateX(0.22), [x + Math.cos(a) * 0.17, 1.755, z + Math.sin(a) * 0.17], { skin: FELTED });
}
/** And in the other one, wine that has to lie down. */
{
  const [a, z0, wide, high, deep] = [west + 0.12, north, 0.86, 1.0, 0.36];
  box([a, 0, z0], [a + wide, 0.06, z0 + deep], { sides: 'XxZ', fine: 6, skin: DARK });
  box([a - 0.02, high, z0], [a + wide + 0.02, high + 0.04, z0 + deep + 0.03], { sides: 'xXyYZ', fine: 7, skin: PANEL });
  box([a, 0.06, z0], [a + wide, high, z0 + 0.03], { sides: 'Z', fine: 6, skin: DARK });
  const [columns, rows] = [6, 7];
  for (let i = 0; i <= columns; i++) box([a + (i * wide) / columns - 0.011, 0.06, z0], [a + (i * wide) / columns + 0.011, high, z0 + deep], { sides: 'xXZ', fine: 7, skin: WOOD, along: 1 });
  for (let j = 1; j < rows; j++) box([a, 0.06 + (j * (high - 0.06)) / rows - 0.009, z0], [a + wide, 0.06 + (j * (high - 0.06)) / rows + 0.009, z0 + deep - 0.004], { sides: 'yYZ', fine: 7, skin: WOOD });
  const random = dice(19);
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      if (random() < 0.24) continue;
      const colour = random() < 0.7 ? '#26331f' : '#3a1f16';
      piece(turned([[0.0385, 0], [0.0385, 0.2], [0.036, 0.206], [0.012, 0.198], [0, 0.196]], 16).rotateX(Math.PI / 2), [a + ((i + 0.5) * wide) / columns, 0.06 + (j * (high - 0.06)) / rows + 0.049, z0 + 0.1 + random() * 0.02], { skin: { colour, grain: 'mottled', depth: 0.08, gloss: 0.8 } });
    }
}

/* Lamps ------------------------------------------------------------------------------------------ */

/** Coloured glass over the table. `y` is its rim. It goes up when somebody plays, because nobody can see anything from above it. */
export const LAMP = { r: 0.46, y: 1.7 } as const;
/** Small shades on the walls, in pairs. */
export const SCONCES: { at: Vec }[] = [];
for (const [x, y, z, side] of [[X - 1.92, 1.98, north, 0], [X + 1.92, 1.98, north, 0], [west, 1.98, -26.5, 1], [west, 1.98, -23.2, 1], [east, 1.98, -26.5, -1], [east, 1.98, -23.2, -1]] as const) {
  const out = 0.15;
  const at = (u: number, v: number): Vec => (side ? [side * u, v, 0] : [0, v, u]);
  const turn = side ? (side * Math.PI) / 2 : 0;
  piece(turned([[0.045, 0], [0.048, 0.008], [0.032, 0.016], [0.012, 0.024]], 18).rotateX(Math.PI / 2).rotateY(turn), [x, y - 0.16, z], { skin: 'brass' });
  piece(bent([at(0, -0.16), at(0.06, -0.22), at(0.13, -0.21), at(out, -0.1)], 0.0075, 16, 8), [x, y, z], { skin: 'brass' });
  const [dx, , dz] = at(out, 0);
  piece(turned([[0.004, -0.115], [0.024, -0.107], [0.026, -0.1], [0.011, -0.094], [0.011, -0.04], [0, -0.038]], 14), [x + dx, y, z + dz], { skin: 'brass' });
  SCONCES.push({ at: [x + dx, y, z + dz] });
}

/* The one for two -------------------------------------------------------------------------------- */

// It came last, so it is down here: every board before it has the grain it has always had.
small(PAIR, 'pair');
cups(PAIR, [[-1, 1, 1]]);
// The armchair is right behind the first one, so that one has been pushed the other way.
bentwood(PAIR, -0.12, PAIR.half + 0.26, Math.PI + 0.3);
bentwood(PAIR, 0.02, -PAIR.half - 0.12, -0.05);

/* Light ------------------------------------------------------------------------------------------ */

plan.finish({
  walls: ROOM,
  holes: {},
  // All of them are always on. Down here, it is always about eleven at night.
  lights: [
    [{ kind: 'shade', at: [TABLE.x, LAMP.y + 0.04, TABLE.z], power: 1 }],
    SCONCES.map(({ at }): Source => ({ kind: 'globe', at, power: 1 })),
    [
      ...[...SHELVES.slice(1), BAR.top + 0.024].map((y): Source => ({ kind: 'strip', from: [X - BAR.half + 0.04, y - 0.03, north + 0.235], along: 0, length: BAR.half * 2 - 0.08, face: [0, -1, 0] })),
      { kind: 'shade', at: [READING.x, READING.y + 0.3, READING.z], power: 0.35 },
    ],
  ],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [1, 'bounced'], [2, 'direct'], [2, 'bounced']],
  probes: () => ({
    poker: [TABLE.x, TABLE.top + 0.12, TABLE.z], sueca: [SMALL.x, SMALL.top + 0.12, SMALL.z], bisca: [PAIR.x, PAIR.top + 0.12, PAIR.z], lamp: [TABLE.x, LAMP.y + 0.3, TABLE.z + 0.55], under: [TABLE.x, LAMP.y - 0.35, TABLE.z],
    sconce: [X - 1.92, 2.0, north + 0.42], reading: [READING.x - 0.1, READING.y + 0.32, READING.z + 0.16], clock: [CLOCK.x, CLOCK.y, north + 0.3],
  }),
});
