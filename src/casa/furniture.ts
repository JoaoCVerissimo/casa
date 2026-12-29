import * as THREE from 'three';
import type { Plan, Vec } from './plan.ts';
import { ball, bent, cushion, turned, tufted } from './shapes.ts';
import type { Skin, SkinName } from './skins.ts';
import { dice } from '../lib/dice.ts';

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

/** A sofa with buttons in its back and rolls all around, for whoever waits for their money. */
export function chesterfield(plan: Plan, where: { x: number; z: number; turn: number }, skin: Skin | SkinName, wide = 2.05): void {
  const { x, z, turn } = where;
  const at = from(where);
  const put = (shape: THREE.BufferGeometry, dx: number, y: number, dz: number, more: { skin?: Skin | SkinName; along?: 0 | 1 | 2 } = {}) => plan.piece(shape, at(dx, y, dz), { skin, turn, ...more });
  const half = wide / 2;
  const inner = wide - 0.42;
  put(cushion(wide - 0.06, 0.2, 0.8, 0.04, 3), 0, 0.25, 0, { along: 0 });
  // Three cushions to sit on.
  for (const k of [-1, 0, 1]) put(cushion(inner / 3 - 0.006, 0.15, 0.62, 0.05, 4), (k * inner) / 3, 0.42, 0.09, { along: 0 });
  put(tufted(inner, 0.32, 0.055, 9), 0, 0.56, -0.24);
  put(cushion(inner + 0.2, 0.36, 0.16, 0.04, 2), 0, 0.53, -0.335, { along: 0 });
  // The roll on top of the back goes on around the arms.
  put(new THREE.CylinderGeometry(0.095, 0.095, wide - 0.1, 20, 14).rotateZ(Math.PI / 2), 0, 0.755, -0.335, { along: 0 });
  for (const s of [-1, 1]) {
    put(tufted(0.66, 0.28, 0.045, 4).rotateY((-s * Math.PI) / 2), s * (half - 0.2), 0.57, 0.07);
    put(cushion(0.17, 0.5, 0.76, 0.03, 2), s * (half - 0.115), 0.46, 0.01, { along: 2 });
    put(new THREE.CylinderGeometry(0.095, 0.095, 0.8, 20, 8).rotateX(Math.PI / 2), s * (half - 0.105), 0.755, 0.0, { along: 2 });
    // The front of an arm, with a button in the middle of the roll and a row of nails around it.
    put(turned([[0.098, 0], [0.094, 0.008], [0.07, 0.013], [0.02, 0.01], [0, 0.008]], 22).rotateX(Math.PI / 2), s * (half - 0.105), 0.755, 0.4);
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (-0.18 + (i / 10) * 1.36);
      put(ball(0.0075, 6, 4), s * (half - 0.105) + Math.cos(a) * 0.082, 0.755 + Math.sin(a) * 0.082, 0.408, { skin: 'brass' });
    }
    plan.part(x, z, turn, [s * (half - 0.11), 0.5, 0.0], [0.16, 0.6, 0.74], { sides: '', ghost: true });
    for (const dz of [-0.33, 0.33]) plan.piece(turned([[0.018, 0], [0.034, 0.03], [0.04, 0.08], [0.03, 0.12], [0.034, 0.16]], 12), at(s * (half - 0.14), 0, dz));
  }
  plan.part(x, z, turn, [0, 0.33, 0.03], [wide - 0.4, 0.3, 0.68], { sides: '', ghost: true });
  plan.part(x, z, turn, [0, 0.55, -0.34], [wide - 0.2, 0.5, 0.12], { sides: '', ghost: true });
}

/** The foot of a reading lamp, out of brass. Its glass can shine, so that is not part of the plan: see `lamp.ts`. */
export function deskLamp(plan: Plan, at: Vec): void {
  const [x, y, z] = at;
  plan.piece(turned([[0.1, 0], [0.102, 0.012], [0.088, 0.024], [0.03, 0.034], [0.018, 0.05], [0.013, 0.1], [0.02, 0.13], [0.012, 0.16], [0.011, 0.27]], 24), at, { skin: 'brass' });
  plan.piece(bent([[0, 0.26, 0], [0, 0.35, -0.02], [0, 0.42, 0.01], [0, 0.445, 0.03]], 0.008, 14, 8), at, { skin: 'brass' });
  for (const side of [-1, 1]) plan.piece(ball(0.011, 10, 8), [x + side * 0.155, y + 0.38, z + 0.03], { skin: 'brass' });
}

