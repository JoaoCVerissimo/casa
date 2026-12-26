import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { bent, cushion } from '../../casa/shapes';
import type { Skin } from '../../casa/skins';
import { dice } from '../../lib/dice';
import { GALLERY, HALL, LANDING, LEVEL } from '../plan';
import type { Copy } from './party';

/** What more than one special day needs. All in metres. */

const paint = (colour: string, gloss = 0.05): Skin => ({ colour, grain: 'mottled', depth: 0.06, gloss });
export const FIR: Skin = { colour: '#3c5c34', grain: 'leather', depth: 0.3, gloss: 0 };
export const LEAF: Skin = { colour: '#4a7038', grain: 'leather', depth: 0.3, gloss: 0.1 };
export const RED = paint('#a01f1c', 0.3);
export const GREEN = paint('#23492f', 0.3);
export const NAVY = paint('#22335a', 0.3);
export const CREAM = paint('#eadcb8', 0.1);
export const GOLD: Skin = { colour: '#d8a94a', grain: 'mottled', depth: 0.06, gloss: 0.8, metal: true };
export const GLASS: Skin = { colour: '#dfe6df', grain: 'mottled', depth: 0, gloss: 0.95 };
export const CLAY: Skin = { colour: '#a3532f', grain: 'mottled', depth: 0.25, gloss: 0.12 };
export const painted = paint;

/** Leaves of all kinds: narrow triangles, each with three corners of its own. */
export class Blades {
  private position: number[] = [];
  private normal: number[] = [];

  /** From a place, in some direction, so long and so wide. It is lit as if it faced `to`. */
  add(from: THREE.Vector3, way: THREE.Vector3, long: number, wide: number, to: THREE.Vector3): void {
    const side = new THREE.Vector3().crossVectors(way, to).normalize().multiplyScalar(wide / 2);
    const tip = from.clone().addScaledVector(way, long);
    for (const p of [from.clone().sub(side), from.clone().add(side), tip]) {
      this.position.push(p.x, p.y, p.z);
      this.normal.push(to.x, to.y, to.z);
    }
  }

  shape(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.normal), 3));
    return g;
  }
}

/** A twig of fir, one metre long along x, with needles all around it and as many smaller twigs to both sides as somebody wants. */
export function twig(needles: number, twigs = 0, long = 0.1, wide = 0.022, seed = 3): THREE.BufferGeometry {
  const random = dice(seed);
  const it = new Blades();
  const grow = (from: THREE.Vector3, way: THREE.Vector3, far: number, many: number, size: number) => {
    const aside = new THREE.Vector3(-way.z, 0, way.x).normalize();
    for (let i = 0; i < many; i++) {
      const t = (i + random() * 0.7) / many;
      const p = from.clone().addScaledVector(way, far * t);
      // It hangs down a little the further out it gets.
      p.y -= 0.12 * (p.x * p.x);
      const round = random() * Math.PI * 1.5 - Math.PI * 0.25;
      const out = aside.clone().multiplyScalar(Math.cos(round)).setY(Math.sin(round));
      it.add(p, out.clone().multiplyScalar(0.75).addScaledVector(way, 0.8).normalize(), size * (0.75 + random() * 0.5), wide, out.clone().setY(out.y + 0.8).normalize());
    }
  };
  const along = new THREE.Vector3(1, 0, 0);
  grow(new THREE.Vector3(), along, 0.96, needles, long);
  for (let k = 0; k < twigs; k++) {
    const t = 0.14 + (k / twigs) * 0.78;
    const far = 0.42 * (1 - t * 0.78);
    for (const s of [-1, 1]) grow(new THREE.Vector3(t, 0, 0), new THREE.Vector3(0.62, 0, s * 0.78).normalize(), far, Math.ceil(needles * far * 0.8), long * 0.85);
  }
  return it.shape();
}

/** A bow of ribbon, its knot at the origin, facing z. */
export function bow(size: number): THREE.BufferGeometry[] {
  const flat = (points: Vec[]) => bent(points.map(([x, y, z]): Vec => [x * size, y * size, z * size / 3.2]), size * 0.05, 14, 6).scale(1, 1, 3.2);
  return [
    ...[-1, 1].flatMap((s) => [
      flat([[0, 0, 0], [s * 0.3, 0.26, 0.1], [s * 0.56, 0.2, 0.1], [s * 0.5, -0.02, 0.06], [s * 0.2, -0.03, 0.05], [0, 0, 0]]),
      flat([[0, 0, 0], [s * 0.12, -0.2, 0.06], [s * 0.2, -0.42, 0.03], [s * 0.33, -0.62, 0.05]]),
    ]),
    cushion(size * 0.16, size * 0.16, size * 0.2, size * 0.05, 2).translate(0, 0, size * 0.06),
  ];
}

/** Something that hangs between two places, `sag` lower in the middle: so many points on it, and the way it goes there. */
export function swag(a: Vec, b: Vec, sag: number, many: number): { at: Vec; way: THREE.Vector3 }[] {
  const on = (t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  return Array.from({ length: many }, (_, i) => {
    const t = (i + 0.5) / many;
    return { at: on(t), way: new THREE.Vector3(...on(t + 0.01)).sub(new THREE.Vector3(...on(t - 0.01))).normalize() };
  });
}

/** The front of the railings, from post to post: along the first gallery, except where the name of the place hangs and where the stairs arrive, and in the north of the second one. */
export function spans(level: 1 | 2, sides = true): [from: Vec, to: Vec][] {
  const y = level * LEVEL + GALLERY.edge - 0.03;
  const [west, east, north] = [HALL.west + GALLERY.deep + 0.03, HALL.east - GALLERY.deep - 0.03, HALL.north + GALLERY.deep + 0.03];
  const middle = level === 1 ? 1.6 : 0.7;
  const all: [Vec, Vec][] = [];
  for (const s of [-1, 1]) for (const [a, b] of [[middle, 3.2], [3.2, 4.8], [4.8, 6.66]] as const) all.push([[s * a, y, north], [s * b, y, north]]);
  if (!sides) return all;
  const step = 1.65;
  for (let z = north + 0.05; z < 4; z += step) {
    all.push([[east, y, z], [east, y, z + step]]);
    if (z > LANDING.south || z + step < LANDING.north) all.push([[west, y, z], [west, y, z + step]]);
  }
  return all;
}

const X = new THREE.Vector3(1, 0, 0);
const roll = new THREE.Quaternion();
/** Turned so that x points somewhere, and then around itself. */
export const facing = (way: THREE.Vector3, around = 0): THREE.Quaternion => new THREE.Quaternion().setFromUnitVectors(X, way).multiply(roll.setFromAxisAngle(X, around));

/** Twigs of fir along something that hangs. They stick out to all sides, and forwards along it. */
export function greenery(all: { at: Vec; way: THREE.Vector3 }[], size: number, seed: number): Copy[] {
  const random = dice(seed);
  return all.map(({ at, way }) => {
    const out = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).addScaledVector(way, 0.9).normalize();
    return { at, turn: facing(out, random() * 6), size: size * (0.8 + random() * 0.4), tone: 0.72 + random() * 0.5 };
  });
}
