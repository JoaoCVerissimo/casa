import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Vec } from './plan.ts';

/** Shapes a cabinetmaker, an upholsterer and a brass founder would need. All in metres, standing on y = 0. */

/** Turned on a lathe: how far out it is at every height, from the foot up. */
export const turned = (profile: [out: number, up: number][], around = 12): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), around);

/** A round bar from one point to another. */
export function rod(from: Vec, to: Vec, r: number, around = 8, end = r, steps = 1): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const long = a.distanceTo(b);
  return new THREE.CylinderGeometry(end, r, long, around, steps)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** A bar bent through some points. */
export const bent = (points: Vec[], r: number, steps = 24, around = 8, closed = false): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), steps, r, around, closed);

/** Anything stuffed: a box with soft corners, its middle at the origin. */
export const cushion = (wide: number, high: number, deep: number, soft: number, steps = 3): THREE.BufferGeometry =>
  new RoundedBoxGeometry(wide, high, deep, steps, Math.min(soft, wide / 2.01, high / 2.01, deep / 2.01)) as THREE.BufferGeometry;

/** A flat outline, sawn out of a board. The board lies in x and y and is `deep` thick, half to each side. */
export function sawn(outline: [x: number, y: number][], deep: number, bevel = 0): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: deep - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -deep / 2 + bevel);
}

/** The same shape seen from the inside, for linings and hollows. */
export function inward(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const index = g.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  const n = g.attributes.normal!;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

export const ball = (r: number, around = 20, up = 14): THREE.BufferGeometry => new THREE.SphereGeometry(r, around, up);
export const ring = (r: number, thick: number, around = 40, section = 8): THREE.BufferGeometry => new THREE.TorusGeometry(r, thick, section, around);
