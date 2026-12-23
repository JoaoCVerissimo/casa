import * as THREE from 'three';
import type { Plan, Vec } from './plan.ts';
import { cushion, turned } from './shapes.ts';
import type { Skin, SkinName } from './skins.ts';

/** Furniture that stands in more than one room. */

/** Goes from the middle of a piece of furniture to a point on it. At 0 it faces the visitor. */
export const from = ({ x, z, turn }: { x: number; z: number; turn: number }) => (dx: number, y: number, dz: number): Vec =>
  [x + dx * Math.cos(turn) + dz * Math.sin(turn), y, z - dx * Math.sin(turn) + dz * Math.cos(turn)];

/** An armchair, for whoever stays longer. */
export function armchair(plan: Plan, where: { x: number; z: number; turn: number }, skin: Skin | SkinName): void {
  const { x, z, turn } = where;
  const at = from(where);
  const put = (shape: THREE.BufferGeometry, dx: number, y: number, dz: number) => plan.piece(shape, at(dx, y, dz), { skin, turn });
  put(cushion(0.74, 0.2, 0.72, 0.05, 4), 0, 0.24, 0.02);
  put(cushion(0.54, 0.16, 0.6, 0.06, 4), 0, 0.4, 0.07);
  for (const side of [-1, 1]) {
    put(cushion(0.13, 0.42, 0.72, 0.05, 4), side * 0.335, 0.37, 0.02);
    put(new THREE.CylinderGeometry(0.095, 0.095, 0.74, 18, 6).rotateX(Math.PI / 2), side * 0.355, 0.6, 0.03);
  }
  put(cushion(0.72, 0.62, 0.17, 0.07, 5).rotateX(-0.12), 0, 0.68, -0.31);
  put(new THREE.CylinderGeometry(0.085, 0.085, 0.76, 18, 6).rotateZ(Math.PI / 2), 0, 0.98, -0.375);
  for (const dx of [-0.31, 0.31]) for (const dz of [-0.28, 0.31]) plan.piece(turned([[0.016, 0], [0.03, 0.03], [0.034, 0.1], [0.028, 0.14]], 10), at(dx, 0, dz));
  plan.part(x, z, turn, [0, 0.36, 0.02], [0.66, 0.36, 0.62], { sides: '', ghost: true });
  plan.part(x, z, turn, [0, 0.66, -0.32], [0.6, 0.6, 0.1], { sides: '', ghost: true });
}
