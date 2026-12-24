import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, rod, sawn, turned } from '../../casa/shapes';
import { GOLD, SILVER, Spring, type Gadget } from '../../casa/gadget';
import { made, probe } from '../stuff';

/** What gold and silver have done since yesterday, in percent. */
export type GoldNews = { gold: number; silver: number };

const ARM = 0.19;
const HIGH = 0.5;

/** A bar as it comes out of the mould: narrower on top. */
function bar(w: number, h: number, d: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.84, p.getY(i), p.getZ(i) * 0.68);
  g.computeVertexNormals();
  return g.translate(0, h / 2, 0);
}

/** Scales, with a bar of gold on one side and a bar of silver on the other. */
export function gold(): Gadget<GoldNews> {
  const group = new THREE.Group();
  const skin = made({ lit: probe('gold') });
  const still = new Parts();
  still.box([-0.25, 0.014, -0.12], [0.25, 0.026, 0.12], 'walnut').box([-0.24, 0.026, -0.11], [0.24, 0.078, 0.11], 'panel').box([-0.25, 0.078, -0.12], [0.25, 0.09, 0.12], 'walnut');
  still.box([-0.17, 0.034, 0.11], [0.17, 0.07, 0.114], 'walnut').add(ball(0.008, 12, 8).translate(0, 0.052, 0.12), 'brass');
  for (const x of [-0.225, 0.225]) for (const z of [-0.095, 0.095]) still.add(turned([[0.016, 0], [0.018, 0.006], [0.01, 0.014]], 14).translate(x, 0, z), 'brass');
  still.add(turned([[0.052, 0], [0.054, 0.008], [0.04, 0.014], [0.034, 0.024], [0.018, 0.036], [0.013, 0.06], [0.0105, 0.15], [0.0105, 0.3], [0.013, 0.345], [0.019, 0.352], [0.013, 0.362], [0.01, 0.39], [0.007, 0.4]], 28).translate(0, 0.09, 0), 'brass');
  // The fork that holds the beam.
  for (const s of [-1, 1]) still.add(rod([0, HIGH - 0.03, 0], [0, HIGH + 0.006, s * 0.016], 0.0045, 8), 'brass');
  still.add(new THREE.CylinderGeometry(0.03, 0.03, 0.003, 32, 1, false, Math.PI * 0.7, Math.PI * 0.6).rotateX(Math.PI / 2).translate(0, HIGH - 0.218, 0.013), 'paper');
  group.add(still.mesh(skin));

  const beam = new THREE.Group();
  beam.position.y = HIGH;
  const parts = new Parts();
  const half: [number, number][] = [[0.0, 0.021], [0.05, 0.017], [0.12, 0.011], [ARM - 0.012, 0.007], [ARM + 0.006, 0.009]];
  parts.add(sawn([...half, ...[...half].reverse().map(([x, y]): [number, number] => [x, -y * 0.55]), ...half.slice(1).map(([x, y]): [number, number] => [-x, -y * 0.55]), ...[...half].reverse().slice(0, -1).map(([x, y]): [number, number] => [-x, y])], 0.009, 0.0015), 'brass', 0);
  parts.add(turned([[0.007, 0], [0.012, 0.006], [0.005, 0.014], [0.009, 0.024], [0.004, 0.034], [0, 0.042]], 16).translate(0, 0.019, 0), 'brass');
  parts.add(new THREE.CylinderGeometry(0.009, 0.009, 0.036, 16).rotateX(Math.PI / 2), 'steel');
  parts.add(new THREE.ConeGeometry(0.0035, 0.2, 8).rotateX(Math.PI).translate(0, -0.108, 0.012), 'iron');
  beam.add(parts.mesh(skin));
  group.add(beam);

  const pans = [-1, 1].map((side) => {
    const pan = new THREE.Group();
    pan.position.x = side * ARM;
    const p = new Parts();
    p.add(new THREE.TorusGeometry(0.0075, 0.0016, 8, 18).translate(0, -0.006, 0), 'brass');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      p.add(rod([0, -0.012, 0], [Math.cos(a) * 0.072, -0.252, Math.sin(a) * 0.072], 0.0011, 5), 'brass');
    }
    p.add(turned([[0, -0.266], [0.03, -0.265], [0.06, -0.26], [0.076, -0.25], [0.079, -0.249], [0.077, -0.247], [0.058, -0.256], [0.03, -0.261], [0, -0.262]], 40), 'brass');
    const metal = side < 0 ? GOLD : SILVER;
    p.add(bar(0.082, 0.022, 0.036).rotateY(0.3).translate(0, -0.262, 0), metal);
    if (side > 0) p.add(bar(0.07, 0.02, 0.032).rotateY(-0.25).translate(0.002, -0.24, 0), metal);
    pan.add(p.mesh(skin));
    beam.add(pan);
    return pan;
  });

  const tilt = new Spring(26, 1.5);
  const sway = new Spring(60, 1.9);
  tilt.goal = tilt.at = 0.05;
  const settle = () => {
    beam.rotation.z = tilt.at;
    for (const pan of pans) pan.rotation.z = -tilt.at + sway.at;
  };
  settle();
  const it: Gadget<GoldNews> = {
    group,
    look: { at: [0, 0.3, 0], wide: 0.56, high: 0.6, nod: 0.1 },
    reach(on) {
      if (on) {
        tilt.speed += 0.55;
        sway.speed += 0.5;
      }
    },
    hear({ gold: g, silver: s }) {
      // Whatever has gained more weighs more.
      tilt.goal = Math.max(-0.17, Math.min(0.17, (g - s) * 0.045));
      tilt.speed += Math.sign(tilt.goal - tilt.at) * 0.2;
    },
    update(_, dt) {
      const moving = [tilt.step(dt), sway.step(dt)].some(Boolean);
      if (moving) settle();
      return moving;
    },
  };
  return it;
}
