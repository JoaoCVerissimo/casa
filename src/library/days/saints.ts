import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { ball, rod, turned } from '../../casa/shapes';
import { dice } from '../../lib/dice';
import { probe } from '../stuff';
import { bunting } from './cake';
import { carnation } from './carnations';
import type { Copy, Party } from './party';
import { Blades, CLAY, CREAM, LEAF, painted, RED, spans, swag } from './shapes';

/**
 * A paper lantern, folded like the bellows of an accordion. The light is in the middle of it: what bulges towards the
 * visitor is the brightest, the folds are darker, and at the top and the bottom there is a lid.
 */
function lantern(): THREE.BufferGeometry {
  const [folds, tall] = [7, 0.36];
  const it = turned([[0, -tall], [0.05, -tall], ...Array.from({ length: folds * 2 + 1 }, (_, i): [number, number] => {
    const t = i / (folds * 2);
    return [(0.05 + 0.115 * Math.sin(Math.PI * t) ** 0.7) * (i % 2 ? 1 : 0.9), (t - 1) * (tall - 0.03) - 0.015];
  }), [0.05, 0], [0, 0]], 24);
  const { position, normal } = it.attributes as Record<string, THREE.BufferAttribute>;
  const tint = new Float32Array(position!.count * 3);
  for (let i = 0; i < position!.count; i++) {
    const [y, r] = [position!.getY(i), Math.hypot(position!.getX(i), position!.getZ(i))];
    const t = (y + 0.015) / (tall - 0.03) + 1;
    const lid = t <= 0.001 || t >= 0.999;
    const full = 0.05 + 0.115 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.7;
    const fold = Math.min(1, Math.max(0, (r / full - 0.9) / 0.1));
    const near = Math.max(0, normal!.getZ(i));
    tint.fill(lid ? 0.05 : (0.2 + 0.55 * near) * (0.5 + 0.5 * fold), i * 3, i * 3 + 3);
  }
  return it.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
}

export function set(party: Party): void {
  bunting(party, ['#c2362c', '#e2aa35', '#2f7a58', '#3a6ea5', '#d9692f', '#eadcb8'], 0.17, 0.3, 0.09);
  // One in the middle of every other string, and a light in each.
  const middles = spans(1).filter((_, i) => i % 2 === 0).map(([a, b]) => swag(a, b, 0.2, 3)[1]!.at).map(([x, y, z]): Vec => [x - (Math.abs(x) > 6.7 ? Math.sign(x) * 0.18 : 0), y - 0.05, z + (Math.abs(x) > 6.7 ? 0 : 0.18)]);
  const colours: [number, number, number][] = [[1.15, 0.2, 0.07], [1.15, 0.62, 0.12], [0.16, 0.62, 0.24]];
  colours.forEach((colour, k) => {
    const some = middles.filter((_, i) => i % 3 === k);
    party.bulbs(some, 1, colour, 0.9, lantern());
  });

  // The basil that whoever is in love gives away: never touch it with the nose, only with the hand.
  const at = party.table('left');
  const [x, y, z] = at;
  const random = dice(13);
  const lit = probe('perch lamp');
  const bush = new Blades();
  const leaves = party.small ? 260 : 420;
  for (let i = 0; i < leaves; i++) {
    const up = 1 - (i / leaves) * 1.5;
    const [a, r] = [i * 2.39996, Math.sqrt(Math.max(0, 1 - up * up))];
    const out = new THREE.Vector3(Math.cos(a) * r, up, Math.sin(a) * r).normalize();
    const way = new THREE.Vector3(random() - 0.5, random() * 0.6, random() - 0.5).addScaledVector(out, 0.5).normalize();
    bush.add(out.clone().multiplyScalar(0.092), way, 0.024, 0.017, out);
  }
  party.many(bush.shape(), LEAF, [{ at: [x, y + 0.2, z], tone: 1.1 }], lit, true);
  party.heap(lit, (lay) => {
    lay(turned([[0, 0], [0.05, 0], [0.054, 0.006], [0.07, 0.095], [0.078, 0.098], [0.08, 0.122], [0.07, 0.122], [0.064, 0.1], [0, 0.1]], 28), CLAY, at);
    lay(ball(0.092, 18, 12), LEAF, [x, y + 0.2, z], { tone: 0.45 });
    // A paper carnation, and a small flag for the verse.
    lay(rod([0, 0, 0], [0.03, 0.16, 0.02], 0.002, 5), LEAF, [x + 0.02, y + 0.24, z]);
    lay(rod([0, 0, 0], [-0.045, 0.17, 0.02], 0.002, 5), 'crate', [x - 0.02, y + 0.24, z]);
    lay(new THREE.BoxGeometry(0.085, 0.055, 0.0015).translate(-0.043, 0, 0), CREAM, [x - 0.062, y + 0.383, z + 0.02], { turn: 0.25 });
  });
  const flower: Copy = { at: [x + 0.05, y + 0.4, z + 0.02], turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.7), size: 0.075 };
  party.many(carnation(), painted(RED.colour), [flower], lit, true);
  party.shades([[at, 0.26]]);
}
