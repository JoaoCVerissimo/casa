import * as THREE from 'three';
import { dice } from '../lib/dice';
import { CUT } from './grain';
import { AXES, CHANNELS, SHEET, SIDES, type Box, type Plan, type Side } from './plan';
import { GRAINS, linear, type Skin } from './skins';

/** What `scripts/bake.ts` writes down next to the sheet: how bright the brightest point is, and the light at the probes. */
export interface Measured {
  scale: number[];
  probes: Record<string, number[][]>;
}

/** The light at a probe, measured the way the sheet is: against the brightest point of each kind of light. */
export const probeOf = ({ scale, probes }: Measured, even: readonly number[], name: string): number[][] =>
  probes[name]!.map((side) => Array.from({ length: CHANNELS }, (_, i) => ((side[i] ?? 0) / (scale[i] ?? 1)) ** even[i]!));

const FACE: Record<Side, { axis: 0 | 1 | 2; sign: 1 | -1; flip: boolean }> = {
  x: { axis: 0, sign: -1, flip: false }, X: { axis: 0, sign: 1, flip: true },
  y: { axis: 1, sign: -1, flip: false }, Y: { axis: 1, sign: 1, flip: true },
  z: { axis: 2, sign: -1, flip: true }, Z: { axis: 2, sign: 1, flip: false },
};
/** Which way a side looks. */
export const lookOf = (side: Side): { axis: 0 | 1 | 2; sign: 1 | -1 } => FACE[side];

/** Where a point on a side of a box finds its light, both from 0 to 1 across the side. */
export function sheetAt({ patchOf, high }: Plan, box: number, side: Side, s: number, t: number): [number, number] {
  const p = patchOf.get(box + side)!;
  return [(p.x + s * p.w) / SHEET, (p.y + t * p.h) / (high * 2)];
}

/** What a corner carries about the thing it belongs to: its colour, and `grain, depth, gloss, metal`. */
export function skinOn(skin: Skin, tone = 1): { tint: number[]; skin: number[] } {
  return { tint: linear(skin.colour).map((v) => v * tone), skin: [GRAINS.indexOf(skin.grain), skin.depth, skin.gloss, skin.metal ? 1 : 0] };
}

/** One side of a box: `at` says where a corner finds its light, `shade` how much of it, `deep` how far in it is. */
export type Quad = (b: Box, side: Side, at: (s: number, t: number) => [number, number], shade: number, deep?: number) => void;

/** All the boxes in a plan as one piece of geometry, or only those with some tags. `more` can add sides of its own. */
export function shell(plan: Plan, only: (tag?: string) => boolean = () => true, more?: (quad: Quad) => void): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const sheet: number[] = [];
  const cave: number[] = [];
  const tint: number[] = [];
  const skin: number[] = [];
  const grain: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const random = dice(77);

  const quad: Quad = (b, side, at, shade, deep) => {
    const { axis, sign, flip } = FACE[side];
    const [across, along] = AXES[side];
    const first = position.length / 3;
    // No two boards come from the same place in the tree, or are quite the same colour.
    const [o, p, tone] = [random() * 7, random() * 5, 0.93 + random() * 0.14];
    const made = skinOn(b.skin, b.skin.grain === 'straight' || b.skin.grain === 'figured' ? tone : 1);
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const local: [number, number, number] = [0, 0, 0];
      local[across] = (s - 0.5) * b.size[across]!;
      local[along] = (t - 0.5) * b.size[along]!;
      local[axis] = deep ?? (sign * b.size[axis]!) / 2;
      const [run, wide] = b.along === across ? [local[across]!, local[along]!] : b.along === along ? [local[along]!, local[across]!] : [local[across]! * 0.2, local[along]!];
      grain.push(run / CUT[0] + o, wide / CUT[1] + p);
      v.set(...local).applyAxisAngle(up, b.turn);
      position.push(v.x + b.at[0], v.y + b.at[1], v.z + b.at[2]);
      const n: [number, number, number] = [0, 0, 0];
      n[axis] = sign;
      v.set(...n).applyAxisAngle(up, b.turn);
      normal.push(v.x, v.y, v.z);
      sheet.push(...at(s, t));
      cave.push(shade);
      tint.push(...made.tint);
      skin.push(...made.skin);
    }
    index.push(...(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((i) => i + first));
  };

  plan.boxes.forEach((b, i) => {
    if (b.ghost || !only(b.tag)) return;
    for (const side of b.sides) quad(b, side, (s, t) => sheetAt(plan, i, side, s, t), 1);
    for (const side of b.dim) {
      const front = b.sides[0]!;
      const long = AXES[front][0] === AXES[side][0];
      quad(b, side, (s, t) => sheetAt(plan, i, front, long ? s : 0.5, long ? 0.5 : t), side === 'y' ? 0.4 : 0.56);
    }
  });
  more?.(quad);

  const g = new THREE.BufferGeometry();
  const put = (name: string, values: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  put('position', position, 3);
  put('normal', normal, 3);
  put('sheet', sheet, 2);
  put('cave', cave, 1);
  put('tint', tint, 3);
  put('skin', skin, 4);
  put('grain', grain, 2);
  g.setIndex(index);
  return g;
}