/** A palm in a pot. Every hotel and every bank had them, a hundred years ago. */
export function palm(plan: Plan, [x, y, z]: Vec, high: number, seed: number, pot: Skin | SkinName, leaf: Skin): void {
  const random = dice(seed);
  plan.piece(turned([[0.12, 0], [0.128, 0.012], [0.12, 0.03], [0.15, 0.1], [0.19, 0.2], [0.205, 0.29], [0.2, 0.33], [0.216, 0.35], [0.216, 0.375], [0.196, 0.378], [0.186, 0.34], [0.0, 0.335]], 28), [x, y, z], { skin: pot });
  plan.piece(turned([[0.0, 0.338], [0.18, 0.338], [0.184, 0.334]].reverse() as [number, number][], 16), [x, y, z], { skin: 'dark' });
  const many = 10;
  for (let i = 0; i < many; i++) {
    const a = i * 2.39996 + random() * 0.4;
    const old = i / many;
    // The youngest leaves stand up straight, and the oldest hang over the edge.
    const [reach, up] = [(0.2 + old * 0.62) * high * 0.52, high * (1 - old * 0.42)];
    const stalk = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.03, 0.33, Math.sin(a) * 0.03),
      new THREE.Vector3(Math.cos(a) * reach * 0.22, 0.33 + (up - 0.33) * 0.62, Math.sin(a) * reach * 0.22),
      new THREE.Vector3(Math.cos(a) * reach * 0.62, up, Math.sin(a) * reach * 0.62),
      new THREE.Vector3(Math.cos(a) * reach * 1.12, up - 0.1 - old * 0.34, Math.sin(a) * reach * 1.12),
    ]);
    plan.piece(new THREE.TubeGeometry(stalk, 12, 0.006, 5), [x, y, z], { skin: leaf });
    // Narrow leaflets to both sides, longest in the middle. Each is a strip that bends down.
    const [position, index]: [number[], number[]] = [[], []];
    const pairs = 13;
    for (let k = 0; k < pairs; k++) {
      const t = 0.42 + (k / (pairs - 1)) * 0.57;
      const from = stalk.getPointAt(t);
      const way = stalk.getTangentAt(t);
      const aside = new THREE.Vector3().crossVectors(way, new THREE.Vector3(0, 1, 0)).normalize();
      const long = (0.13 + 0.22 * Math.sin(Math.min(1, (k + 2) / pairs) * Math.PI) ** 0.7) * high * 0.42;
      for (const s of [-1, 1]) {
        const out = aside.clone().multiplyScalar(s).addScaledVector(way, 0.75).normalize();
        const first = position.length / 3;
        for (let j = 0; j <= 3; j++) {
          const u = j / 3;
          const p = from.clone().addScaledVector(out, long * u);
          p.y -= long * (0.1 * u + (0.42 + old * 0.25) * u ** 2);
          const w = 0.013 * Math.sin(Math.min(1, u * 0.9 + 0.16) * Math.PI) ** 0.6 * (j === 3 ? 0.1 : 1);
          for (const e of [-1, 1]) position.push(p.x + way.x * w * e, p.y + way.y * w * e, p.z + way.z * w * e);
          if (j) index.push(first + j * 2 - 2, first + j * 2 - 1, first + j * 2, first + j * 2 - 1, first + j * 2 + 1, first + j * 2);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    // Seen from above and from below.
    const many2 = position.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...position, ...position]), 3));
    g.setIndex([...index, ...index.map((_, n) => many2 + index[n - (n % 3) + 2 - (n % 3)]!)]);
    g.computeVertexNormals();
    plan.piece(g, [x, y, z], { skin: leaf });
  }
  plan.box([x - 0.13, y, z - 0.13], [x + 0.13, y + 0.34, z + 0.13], { sides: '', ghost: true, skin: pot });
}
