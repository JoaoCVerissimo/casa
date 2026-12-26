import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { ball, moved, ring, turned } from '../../casa/shapes';
import type { Skin } from '../../casa/skins';
import { dice } from '../../lib/dice';
import { probe } from '../stuff';
import type { Lay, Party } from './party';
import { CLAY, GLASS, painted } from './shapes';

const SHELL: Skin = { colour: '#5a2e17', grain: 'straight', depth: 0.3, gloss: 0.6 };
const NEWS: Skin = { colour: '#d9ccab', grain: 'mottled', depth: 0.3, gloss: 0 };

/** A chestnut on its side, pale where it sat in its burr, and with the cut that keeps it from bursting. */
function chestnut(lay: Lay, at: Vec, size: number, random: () => number): void {
  const [a, b, c] = [random() * 6.3, (random() - 0.5) * 1.4, random() * 6.3];
  const put = (g: THREE.BufferGeometry, skin: Skin) => lay(g.scale(size, size, size * 0.86).rotateX(b).rotateZ(1.2 + b * 0.5).rotateY(c), skin, at, { turn: a, along: 0 });
  put(turned([[0.42, -0.3], [0.5, -0.12], [0.5, 0.1], [0.4, 0.3], [0.2, 0.45], [0.05, 0.54], [0, 0.6]], 14), SHELL);
  put(turned([[0, -0.38], [0.24, -0.37], [0.42, -0.3]], 14), painted('#a98457', 0.1));
  put(ball(0.1, 8, 5).scale(2.1, 0.5, 0.6).translate(0, 0.08, 0.44), painted('#e2c88f', 0.05));
}

export function set(party: Party): void {
  const at = party.table('middle');
  const [x, y, z] = at;
  const random = dice(11);
  const lit = probe('lamp');
  // The pot they are roasted in has holes in it, and stands on a dish.
  party.heap(lit, (lay) => {
    lay(turned([[0, 0], [0.12, 0], [0.165, 0.016], [0.17, 0.024], [0.12, 0.012], [0, 0.012]], 36), CLAY, at);
    lay(turned([[0.075, 0.012], [0.085, 0.02], [0.118, 0.07], [0.13, 0.12], [0.137, 0.128], [0.128, 0.134], [0.118, 0.12], [0.1, 0.07], [0, 0.06]], 36), CLAY, at);
    lay(ring(0.123, 0.004, 36, 6).rotateX(Math.PI / 2), CLAY, [x, y + 0.092, z], { tone: 0.8 });
    for (const s of [-1, 1]) lay(ring(0.026, 0.0075, 18, 6).scale(1, 1, 1.3), CLAY, [x + s * 0.148, y + 0.105, z]);
    for (let i = 0; i < 26; i++) {
      const [a, r] = [i * 2.39996, 0.0205 * Math.sqrt(i)];
      chestnut(lay, [x + Math.cos(a) * r, y + 0.142 - r * 0.38 + random() * 0.008, z + Math.sin(a) * r], 0.036, random);
    }
  });
  const holes: Vec[] = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2;
    return [x + Math.sin(a) * 0.112, y + 0.055, z + Math.cos(a) * 0.112];
  });
  party.bulbs(holes, 0.0075, [1.5, 0.42, 0.08], 0.07);

  // Two paper bags, the way they are sold in the street, and a glass of new wine.
  const [a, b, c] = party.table('right');
  const bags: [at: Vec, turn: number][] = [[[a - 0.03, b, c + 0.17], 0.5], [[a + 0.09, b, c + 0.05], -0.35]];
  const glass: Vec = [a - 0.02, b, c - 0.12];
  party.heap(lit, (lay) => {
    for (const [spot, turn] of bags) {
      // It lies on its side, open towards the visitor.
      const cone = new THREE.CylinderGeometry(0.052, 0.006, 0.2, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0.048, 0).rotateX(0.16);
      const inside = new THREE.CylinderGeometry(0.05, 0.005, 0.198, 20, 1, true).scale(-1, 1, 1).rotateX(Math.PI / 2).translate(0, 0.048, 0).rotateX(0.16);
      lay(cone, NEWS, spot, { turn });
      lay(inside, NEWS, spot, { turn, tone: 0.6 });
      for (let i = 0; i < 8; i++) {
        const [u, v] = [(random() - 0.5) * 0.06, random() * 0.045];
        const far = 0.07 + (i % 3) * 0.028 + (i > 5 ? 0.05 : 0);
        chestnut(lay, [spot[0] + Math.cos(turn) * u + Math.sin(turn) * far, b + 0.016 + (i > 5 ? 0 : v), spot[2] - Math.sin(turn) * u + Math.cos(turn) * far], 0.034, random);
      }
    }
    lay(turned([[0, 0.012], [0.026, 0.013], [0.029, 0.062], [0, 0.063]], 20), painted('#8a3f12', 0.6), glass);
  });
  party.clear(moved(turned([[0.027, 0], [0.028, 0.01], [0.034, 0.088], [0.032, 0.09]], 22), glass), GLASS, lit, 0.32);
  party.shades([[at, 0.46], ...bags.map(([spot]): [Vec, number] => [spot, 0.24]), [glass, 0.12]]);
}
