import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { bent } from '../../casa/shapes';
import type { Skin } from '../../casa/skins';
import { dice } from '../../lib/dice';
import { GALLERY, HALL } from '../plan';
import { probe } from '../stuff';
import type { Party } from './party';
import { painted } from './shapes';

const ORANGE: Skin = { colour: '#c4621c', grain: 'mottled', depth: 0.18, gloss: 0.25 };
const RIBS = 11;

/** Where the skin of a pumpkin is, one metre across: `a` goes around it, beginning in front, and `t` from the bottom to the top. */
function skinAt(a: number, t: number, out = 0): Vec {
  const [ring, up] = [Math.sin(t * Math.PI), -Math.cos(t * Math.PI)];
  const rib = 0.92 + 0.08 * Math.abs(Math.sin((a * RIBS) / 2)) ** 0.6;
  // It is flat, and around the stalk it goes in.
  const r = 0.5 * ring ** 0.82 * rib + out;
  return [Math.sin(a) * r, 0.37 + up * 0.36 * (1 - 0.22 * (1 - ring) ** 2), Math.cos(a) * r];
}

/** A grid on that skin, or only those parts of it that `keep` wants. */
function peel(around: number, up: number, from: [number, number], to: [number, number], keep = (_a: number, _t: number) => true, out = 0): THREE.BufferGeometry {
  const at = (i: number, j: number): [number, number] => [from[0] + ((to[0] - from[0]) * i) / around, from[1] + ((to[1] - from[1]) * j) / up];
  const position = new Float32Array((around + 1) * (up + 1) * 3);
  const index: number[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) position.set(skinAt(...at(i, j), out), (j * (around + 1) + i) * 3);
  for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) {
    if (!keep(...at(i + 0.5, j + 0.5))) continue;
    const a = j * (around + 1) + i;
    index.push(a, a + 1, a + around + 2, a, a + around + 2, a + around + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Two eyes, a nose, and a mouth with a few teeth left: whether a knife has been there. */
function carved(a: number, t: number): boolean {
  const y = (t - 0.5) * 2.2;
  const triangle = (x: number, low: number, high: number, half: number) => y > low && y < high && Math.abs(a - x) < half * (1 - (y - low) / (high - low));
  if (triangle(-0.42, 0.14, 0.56, 0.24) || triangle(0.42, 0.14, 0.56, 0.24) || triangle(0, -0.08, 0.12, 0.1)) return true;
  const [low, high] = [-0.56 + a * a * 0.52, -0.26 + a * a * 0.2];
  const tooth = [-0.36, 0.3].some((x) => Math.abs(a - x) < 0.075 && y > (low + high) / 2) || (Math.abs(a + 0.03) < 0.08 && y < (low + high) / 2);
  return Math.abs(a) < 0.8 && y > low && y < high && !tooth;
}

/** A bat with its wings open, one metre across. */
function bat(): THREE.BufferGeometry {
  const half: [number, number][] = [[0, 0.1], [0.03, 0.16], [0.05, 0.1], [0.12, 0.08], [0.28, 0.17], [0.5, 0.05], [0.42, 0.02], [0.37, -0.07], [0.27, -0.02], [0.18, -0.09], [0.1, -0.04], [0.04, -0.13], [0, -0.16]];
  const line = [...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
  const g = new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, y]) => new THREE.Vector2(x, y))));
  const p = g.attributes.position!;
  // The wings are a little further in front than the body.
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.35);
  return g;
}

export function set(party: Party): void {
  const { narrow } = party;
  const all: { at: Vec; size: number; turn: number; lit: Parameters<Party['heap']>[0] }[] = [
    { at: party.table('middle'), size: 0.27, turn: -0.08, lit: probe('lamp') },
    ...(narrow ? [[-1.45, 1.3, 0.62, 0.12], [-0.72, 1.75, 0.4, 0.05]] : [[-3.55, 0.35, 0.74, 0.24], [-2.75, 0.95, 0.46, 0.2], [5.7, -0.5, 0.62, -0.38]]).map(([x, z, size, turn]) => ({ at: party.floor(x!, z!, size! / 2 + 0.05), size: size!, turn: turn!, lit: party.low(x!, z!) })),
  ];
  const faces: THREE.BufferGeometry[] = [];
  for (const { at, size, turn, lit } of all) {
    party.heap(lit, (lay) => {
      lay(peel(party.small ? 88 : 132, 20, [-Math.PI, 0.002], [Math.PI, 0.998]).scale(size, size, size), ORANGE, at, { turn });
      lay(bent([[0, 0.62, 0], [0.01, 0.74, 0], [0.05, 0.84, 0.02]], 0.045, 8, 7).scale(size, size, size), painted('#56663a', 0.1), at, { turn });
    });
    const face = peel(120, 60, [-0.85, 0.2], [0.85, 0.8], carved, 0.004);
    faces.push(face.scale(size, size, size).rotateY(turn).translate(...at));
  }
  // There is a candle in each.
  for (const face of faces) party.shining(face, [2.1, 1.05, 0.26], 0.6, 1.15);
  // The glow ends before it gets to what the pumpkin stands on, or there would be a line where it goes through it.
  party.bulbs(all.map(({ at: [x, y, z], size, turn }): Vec => [x + Math.sin(turn) * size * 0.5, y + size * 0.36, z + size * 0.5]), 0.0005, [1.3, 0.6, 0.18], all.map(({ size }) => size * 1.25));
  party.shades(all.map(({ at, size }) => [at, size * 1.5]), 0.65);

  // Bats on threads, below the second gallery and above the doors.
  party.takes.add('rails');
  const random = dice(31);
  const z = HALL.north + GALLERY.deep + 0.12;
  const places = [[-5.05, 5.02, 0.42], [-4.55, 5.2, 0.34], [-2.35, 5.0, 0.46], [-1.75, 4.72, 0.32], [1.55, 5.12, 0.36], [2.2, 4.88, 0.46], [4.75, 5.18, 0.36], [5.1, 4.9, 0.44]] as const;
  party.many(bat(), painted('#17120f', 0), places.map(([x, y, size]) => ({ at: [x, y, z + random() * 0.4], size, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (random() - 0.5) * 0.9, (random() - 0.5) * 0.7)) })), undefined, true);
}
