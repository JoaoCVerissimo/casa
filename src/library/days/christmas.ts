import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import { ball, cushion, ring, sawn, turned } from '../../casa/shapes';
import type { Skin } from '../../casa/skins';
import { dice } from '../../lib/dice';
import { CLOCK, GALLERY, HALL } from '../plan';
import { probe } from '../stuff';
import type { Copy, Lay, Party } from './party';
import { bow, CREAM, FIR, GOLD, GREEN, greenery, NAVY, painted, RED, spans, swag, twig } from './shapes';

const WARM = [1.5, 0.98, 0.46] as const;
const CRUST: Skin = { colour: '#a8612a', grain: 'mottled', depth: 0.5, gloss: 0.4 };
const BAUBLES = ['#a3201d', '#a3201d', '#d6a440', '#d6a440', '#e8dcc0', '#7a1518'];

/** Where the tree stands. In a narrow window there is only room in front of the table, and for a smaller one. */
export const TREE = { wide: { x: 5.75, z: -0.2, high: 3.5 }, narrow: { x: -1.5, z: 1.35, high: 2.1 } } as const;

/** A box in paper, with a ribbon both ways around it and a bow on top. */
function present(lay: Lay, [x, y, z]: Vec, [w, h, d]: Vec, turn: number, paper: Skin, ribbon: Skin): void {
  const put = (shape: THREE.BufferGeometry | THREE.BufferGeometry[], skin: Skin) => lay(shape, skin, [x, y, z], { turn });
  const wide = Math.min(w, d) * 0.13;
  put(cushion(w, h, d, 0.006, 1).translate(0, h / 2, 0), paper);
  put(cushion(wide, h + 0.004, d + 0.004, 0.003, 1).translate(0, h / 2, 0), ribbon);
  put(cushion(w + 0.004, h + 0.004, wide, 0.003, 1).translate(0, h / 2, 0), ribbon);
  put(bow(Math.min(w, d) * 0.62).map((g) => g.rotateX(-0.9).translate(0, h + 0.012, 0)), ribbon);
}

function tree(party: Party): void {
  const { x, z, high } = party.narrow ? TREE.narrow : TREE.wide;
  const s = high / 3.5;
  const at = party.floor(x, z, 1.2 * s);
  const lit = party.low(x, z);
  const random = dice(24);
  const up = (t: number) => (0.62 + t * 2.72) * s;
  const out = (t: number) => (1.12 * (1 - t) ** 0.86 + 0.09) * s;

  const [boughs, balls, lights]: [Copy[], Copy[], Vec[]] = [[], [], []];
  const many = party.small ? 150 : 230;
  for (let i = 0; i < many; i++) {
    // More of them further down, where it is wider.
    const t = (i / many) ** 1.35;
    const a = i * 2.39996 + random() * 0.3;
    // The lowest ones hang, and those at the top reach for the sky.
    const rise = -0.2 + t * 0.75 + (random() - 0.5) * 0.12;
    const way = new THREE.Vector3(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise));
    const long = out(t) * (0.88 + random() * 0.2);
    const from: Vec = [x, up(t), z];
    boughs.push({ at: from, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, rise, 'YXZ')), size: [long, long * 0.9, long * 0.95], tone: 0.7 + random() * 0.55 });
    const on = (far: number, low = 0): Vec => [from[0] + way.x * long * far, from[1] + way.y * long * far - 0.12 * long * far * far - low, from[2] + way.z * long * far];
    // Nobody hangs anything where the wall is.
    if (Math.sin(a) < -0.55) continue;
    if (i % 3 === 0 && t < 0.95) balls.push({ at: on(0.93, 0.06 * s), size: (0.042 + random() * 0.018) * Math.sqrt(s), colour: BAUBLES[Math.floor(random() * BAUBLES.length)]! });
    else lights.push(on(0.9 + random() * 0.08, -0.02));
    if (i % 2) lights.push(on(0.62, -0.05));
  }
  party.many(twig(26, party.small ? 5 : 7, 0.13, 0.026), FIR, boughs, lit, true);
  party.many(ball(1, 14, 10), { ...GOLD, metal: false, gloss: 0.75 }, balls, lit);
  party.bulbs(lights, 0.011 * Math.sqrt(s), WARM, 0.17);

  const lay = party.heap(lit, (lay) => {
    // Inside it is dark, and nobody sees through it.
    lay(new THREE.ConeGeometry(0.62 * s, 2.7 * s, 14, 6, true).translate(0, 1.95 * s, 0), FIR, at, { tone: 0.24 });
    lay(turned([[0.055, 0.2], [0.05, 0.9]].map(([r, y]): [number, number] => [r! * s, y! * s]), 10), 'dark', at);
    // It stands in half a barrel.
    lay(turned([[0, 0], [0.25, 0], [0.262, 0.02], [0.3, 0.38], [0.302, 0.4], [0.27, 0.4], [0.262, 0.35], [0, 0.35]].map(([r, y]): [number, number] => [r! * s, y! * s]), 28), 'crate', at);
    for (const [y, r] of [[0.09, 0.272], [0.3, 0.294]] as const) lay(ring(r * s, 0.011 * s, 36, 6).rotateX(Math.PI / 2).scale(1, 2.2, 1).translate(0, y * s, 0), 'brass', at);
  });
  lay.castShadow = true;

  const star = Array.from({ length: 10 }, (_, i): [number, number] => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = (i % 2 ? 0.062 : 0.15) * s;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  party.shining(sawn(star, 0.03 * s, 0.01 * s).translate(x, high - 0.02 * s, z), [1.35, 0.92, 0.36]);

  // Presents, some of them for whoever is good at waiting.
  const wrapped: [dx: number, dz: number, size: Vec, turn: number, paper: Skin, ribbon: Skin][] = [
    [-0.72, 0.62, [0.42, 0.3, 0.34], 0.35, RED, GOLD], [-0.2, 0.92, [0.34, 0.2, 0.3], -0.2, CREAM, RED], [0.42, 0.84, [0.3, 0.36, 0.3], 0.5, GREEN, GOLD],
    [-1.12, 0.2, [0.26, 0.22, 0.26], -0.5, NAVY, CREAM], [0.86, 0.5, [0.36, 0.16, 0.28], 0.1, RED, CREAM], [0.1, 1.2, [0.2, 0.14, 0.2], 0.9, GREEN, RED],
  ];
  party.heap(lit, (lay) => {
    for (const [dx, dz, [w, h, d], turn, paper, ribbon] of wrapped) present(lay, [x + dx * s, 0, z + dz * s], [w * s, h * s, d * s], turn, paper, ribbon);
  });
  party.shades([[at, 3 * s], [at, 1.1 * s], ...wrapped.map(([dx, dz, [w, , d]]): [Vec, number, number] => [[x + dx * s, 0, z + dz * s], w * s * 1.6, d * s * 1.6])], 0.5);
}

