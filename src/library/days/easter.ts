import type * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { bent, ring, turned } from '../../casa/shapes';
import type { Skin } from '../../casa/skins';
import { dice } from '../../lib/dice';
import { LANDING, LEVEL, STEPS, TREAD } from '../plan';
import { probe } from '../stuff';
import type { Lay, Party } from './party';
import { bow, painted, RED } from './shapes';

const COLOURS = ['#b5322b', '#e3b23f', '#3f7d56', '#4a78a8', '#e9dcc0', '#c96f3a'];
const STRAW: Skin = { colour: '#b98f4e', grain: 'straight', depth: 0.8, gloss: 0.05 };

/** An egg that lies on its side or stands up, painted in stripes. It is as high as `size`. */
function egg(lay: Lay, at: Vec, size: number, seed: number, lean = 0, turn = 0): void {
  const random = dice(seed);
  const profile = (t: number): [number, number] => {
    const a = t * Math.PI;
    return [Math.sin(a) * (0.37 + 0.05 * Math.cos(a)) * size, (0.5 - Math.cos(a) * 0.5) * size];
  };
  const [first, second] = [COLOURS[Math.floor(random() * 6)]!, COLOURS[Math.floor(random() * 6)]!];
  const stops = [0, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 1];
  for (let k = 0; k < stops.length - 1; k++) {
    const [a, b] = [stops[k]!, stops[k + 1]!];
    const steps = Math.ceil((b - a) * 16);
    const part: THREE.BufferGeometry = turned(Array.from({ length: steps + 1 }, (_, i) => profile(a + ((b - a) * i) / steps)), 18);
    if (lean) part.translate(0, -size / 2, 0).rotateZ(lean).translate(0, size * (0.5 - 0.1 * Math.abs(Math.sin(lean))), 0);
    lay(part, painted(k % 2 ? second : first, 0.45), at, { turn });
  }
}

export function set(party: Party): void {
  const at = party.table('middle');
  const [x, y, z] = at;
  party.heap(probe('lamp'), (lay) => {
    lay(turned([[0, 0], [0.1, 0], [0.108, 0.008], [0.128, 0.05], [0.142, 0.085], [0.13, 0.085], [0.116, 0.05], [0, 0.045]], 30), STRAW, at);
    for (const [h, r] of [[0.02, 0.114], [0.04, 0.125], [0.06, 0.134], [0.085, 0.141]] as const) lay(ring(r, 0.007, 36, 6).rotateX(Math.PI / 2), STRAW, [x, y + h, z]);
    lay(bent([[-0.136, 0.08, 0], [-0.115, 0.2, 0], [0, 0.265, 0], [0.115, 0.2, 0], [0.136, 0.08, 0]], 0.008, 26, 7), STRAW, at);
    lay(bow(0.13), RED, [x, y + 0.262, z + 0.012]);
    for (let i = 0; i < 9; i++) {
      const [a, r] = [i * 2.39996, 0.032 * Math.sqrt(i)];
      egg(lay, [x + Math.cos(a) * r, y + 0.074 - r * 0.2, z + Math.sin(a) * r], 0.075, 30 + i, 0.5 + (i % 4) * 0.5, a);
    }
  });
  party.shades([[at, 0.42]]);

  // The others are hidden, though not very well: on the stairs, by the globe, next to the armchair, and in front of the rug.
  const step = 4;
  const hidden: [at: Vec, size: number, lean: number][] = [
    [party.floor(-3.75, -5.75, 0.1), 0.17, 0], [party.floor(2.75, -4.85, 0.1), 0.17, 1.4], [party.floor(party.narrow ? -1.7 : -3.1, party.narrow ? 1.2 : 0.9, 0.12), 0.18, 0],
    [party.floor(party.narrow ? 1.4 : 5.6, party.narrow ? 1.5 : -0.4, 0.12), 0.18, 1.3], [[-5.92, ((step + 1) * LEVEL) / STEPS + 0.01, LANDING.south + (STEPS - step - 0.45) * TREAD], 0.15, 0],
  ];
  for (const [i, [spot, size, lean]] of hidden.entries()) party.heap(party.low(spot[0], spot[2]), (lay) => egg(lay, spot, size, 60 + i, lean, i));
  party.shades(hidden.map(([spot, size]) => [spot, size * 1.5]));
}
