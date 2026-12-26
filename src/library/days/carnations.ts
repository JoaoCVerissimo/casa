import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { bent, turned } from '../../casa/shapes';
import { dice } from '../../lib/dice';
import { probe } from '../stuff';
import type { Copy, Party } from './party';
import { Blades, CREAM, LEAF, RED, spans } from './shapes';

/** A carnation, one metre across, looking up: many ragged petals on top of each other. */
export function carnation(): THREE.BufferGeometry {
  const random = dice(25);
  const it = new Blades();
  for (let ring = 0; ring < 5; ring++) {
    const many = 16 - ring * 2;
    for (let i = 0; i < many; i++) {
      const a = ((i + (ring % 2) / 2) / many) * Math.PI * 2 + random() * 0.2;
      const rise = 0.1 + ring * 0.3 + random() * 0.12;
      const way = new THREE.Vector3(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise));
      const up = new THREE.Vector3(-Math.cos(a) * Math.sin(rise), Math.cos(rise), -Math.sin(a) * Math.sin(rise));
      const from = new THREE.Vector3(0, ring * 0.02, 0);
      const side = new THREE.Vector3().crossVectors(way, up);
      // Petals get wider to the outside, so each of them is three triangles that stand on their tips.
      for (const k of [-1, 0, 1]) {
        const end = from.clone().addScaledVector(way, 0.5 - ring * 0.035 - Math.abs(k) * 0.03).addScaledVector(side, k * 0.085);
        it.add(end, from.clone().sub(end).normalize(), end.distanceTo(from), 0.1, up.clone().addScaledVector(way, 0.4).addScaledVector(side, k * 0.3).normalize());
      }
    }
  }
  return it.shape();
}

const UP = new THREE.Vector3(0, 1, 0);
export function set(party: Party): void {
  const at = party.table('left');
  const [x, y, z] = at;
  const random = dice(1974);
  const lit = probe('perch lamp');
  const flowers: Copy[] = [];
  const reds = ['#b3161b', '#a31217', '#c3231f'];
  party.heap(lit, (lay) => {
    lay(turned([[0, 0], [0.05, 0], [0.062, 0.02], [0.07, 0.07], [0.05, 0.13], [0.036, 0.155], [0.045, 0.175], [0.038, 0.172], [0, 0.14]], 28), CREAM, at);
    for (let i = 0; i < 17; i++) {
      const [a, r] = [i * 2.39996, 0.038 * Math.sqrt(i + 0.3)];
      const top: Vec = [Math.cos(a) * r, 0.4 - r * 0.75 + random() * 0.03, Math.sin(a) * r];
      const from: Vec = [Math.cos(a) * 0.02, 0.15, Math.sin(a) * 0.02];
      lay(bent([from, [top[0] * 0.55, 0.28, top[2] * 0.55], top], 0.0024, 7, 5), LEAF, at);
      flowers.push({ at: [x + top[0], y + top[1], z + top[2]], turn: new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(top[0] * 2.4, 0.3, top[2] * 2.4 + 0.05).normalize()), size: 0.078, colour: reds[i % 3]! });
    }
  });
  party.many(carnation(), RED, flowers, lit, true);
  party.shades([[at, 0.26]]);

  // And a few at every post of the gallery.
  party.takes.add('rails');
  const posts = new Map(spans(1).flat().map((p) => [p.map((v) => v.toFixed(1)).join(), p]));
  const [bunch, stems]: [Copy[], Copy[]] = [[], []];
  for (const [px, py, pz] of posts.values()) {
    const side = Math.abs(px) > 6.7 ? -Math.sign(px) : 0;
    for (let i = 0; i < 5; i++) {
      const [across, up] = [(i - 2) * 0.055 + (random() - 0.5) * 0.03, 0.02 - Math.abs(i - 2) * 0.035 + random() * 0.05];
      const spot: Vec = side ? [px + side * 0.07, py + up, pz + across] : [px + across, py + up, pz + 0.07];
      const out = new THREE.Vector3(side || across * 4, 0.7, side ? across * 4 : 1).normalize();
      bunch.push({ at: spot, turn: new THREE.Quaternion().setFromUnitVectors(UP, out), size: 0.13, colour: reds[i % 3]! });
      stems.push({ at: spot, turn: new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(side * 0.12 - (side ? 0 : across * 3), -1, side ? -across * 3 : 0.12).normalize()), size: 0.34 });
    }
  }
  party.many(carnation(), RED, bunch, undefined, true);
  const stem = new Blades();
  for (const k of [-0.5, 0, 0.5]) stem.add(new THREE.Vector3(), new THREE.Vector3(k * 0.3, 1, 0).normalize(), 1 - Math.abs(k) * 0.4, 0.06, new THREE.Vector3(0, 0, 1));
  party.many(stem.shape(), LEAF, stems, undefined, true);
}
