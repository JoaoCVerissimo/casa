import type { Vec } from '../../casa/plan';
import { ball, moved, turned } from '../../casa/shapes';
import { together } from '../../casa/shell';
import { dice } from '../../lib/dice';
import { probe } from '../stuff';
import type { Party } from './party';
import { CREAM, GLASS, GOLD, painted } from './shapes';

/** What there is to wait for midnight with: a bottle, two glasses, and a raisin for every stroke of the clock. */
export function set(party: Party): void {
  const [x, y, z] = party.table('right');
  const lit = probe('lamp');
  const random = dice(12);
  const bowl: Vec = [x - 0.02, y, z + 0.2];
  const glasses: Vec[] = [[x + 0.1, y, z + 0.06], [x + 0.13, y, z - 0.1]];
  const bottle: Vec = [x - 0.05, y, z - 0.14];
  const wine = (h: number) => turned([[0, 0.1], [0.012, 0.102], [0.02, 0.12], [0.023, h], [0, h]], 18);

  party.heap(lit, (lay) => {
    lay(turned([[0, 0], [0.046, 0], [0.05, 0.008], [0.05, 0.15], [0.044, 0.19], [0.022, 0.24], [0.018, 0.25]], 28), painted('#1f3524', 0.9), bottle);
    lay(turned([[0.0185, 0.235], [0.0195, 0.3], [0.024, 0.305], [0.024, 0.325], [0.012, 0.34], [0, 0.342]], 20), GOLD, bottle);
    lay(turned([[0.0506, 0.055], [0.0508, 0.06], [0.0508, 0.13], [0.0506, 0.135]], 28), CREAM, bottle);
    lay(turned([[0, 0], [0.036, 0], [0.04, 0.006], [0.07, 0.03], [0.078, 0.044], [0.072, 0.042], [0.04, 0.014], [0, 0.012]], 28), CREAM, bowl);
    for (let i = 0; i < 12; i++) {
      const [a, r] = [i * 2.39996, 0.013 * Math.sqrt(i)];
      lay(ball(0.0105, 8, 6).scale(1.25, 0.8, 0.95).rotateY(random() * 3), painted('#3d2218', 0.3), [bowl[0] + Math.cos(a) * r, y + 0.021 + r * 0.18, bowl[2] + Math.sin(a) * r]);
    }
    for (const at of glasses) lay(wine(0.19), painted('#e2b75a', 0.5), at);
  });
  const glass = () => turned([[0.03, 0], [0.03, 0.003], [0.004, 0.008], [0.004, 0.088], [0.014, 0.1], [0.023, 0.125], [0.027, 0.17], [0.024, 0.225]], 22);
  party.clear(together(glasses.map((at) => moved(glass(), at)), [['position', 3], ['normal', 3]]), GLASS, lit, 0.36);
  party.shades([[bottle, 0.2], [bowl, 0.24], ...glasses.map((at): [Vec, number] => [at, 0.11])]);
}