/** Gives a shape what every corner has to know about its skin. */
export function dress(g: THREE.BufferGeometry, skin: Skin, along: 0 | 1 | 2 = 1, tone = 1): THREE.BufferGeometry {
  const { position, normal } = g.attributes as Record<string, THREE.BufferAttribute>;
  const { count } = position!;
  const made = skinOn(skin, tone);
  const tint = new Float32Array(count * 3);
  const own = new Float32Array(count * 4);
  const grain = new Float32Array(count * 2);
  // How far along the grain a corner is, and then across it, on whichever side it faces.
  const [a, b] = [0, 1, 2].filter((k) => k !== along) as [number, number];
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) tint[i * 3 + k] = made.tint[k]!;
    for (let k = 0; k < 4; k++) own[i * 4 + k] = made.skin[k]!;
    const across = Math.abs(normal!.getComponent(i, a)) > Math.abs(normal!.getComponent(i, b)) ? b : a;
    grain[i * 2] = position!.getComponent(i, along) / CUT[0];
    grain[i * 2 + 1] = position!.getComponent(i, across) / CUT[1];
  }
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  g.setAttribute('skin', new THREE.BufferAttribute(own, 4));
  g.setAttribute('grain', new THREE.BufferAttribute(grain, 2));
  return g;
}

/** All shapes in a list as one, with the attributes that are asked for. */
export function together(shapes: THREE.BufferGeometry[], names: [name: string, size: number][]): THREE.BufferGeometry {
  const corners = shapes.reduce((n, g) => n + g.attributes.position!.count, 0);
  const values = names.map(([, size]) => new Float32Array(corners * size));
  const index = new (corners > 65535 ? Uint32Array : Uint16Array)(shapes.reduce((n, g) => n + (g.index ?? g.attributes.position!).count, 0));
  let [first, at] = [0, 0];
  for (const g of shapes) {
    names.forEach(([name, size], k) => values[k]!.set(g.attributes[name]!.array, first * size));
    const { count } = g.attributes.position!;
    if (g.index) for (const i of g.index.array) index[at++] = first + i;
    else for (let i = 0; i < count; i++) index[at++] = first + i;
    first += count;
  }
  const all = new THREE.BufferGeometry();
  names.forEach(([name, size], k) => all.setAttribute(name, new THREE.BufferAttribute(values[k]!, size)));
  all.setIndex(new THREE.BufferAttribute(index, 1));
  return all;
}

const CORNER: [string, number][] = [['position', 3], ['normal', 3], ['tint', 3], ['skin', 4], ['grain', 2], ['point', 1]];

