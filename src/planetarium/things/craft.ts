import * as THREE from 'three';
import { enamel } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { ball, rod, turned } from '../../casa/shapes';
import { made, probe } from '../stuff';

/** What they are made of. */
const HULL = { white: enamel('#e6e0d2', 0.4), foil: enamel('#b98a3c', 0.8), dark: enamel('#1c2230', 0.7), red: enamel('#a8261c', 0.9), steel: enamel('#9ca1a6', 0.7) };
export type Craft = 'dish' | 'wings' | 'capsule' | 'car' | 'mirror' | 'cone';

/** One of ours, as a small model: with a dish, with wings, for people, the car, or with a mirror. About four centimetres across. */
export function craftOf(kind: Craft, small: boolean): THREE.Mesh {
  const it = new Parts();
  const n = small ? 12 : 20;
  const { white, foil, dark, red, steel } = HULL;
  if (kind === 'dish' || kind === 'wings') {
    it.box([-0.005, -0.006, -0.005], [0.005, 0.004, 0.005], foil);
    const wide = kind === 'dish' ? 0.0115 : 0.0065;
    for (const inside of [false, true]) {
      const p: [number, number][] = [[0.001, 0.0055], [wide * 0.5, 0.0066], [wide * 0.86, 0.0086], [wide, 0.0102]];
      it.add(turned(inside ? p.reverse() : p, n), white);
    }
    it.add(rod([0, 0.006, 0], [0, 0.0125, 0], 0.0006, 6), steel).add(ball(0.0011, 8, 6).translate(0, 0.0128, 0), steel);
    if (kind === 'dish') {
      it.add(rod([0.004, -0.002, 0], [0.024, -0.006, 0.004], 0.0007, 5), steel).add(rod([-0.004, -0.002, 0], [-0.0165, -0.0045, -0.002], 0.0009, 5), steel);
      it.box([-0.0205, -0.0066, -0.004], [-0.0155, -0.0022, 0], dark);
    } else
      for (const s of [-1, 1]) {
        it.add(rod([s * 0.005, -0.001, 0], [s * 0.009, -0.001, 0], 0.0008, 6), steel);
        for (let i = 0; i < 3; i++) it.box([s * (0.009 + i * 0.0072), -0.0014, -0.0052], [s * (0.0155 + i * 0.0072), -0.0006, 0.0052], dark);
      }
  } else if (kind === 'capsule') {
    it.add(turned([[0.0062, -0.012], [0.0062, -0.0005], [0.0074, 0], [0.0074, 0.001], [0.0028, 0.0086], [0.001, 0.009]], n), white);
    it.add(turned([[0.0064, -0.0045], [0.0064, -0.0035]], n), dark).add(turned([[0.0034, -0.0165], [0.0018, -0.012]], n), steel);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      it.add(new THREE.BoxGeometry(0.0185, 0.0007, 0.005).translate(0.0152, 0, 0).rotateY(a).translate(0, -0.0085, 0), dark);
    }
  } else if (kind === 'car') {
    // Red, open, and with somebody at the wheel who does not mind the cold.
    const side = new THREE.Shape([[-0.0135, 0.0015], [-0.013, 0.0048], [-0.0075, 0.0058], [-0.0055, 0.0046], [0.0035, 0.0046], [0.005, 0.0056], [0.0112, 0.0046], [0.0136, 0.0028], [0.0132, 0.0015]].map(([x, y]) => new THREE.Vector2(x, y)));
    it.add(new THREE.ExtrudeGeometry(side, { depth: 0.0108, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2 }).translate(0, 0, -0.0054), red);
    for (const x of [-0.0083, 0.0083]) for (const z of [-0.0056, 0.0056]) it.add(rod([x, 0.0016, z - 0.0012], [x, 0.0016, z + 0.0012], 0.0025, 12), dark).add(rod([x, 0.0016, z - 0.0013], [x, 0.0016, z + 0.0013], 0.0014, 10), steel);
    it.box([-0.0052, 0.0044, -0.0042], [0.0032, 0.0049, 0.0042], dark);
    it.add(new THREE.BoxGeometry(0.0004, 0.0036, 0.0084).rotateZ(0.5).translate(0.0044, 0.0072, 0), steel);
    it.box([-0.0036, 0.0048, -0.0031], [-0.0012, 0.0078, -0.0009], white).add(ball(0.0012, 10, 8).translate(-0.0022, 0.0089, -0.002), white);
    it.add(rod([-0.0018, 0.0072, -0.0009], [-0.0014, 0.0062, 0.0046], 0.0005, 6), white);
  } else if (kind === 'mirror') {
    for (let i = 0; i < 19; i++) {
      // Eighteen of them, all six-sided, and a hole in the middle.
      if (i === 0) continue;
      const round = i < 7 ? 1 : 2;
      const k = i < 7 ? i - 1 : i - 7;
      const [q, r] = hex(round, k);
      const [x, y] = [(q + r / 2) * 0.0047, r * 0.0047 * 0.866];
      it.add(new THREE.CylinderGeometry(0.0026, 0.0026, 0.0006, 6).rotateX(Math.PI / 2).translate(x, y + 0.006, 0), foil);
    }
    for (let i = 0; i < 4; i++) it.add(new THREE.BoxGeometry(0.034 - i * 0.002, 0.0003, 0.02 - i * 0.0014).translate(0, -0.0045 - i * 0.0012, 0.001), white);
    it.box([-0.003, -0.012, -0.003], [0.003, -0.0085, 0.003], foil);
    it.add(rod([0, 0.0005, 0.0005], [0, 0.007, 0.012], 0.0004, 5), dark).add(rod([-0.006, 0.011, 0.0005], [0, 0.007, 0.012], 0.0004, 5), dark).add(rod([0.006, 0.011, 0.0005], [0, 0.007, 0.012], 0.0004, 5), dark);
  } else {
    // Behind a shield, because it goes where it is hot.
    it.add(turned([[0.0092, 0.0055], [0.0092, 0.0073], [0.0001, 0.0073]], n), white).add(turned([[0.0001, 0.0054], [0.0091, 0.0055]].reverse() as [number, number][], n), dark);
    it.add(turned([[0.0036, -0.0105], [0.0036, 0.0005], [0.0066, 0.0053]], 6), foil);
    for (const s of [-1, 1]) it.add(new THREE.BoxGeometry(0.0075, 0.0004, 0.0028).rotateZ(s * -0.7).translate(s * 0.0068, -0.0012, 0), dark);
  }
  return it.mesh(made({ lit: probe('table') }));
}

/** The k-th place in a ring of six-sided tiles. */
function hex(round: number, k: number): [q: number, r: number] {
  const ways: [number, number][] = [[-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 1]];
  let [q, r] = [round, 0];
  for (let i = 0; i < k; i++) {
    const [dq, dr] = ways[Math.floor(i / round)]!;
    q += dq;
    r += dr;
  }
  return [q, r];
}
