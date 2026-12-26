import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { ball, bent, rod, turned } from '../../casa/shapes';
import { together } from '../../casa/shell';
import { probe } from '../stuff';
import type { Party } from './party';
import { CREAM, GOLD, GREEN, NAVY, painted, RED, spans, swag } from './shapes';

/** Pennants on a string, from post to post: how wide and long each is, and their colours in turn. `cut` is where the sides come in, for something else than a triangle. */
export function bunting(party: Party, colours: string[], wide: number, long: number, cut = 0): void {
  party.takes.add('rails');
  const all = spans(1);
  const lines = all.map(([a, b]) => swag(a, b, 0.2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (wide * 1.12))));
  const half = wide / 2;
  const shape = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-half, 0), ...(cut ? [new THREE.Vector2(-half, -long), new THREE.Vector2(0, -long + cut), new THREE.Vector2(half, -long)] : [new THREE.Vector2(0, -long)]), new THREE.Vector2(half, 0)]));
  // Along the sides they hang the other way around.
  const quarter = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const flags = lines.flatMap((line, i) => line.map(({ at: [x, y, z] }, k) => {
    const side = all[i]![0][0] === all[i]![1][0];
    return { at: [x - (side ? Math.sign(x) * 0.05 : 0), y, z + (side ? 0 : 0.05)] as Vec, turn: side ? quarter : undefined, colour: colours[(i * 2 + k) % colours.length]! };
  }));
  party.many(shape, painted(colours[0]!), flags, undefined, true);
}

/** A cake, with as many candles as fit. They do not mean anything. */
export function set(party: Party): void {
  const at = party.table('middle');
  const [x, y, z] = at;
  const candles = Array.from({ length: 5 }, (_, i): Vec => {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    return [x + Math.cos(a) * 0.075, y + 0.155, z + Math.sin(a) * 0.075];
  });
  party.heap(probe('lamp'), (lay) => {
    lay(turned([[0, 0], [0.07, 0], [0.05, 0.012], [0.02, 0.03], [0.02, 0.04], [0.17, 0.046], [0.172, 0.052], [0, 0.052]], 36), GOLD, at);
    lay(turned([[0.135, 0.052], [0.137, 0.06], [0.137, 0.142], [0.128, 0.154], [0, 0.156]], 40), CREAM, at);
    lay(turned([[0.1375, 0.09], [0.1385, 0.092], [0.1385, 0.1], [0.1375, 0.102]], 40), painted('#8a3a2a', 0.2), at);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      lay(ball(0.016, 10, 7).scale(1, 0.8, 1), CREAM, [x + c * 0.113, y + 0.158, z + s * 0.113]);
      if (i % 2) lay(ball(0.011, 10, 7), painted('#b3161b', 0.7), [x + c * 0.113, y + 0.175, z + s * 0.113]);
      lay(ball(0.013, 8, 6).scale(1, 0.8, 1), CREAM, [x + c * 0.139, y + 0.06, z + s * 0.139]);
    }
    candles.forEach((c, i) => lay(rod([0, 0, 0], [0, 0.07, 0], 0.0042, 8), i % 2 ? RED : NAVY, c));
  });
  party.shades([[at, 0.46]]);
  const flame = () => turned([[0, 0], [0.0045, 0.005], [0.0055, 0.011], [0.003, 0.02], [0, 0.029]], 10);
  party.shining(together(candles.map(([a, b, c]) => flame().translate(a, b + 0.073, c)), [['position', 3]]), [2.2, 1.35, 0.5], 1, 1.3);
  party.bulbs(candles.map(([a, b, c]): Vec => [a, b + 0.082, c]), 0.002, [1.5, 0.95, 0.4], 0.2);

  bunting(party, ['#a01f1c', '#eadcb8', '#23492f', '#d09a35', '#22335a'], 0.24, 0.3);

  // Balloons, on a string each.
  const [px, , pz] = party.floor(party.narrow ? -1.75 : -3.35, party.narrow ? 1.2 : -3, 0.15);
  party.heap(party.low(px, pz), (lay) => {
    lay(turned([[0, 0], [0.07, 0], [0.075, 0.03], [0.05, 0.075], [0, 0.08]], 20), 'brass', [px, 0, pz]);
    for (const [dx, h, dz, skin] of [[-0.2, 1.52, 0.02, RED], [0.17, 1.66, -0.06, GOLD], [0.0, 1.98, 0.03, GREEN]] as const) {
      lay(bent([[0, 0.07, 0], [dx * 0.35, h * 0.45, dz], [dx, h - 0.2, dz]], 0.0018, 14, 4), CREAM, [px, 0, pz]);
      const colour = skin === GOLD ? painted('#d09a35', 0.7) : { ...skin, gloss: 0.7 };
      lay(turned([[0, 0], [0.012, 0], [0.008, 0.014], [0.03, 0.04], [0.09, 0.11], [0.135, 0.2], [0.14, 0.26], [0.115, 0.33], [0.065, 0.375], [0, 0.39]], 24), colour, [px + dx, h - 0.2, pz + dz]);
    }
  });
  party.shades([[[px, 0, pz], 0.5]]);
}
