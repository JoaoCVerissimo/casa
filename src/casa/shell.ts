import * as THREE from 'three';
import type { Even } from './material';
import { AXES, SHEET, SIDES, type Box, type Plan, type Side } from './plan';

/** What `scripts/bake.ts` writes down next to the sheet: how bright the brightest point is, and the light at the probes. */
export interface Measured {
  scale: number[];
  probes: Record<string, number[][]>;
}

/** The light at a probe, measured the way the sheet is: against the brightest point of each kind of light. */
export const probeOf = ({ scale, probes }: Measured, even: Even, name: string): number[][] =>
  probes[name]!.map((side) => side.map((v, i) => (v / scale[i]!) ** even[i]!));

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

/** One side of a box: `at` says where a corner finds its light, `shade` how much of it, `deep` how far in it is. */
export type Quad = (b: Box, side: Side, at: (s: number, t: number) => [number, number], shade: number, deep?: number) => void;

/** All the boxes in a plan as one piece of geometry, except the tags in `without`. `more` can add sides of its own. */
export function shell(plan: Plan, without: string[] = [], more?: (quad: Quad) => void): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const sheet: number[] = [];
  const cave: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const quad: Quad = (b, side, at, shade, deep) => {
    const { axis, sign, flip } = FACE[side];
    const [across, along] = AXES[side];
    const first = position.length / 3;
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const local: [number, number, number] = [0, 0, 0];
      local[across] = (s - 0.5) * b.size[across]!;
      local[along] = (t - 0.5) * b.size[along]!;
      local[axis] = deep ?? (sign * b.size[axis]!) / 2;
      v.set(...local).applyAxisAngle(up, b.turn);
      position.push(v.x + b.at[0], v.y + b.at[1], v.z + b.at[2]);
      const n: [number, number, number] = [0, 0, 0];
      n[axis] = sign;
      v.set(...n).applyAxisAngle(up, b.turn);
      normal.push(v.x, v.y, v.z);
      sheet.push(...at(s, t));
      cave.push(shade);
    }
    index.push(...(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((i) => i + first));
  };

  plan.boxes.forEach((b, i) => {
    if (b.ghost || (b.tag && without.includes(b.tag))) return;
    for (const side of b.sides) quad(b, side, (s, t) => sheetAt(plan, i, side, s, t), b.white);
    for (const side of b.dim) {
      const front = b.sides[0]!;
      const long = AXES[front][0] === AXES[side][0];
      quad(b, side, (s, t) => sheetAt(plan, i, front, long ? s : 0.5, long ? 0.5 : t), side === 'y' ? 0.4 : 0.56);
    }
  });
  more?.(quad);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('sheet', new THREE.Float32BufferAttribute(sheet, 2));
  g.setAttribute('cave', new THREE.Float32BufferAttribute(cave, 1));
  g.setIndex(index);
  return g;
}

/** Gives flat, level geometry its light, from the top or the bottom of one box in the plan. */
export function litBy(plan: Plan, i: number, side: 'y' | 'Y', shade: number, g: THREE.BufferGeometry): THREE.BufferGeometry {
  const { at, size } = plan.boxes[i]!;
  const p = g.attributes.position!;
  const lit: number[] = [];
  for (let k = 0; k < p.count; k++) lit.push(...sheetAt(plan, i, side, (p.getX(k) - at[0]) / size[0] + 0.5, (p.getZ(k) - at[2]) / size[2] + 0.5));
  g.setAttribute('sheet', new THREE.Float32BufferAttribute(lit, 2));
  g.setAttribute('cave', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(shade), 1));
  return g;
}

/** The top of a box on its own, for floors that want a material of their own. */
export function slab(plan: Plan, i: number): THREE.BufferGeometry {
  const { at, size, white } = plan.boxes[i]!;
  return litBy(plan, i, 'Y', white, new THREE.PlaneGeometry(size[0], size[2]).rotateX(-Math.PI / 2).translate(at[0], at[1] + size[1] / 2, at[2]));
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