/** Bread in the shape of a crown, with fruit for jewels. Whoever finds the bean brings the next one. */
function kingCake(party: Party): void {
  const at = party.table('middle');
  const [x, y, z] = at;
  const random = dice(6);
  // Whoever reads the paper on the same table gets close enough to count the corners of a plate.
  party.heap(probe('lamp'), (lay) => {
    lay(turned([[0, 0], [0.12, 0], [0.19, 0.012], [0.192, 0.016], [0.12, 0.006], [0, 0.006]], 96), CREAM, at);
    lay(ring(0.108, 0.046, 80, 18).rotateX(Math.PI / 2).scale(1, 0.86, 1).translate(0, 0.044, 0), CRUST, at);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + random() * 0.12;
      const r = 0.108 + (random() - 0.5) * 0.04;
      const shape = i % 3 ? ball(0.0105, 8, 6).scale(1.2, 0.8, 1.2) : cushion(0.044, 0.007, 0.014, 0.003, 1).rotateY(random() * 3);
      lay(shape, painted(['#b3161b', '#2e7a35', '#e08a1e', '#f3ead6'][i % 4]!, 0.7), [x + Math.cos(a) * r, y + 0.082 - Math.abs(r - 0.108) * 0.45, z + Math.sin(a) * r]);
    }
  });
  party.shades([[at, 0.5]]);
}

/** Fir along the railings, with lights in it, and a bow at every post. */
function rails(party: Party): void {
  party.takes.add('rails');
  const all = [...spans(1), ...spans(2, false)];
  const metres = all.map(([a, b]) => swag(a, b, 0.26, party.small ? 28 : 44));
  party.many(twig(party.small ? 12 : 18, 0, 0.42, 0.075), FIR, greenery(metres.flat(), 0.2, 8), undefined, true);
  party.bulbs(metres.flatMap((it) => it.filter((_, i) => i % 6 === 3).map(({ at: [x, y, z] }): Vec => [x - Math.sign(x) * (z > HALL.north + GALLERY.deep + 0.04 ? 0.05 : 0), y - 0.02, z + 0.05])), 0.013, WARM, 0.2);
  const ends = new Map(all.flat().map((at) => [at.map((v) => v.toFixed(1)).join(), at]));
  const shapes = bow(0.24);
  party.heap(probe('perch sign'), (lay) => {
    for (const [x, y, z] of ends.values()) {
      const side = Math.abs(x) > 6.7 ? -Math.sign(x) * (Math.PI / 2) : 0;
      lay(shapes.map((g) => g.clone()), RED, [x - Math.sign(side && x) * 0.07, y - 0.02, z + (side ? 0 : 0.07)], { turn: side });
    }
  });
}

/** A wreath around the clock. */
function wreath(party: Party): void {
  party.takes.add('clock');
  const [y, z, r] = [CLOCK.y, HALL.north + GALLERY.deep + CLOCK.out + 0.03, CLOCK.r + 0.085];
  const all = Array.from({ length: 74 }, (_, i) => {
    const a = (i / 74) * Math.PI * 2;
    return { at: [Math.cos(a) * r, y + Math.sin(a) * r, z] as Vec, way: new THREE.Vector3(-Math.sin(a), Math.cos(a), 0) };
  });
  party.many(twig(16, 0, 0.42, 0.08), FIR, greenery(all, 0.15, 5), probe('clock'), true);
  party.bulbs(all.filter((_, i) => i % 7 === 0).map(({ at: [a, b, c] }): Vec => [a, b, c + 0.05]), 0.011, WARM, 0.17);
  party.heap(probe('clock'), (lay) => lay(bow(0.34), RED, [0, y - r, z + 0.06]));
}

export function set(party: Party): void {
  tree(party);
  rails(party);
  wreath(party);
  kingCake(party);
  const [x, y, z] = party.table('left');
  party.heap(probe('perch lamp'), (lay) => {
    present(lay, [x, y, z], [0.22, 0.13, 0.17], 0.3, GREEN, RED);
    present(lay, [x - 0.02, y + 0.134, z + 0.01], [0.13, 0.08, 0.1], -0.2, CREAM, GOLD);
  });
  party.shades([[[x, y, z], 0.42, 0.36]]);
}
