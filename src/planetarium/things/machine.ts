import * as THREE from 'three';
import { enamel } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { ball, ring, rod, turned } from '../../casa/shapes';
import type { Vec } from '../../casa/plan';
import { MACHINE } from '../plan';
import { made, probe } from '../stuff';

/** Directions all over a ball, each as far from the next as it gets. */
const spread = (many: number): Vec[] =>
  Array.from({ length: many }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / many;
    const a = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });

const INK = enamel('#2c3a55', 0.75);
const SOOT = enamel('#17171a', 0.5);
const LENS = enamel('#0d1420', 0.97);

/**
 * The machine that throws the stars onto the dome: one ball for each half of the sky, and between them a cage with a
 * small lamp for everything that wanders. It hangs so that its axis points to the pole star, and turns once a day.
 */
export class Machine {
  readonly group = new THREE.Group();
  private body: THREE.Mesh;

  constructor(small: boolean) {
    const { x, y, z, r, apart, tilt } = MACHINE;
    this.group.position.set(x, y, z);
    this.group.rotation.x = tilt - Math.PI / 2;
    const material = made({ lit: probe('machine') });
    const it = new Parts();
    const half = apart / 2;
    const round = small ? 20 : 32;
    for (const s of [-1, 1]) {
      it.add(ball(r, round, small ? 14 : 22).translate(0, s * half, 0), INK);
      it.add(ring(r * 0.985, 0.0045, round, 6).rotateX(Math.PI / 2).translate(0, s * half, 0), 'brass');
      for (const [a, b, c] of spread(small ? 18 : 26)) {
        // There is no room for any of them where the ball is held.
        if (b * s < -0.62 || Math.abs(b) < 0.1) continue;
        const at = (far: number): Vec => [a * far, s * half + b * far, c * far];
        it.add(rod(at(r - 0.01), at(r + 0.024), 0.0185, small ? 8 : 12, 0.0165), 'brass');
        it.add(rod(at(r + 0.02), at(r + 0.026), 0.0135, small ? 8 : 12), LENS);
      }
      const neck = turned([[0.112, 0], [0.118, 0.006], [0.118, 0.018], [0.108, 0.026], [0.094, 0.03], [0.094, 0.05]], round);
      it.add((s < 0 ? neck.rotateX(Math.PI) : neck).translate(0, s * (half - r + 0.012 - (s > 0 ? 0.03 : -0.03)), 0), 'brass');
    }
    const cage = half - r + 0.03;
    it.add(turned([[0.056, -cage], [0.056, cage]], 18), SOOT);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      it.add(rod([Math.cos(a) * 0.102, -cage, Math.sin(a) * 0.102], [Math.cos(a) * 0.102, cage, Math.sin(a) * 0.102], 0.0055, 6), 'steel');
    }
    // The sun, the moon, and the five planets one can see without a telescope.
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const high = ((i + 0.5) / 7 - 0.5) * cage * 1.5;
      const out = i < 2 ? 0.142 : 0.13;
      it.add(rod([Math.cos(a) * 0.05, high, Math.sin(a) * 0.05], [Math.cos(a) * out, high + 0.012, Math.sin(a) * out], i < 2 ? 0.017 : 0.0115, 10), i % 2 ? 'brass' : SOOT);
    }
    this.body = it.mesh(material);

    // What holds it: a ring around its middle, and a pin to each side.
    const yoke = new Parts();
    yoke.add(ring(0.168, 0.011, round, 8).rotateX(Math.PI / 2), 'brass');
    for (const s of [-1, 1]) yoke.add(rod([s * 0.172, 0, 0], [s * 0.305, 0, 0], 0.017, 12), 'steel').add(rod([s * 0.165, 0, 0], [s * 0.196, 0, 0], 0.026, 12), 'brass');
    this.group.add(this.body, yoke.mesh(material));
  }

  /** Turns it to where the sky is. */
  set(turn: number): void {
    this.body.rotation.y = -turn;
  }
}