/** Every carved, turned or bent piece in a plan, as one geometry. Each corner knows where to find its light. */
export function carved(plan: Plan, only: (tag?: string) => boolean = () => true): THREE.BufferGeometry {
  const random = dice(31);
  return together(
    plan.pieces.filter((p) => only(p.tag)).map(({ shape, skin, along, first }) => {
      dress(shape, skin, along, skin.grain === 'straight' || skin.grain === 'figured' ? 0.94 + random() * 0.12 : 1);
      shape.setAttribute('point', new THREE.Float32BufferAttribute(Array.from({ length: shape.attributes.position!.count }, (_, i) => first + i), 1));
      return shape;
    }),
    CORNER,
  );
}

/** Gives something flat its light, from the side of a box that it lies on. The box has to stand straight. */
export function litBy(plan: Plan, i: number, side: Side, shade: number, g: THREE.BufferGeometry): THREE.BufferGeometry {
  const { at, size, skin } = plan.boxes[i]!;
  const p = g.attributes.position!;
  const [across, up] = AXES[side];
  const lit: number[] = [];
  for (let k = 0; k < p.count; k++) {
    const there = [p.getX(k), p.getY(k), p.getZ(k)];
    lit.push(...sheetAt(plan, i, side, (there[across]! - at[across]!) / size[across]! + 0.5, (there[up]! - at[up]!) / size[up]! + 0.5));
  }
  g.setAttribute('sheet', new THREE.Float32BufferAttribute(lit, 2));
  g.setAttribute('cave', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(shade), 1));
  return dress(g, skin, 0);
}

/** The top of a box on its own, for floors that want a material of their own. */
export function slab(plan: Plan, i: number): THREE.BufferGeometry {
  const { at, size } = plan.boxes[i]!;
  return litBy(plan, i, 'Y', 1, new THREE.PlaneGeometry(size[0], size[2]).rotateX(-Math.PI / 2).translate(at[0], at[1] + size[1] / 2, at[2]));
}

/** A thin sheet that lies on one side of a box and shares its light, for signs and labels. The part it covers runs from 0 to 1. */
export function decal(plan: Plan, i: number, side: Side, [s0, t0, s1, t1]: [number, number, number, number], lift = 0.001): THREE.BufferGeometry {
  const b = plan.boxes[i]!;
  const { axis, sign, flip } = FACE[side];
  const [across, up] = AXES[side];
  const g = new THREE.PlaneGeometry(1, 1);
  const lit: number[] = [];
  const v = new THREE.Vector3();
  const upright = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < 4; k++) {
    const u = g.attributes.uv!.getX(k);
    const [s, t] = [s0 + (s1 - s0) * (flip ? 1 - u : u), t0 + (t1 - t0) * g.attributes.uv!.getY(k)];
    const at: [number, number, number] = [0, 0, 0];
    at[across] = (s - 0.5) * b.size[across]!;
    at[up] = (t - 0.5) * b.size[up]!;
    at[axis] = sign * (b.size[axis]! / 2 + lift);
    v.set(...at).applyAxisAngle(upright, b.turn);
    g.attributes.position!.setXYZ(k, v.x + b.at[0], v.y + b.at[1], v.z + b.at[2]);
    const n: [number, number, number] = [0, 0, 0];
    n[axis] = sign;
    v.set(...n).applyAxisAngle(upright, b.turn);
    g.attributes.normal!.setXYZ(k, v.x, v.y, v.z);
    lit.push(...sheetAt(plan, i, side, s, t));
  }
  g.setAttribute('sheet', new THREE.Float32BufferAttribute(lit, 2));
  g.setAttribute('cave', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1));
  return g;
}

/** Lettering on a canvas, for things that are printed rather than built. */
export function lettering(wide: number, high: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Loads a sheet of light. */
export async function sheetFrom(url: string): Promise<THREE.Texture> {
  const sheet = await new THREE.TextureLoader().loadAsync(url);
  sheet.flipY = false;
  sheet.generateMipmaps = false;
  sheet.minFilter = sheet.magFilter = THREE.LinearFilter;
  return sheet;
}

export { SIDES };
