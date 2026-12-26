import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, bent, cushion, inward, ring, rod, sawn, turned } from '../../casa/shapes';
import { lettering } from '../../casa/shell';
import type { Skin } from '../../casa/skins';
import { bump, GOLD, Run, Spring, type Gadget } from '../../casa/gadget';
import { made, probe } from '../stuff';

/** The lid opens, or closes, or stays where it is because the password was wrong. */
export type TrunkNews = { go: 'open' | 'shut' | 'no' };

const HIDE: Skin = { colour: '#5d3f28', grain: 'leather', depth: 0.34, gloss: 0.26 };
const STRAP: Skin = { colour: '#8a5530', grain: 'leather', depth: 0.3, gloss: 0.42 };
const LINING: Skin = { colour: '#7a2f28', grain: 'leather', depth: 0.2, gloss: 0 };
/** Half as wide and deep as it is, where it opens, and how far the lid bulges. */
const [W, D] = [0.46, 0.26];
const [LOW, RIM, DOME] = [0.05, 0.4, 0.15];
const T = 0.018;

/** The arch of the lid, seen from the side: from the front to the back, so much further out than the lid itself. */
const arch = (out: number, from = 0, to = 1, steps = 22): [z: number, y: number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = Math.PI * (from + ((to - from) * i) / steps);
    return [D + Math.cos(a) * (D + out), 0.035 + Math.sin(a) * (DOME + out)];
  });
/** Something that follows the arch, from the lid outwards, and is so wide. */
const hoop = (inside: number, outside: number, wide: number, from = 0, to = 1) => sawn([...arch(outside, from, to), ...arch(inside, from, to).reverse()], wide, 0.0015).rotateY(-Math.PI / 2);

/** A trunk with a round lid, for whoever takes their things from one place to another. */
export function trunk(): Gadget<TrunkNews> {
  const group = new THREE.Group();
  const lit = probe('trunk');
  const skin = made({ lit });
  const still = new Parts();

  still.box([-W, LOW, D - T], [W, RIM, D], HIDE).box([-W, LOW, -D], [W, RIM, -D + T], HIDE).box([-W, LOW, -D], [-W + T, RIM, D], HIDE).box([W - T, LOW, -D], [W, RIM, D], HIDE).box([-W, LOW, -D], [W, LOW + T, D], HIDE);
  still.add(inward(new THREE.BoxGeometry(W * 2 - T * 2 - 0.004, RIM - LOW - T, D * 2 - T * 2 - 0.004)).translate(0, (RIM + LOW + T) / 2 - 0.001, 0), LINING);
  // Slats all around, and the feet it stands on.
  for (const y of [LOW + 0.028, 0.222, RIM - 0.026]) {
    for (const z of [-1, 1]) still.add(cushion(W * 2 + 0.022, 0.036, 0.016, 0.004).translate(0, y, z * (D + 0.006)), 'panel', 0);
    for (const x of [-1, 1]) still.add(cushion(0.016, 0.036, D * 2 + 0.022, 0.004).translate(x * (W + 0.006), y, 0), 'panel', 2);
  }
  for (const x of [-W + 0.07, W - 0.07]) for (const z of [-D + 0.06, D - 0.06]) still.add(turned([[0.026, 0], [0.03, 0.012], [0.024, 0.03], [0.028, LOW + 0.004]], 18).translate(x, 0, z), 'dark');
  // Brass on every corner, with a nail in the middle of it.
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [LOW + 0.022, RIM - 0.024]) {
    still.add(cushion(0.066, 0.056, 0.066, 0.009).translate(x * (W - 0.018), y, z * (D - 0.018)), 'brass');
    still.add(ball(0.0052, 10, 6).translate(x * (W - 0.022), y, z * (D + 0.0155)), GOLD);
  }
  // A loop of leather at either end, to carry it by.
  for (const x of [-1, 1]) {
    still.add(bent([[x * (W + 0.01), 0.3, 0.085], [x * (W + 0.03), 0.292, 0.06], [x * (W + 0.036), 0.284, 0], [x * (W + 0.03), 0.292, -0.06], [x * (W + 0.01), 0.3, -0.085]], 0.011, 24, 10), STRAP);
    for (const z of [-0.085, 0.085]) still.add(cushion(0.014, 0.05, 0.036, 0.004).translate(x * (W + 0.006), 0.3, z), 'brass');
  }
  // The lower halves of the straps, each with its buckle, and the lock.
  for (const x of [-0.27, 0.27]) {
    still.add(cushion(0.042, RIM - LOW - 0.02, 0.007, 0.002).translate(x, (RIM + LOW) / 2, D + 0.0165), STRAP);
    for (const [dx, dy, w, h] of [[-0.028, 0, 0.008, 0.05], [0.028, 0, 0.008, 0.05], [0, -0.022, 0.06, 0.008], [0, 0.022, 0.06, 0.008]] as const) still.add(cushion(w, h, 0.009, 0.002).translate(x + dx, 0.31 + dy, D + 0.022), 'brass');
  }
  still.add(cushion(0.12, 0.13, 0.01, 0.003).translate(0, RIM - 0.082, D + 0.016), 'brass').add(turned([[0.026, 0], [0.026, 0.006], [0.02, 0.009], [0, 0.0092]], 28).rotateX(Math.PI / 2).translate(0, RIM - 0.095, D + 0.02), GOLD);
  still.add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 14).rotateX(Math.PI / 2).translate(0, RIM - 0.09, D + 0.0292), 'dark').box([-0.0026, RIM - 0.106, D + 0.028], [0.0026, RIM - 0.09, D + 0.0312], 'dark');

  // What somebody takes along: books, weights, a game, a few savings. It is full, or nobody would see any of it over the edge.
  const floor = LOW + T;
  still.box([-0.43, floor, -0.23], [-0.15, 0.25, 0.2], 'crate');
  for (const [x, y, z, w, h, d, turn, of] of [[-0.29, 0.275, -0.02, 0.22, 0.05, 0.3, 0.06, 'green'], [-0.28, 0.32, -0.01, 0.2, 0.04, 0.27, -0.08, 'blue'], [-0.3, 0.357, -0.02, 0.17, 0.034, 0.24, 0.2, 'paper']] as const) {
    still.add(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z), of === 'paper' ? STRAP : of);
    still.add(new THREE.BoxGeometry(w - 0.004, h - 0.01, d + 0.002).rotateY(turn).translate(x + 0.004, y, z), 'paper');
  }
  // A chessboard, folded, a pool ball that has gone astray, and some gold.
  still.box([-0.13, floor, -0.23], [0.1, 0.3, 0.14], 'walnut').box([-0.125, 0.3, -0.225], [0.095, 0.313, 0.135], 'panel').add(ball(0.029, 26, 18).translate(-0.06, 0.342, 0.03), { colour: '#a8261c', grain: 'mottled', depth: 0, gloss: 0.9 });
  for (let i = 0; i < 9; i++) still.add(new THREE.CylinderGeometry(0.021, 0.021, 0.0055, 26).translate(0.03 + (i % 2) * 0.046, 0.316 + Math.floor(i / 2) * 0.006, -0.1 + ((i * 5) % 3) * 0.003), GOLD);
  still.box([0.13, floor, -0.23], [0.43, 0.27, 0.12], 'crate');
  for (const [z, x] of [[-0.14, 0.27], [-0.02, 0.29]] as const) {
    still.add(rod([x - 0.09, 0.318, z], [x + 0.09, 0.318, z], 0.013, 14), 'steel');
    for (const s of [-1, 1]) for (const [far, r] of [[0.058, 0.047], [0.084, 0.038]] as const) still.add(new THREE.CylinderGeometry(r, r, 0.024, 28).rotateZ(Math.PI / 2).translate(x + s * far, 0.318, z), 'iron');
  }
  group.add(still.mesh(skin));

  // Where it has been. The labels are still on it.
  const labels = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 - 0.08, 0.135).translate(0, 0.142, D + 0.0012), made({
    lit, more: { transparent: true, depthWrite: false },
    map: lettering(2048, 330, (g) => {
      const label = (x: number, turn: number, wide: number, colour: string, ink: string, text: string, round = false) => {
        g.save();
        g.translate(x, 165);
        g.rotate(turn);
        g.fillStyle = colour;
        g.beginPath();
        if (round) g.ellipse(0, 0, wide / 2, 118, 0, 0, 7);
        else g.rect(-wide / 2, -92, wide, 184);
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = 7;
        g.beginPath();
        if (round) g.ellipse(0, 0, wide / 2 - 18, 100, 0, 0, 7);
        else g.rect(-wide / 2 + 14, -78, wide - 28, 156);
        g.stroke();
        g.fillStyle = ink;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '600 92px "EB Garamond Variable", Garamond, serif';
        g.letterSpacing = '8px';
        g.fillText(text, 0, 6, wide - 70);
        g.restore();
      };
      label(158, -0.05, 278, '#e6d3a4', '#7a2c22', 'SOFA', true);
      label(640, 0.045, 330, '#33584b', '#eadcb6', 'TRAIN');
      label(1400, -0.03, 310, '#a94a2f', '#f2e4c2', 'DESK');
      label(1886, 0.06, 278, '#dcc894', '#2c4a5c', 'GYM', true);
    }),
  }));
  group.add(labels);

  // The lid turns around its back edge.
  const lid = new THREE.Group();
  lid.position.set(0, RIM, -D);
  const top = new Parts();
  // Seen from the hinge, the front is on the other side.
  top.add(hoop(-T, 0, W * 2 - 0.004), HIDE);
  for (const x of [-1, 1]) top.add(sawn([[0.001, 0], ...arch(-0.001).reverse(), [D * 2 - 0.001, 0]], T).rotateY(-Math.PI / 2).translate(x * (W - T / 2 - 0.001), 0, 0), HIDE);
  for (const z of [T / 2, D * 2 - T / 2]) top.box([-W, 0, z - T / 2], [W, 0.036, z + T / 2], HIDE);
  top.add(inward(hoop(-T - 0.003, -T - 0.0025, W * 2 - T * 2 - 0.006)), LINING);
  // Slats along it, and bands of iron across.
  for (const a of [0.1, 0.3, 0.5, 0.7, 0.9]) top.add(hoop(0.0005, 0.013, W * 2 + 0.014, a - 0.032, a + 0.032), 'panel', 0);
  for (const x of [-W + 0.03, -0.14, 0.14, W - 0.03]) top.add(hoop(0.001, 0.0165, 0.026).translate(x, 0, 0), 'iron');
  for (const x of [-0.27, 0.27]) top.add(hoop(0.012, 0.018, 0.042).translate(x, 0, 0), STRAP).add(cushion(0.042, 0.1, 0.007, 0.002).translate(x, -0.012, D * 2 + 0.0225), STRAP);
  for (const x of [-1, 1]) for (const z of [0.018, D * 2 - 0.018]) top.add(cushion(0.066, 0.05, 0.066, 0.009).translate(x * (W - 0.018), 0.022, z), 'brass');
  // A pocket inside of it, with a few sheets of paper.
  for (const [x, turn, high] of [[-0.11, 0.1, 0.38], [0.06, -0.07, 0.4], [0.2, 0.05, 0.36]] as const) top.add(new THREE.BoxGeometry(0.19, 0.0015, 0.24).rotateY(turn).translate(x, 0.046 + x * 0.004, high - 0.12), 'paper');
  top.add(cushion(0.72, 0.012, 0.2, 0.004).translate(0, 0.036, 0.15), STRAP, 0).add(cushion(0.74, 0.016, 0.018, 0.004).translate(0, 0.034, 0.25), 'brass', 0);
  // The hasp, which drops over the lock.
  top.add(cushion(0.05, 0.085, 0.008, 0.003).translate(0, -0.012, D * 2 + 0.0265), 'brass').add(ring(0.013, 0.003, 22, 8).translate(0, -0.066, D * 2 + 0.0265), 'brass');
  lid.add(top.mesh(skin));
  group.add(lid);

  const swing = new Spring(18, 6);
  const run = new Run(0.7);
  let open = false;
  let awake = false;
  const goal = () => (swing.goal = open ? 1.82 : awake ? 0.05 : 0);
  return {
    group,
    look: { at: [0, 0.36, 0], wide: 1.2, high: 0.98, nod: 0.44, turn: 0.16 },
    reach(on) {
      awake = on;
      goal();
    },
    hear({ go }) {
      if (go === 'no') run.start();
      else open = go === 'open';
      goal();
    },
    update(_, dt) {
      const running = run.step(dt);
      const moving = swing.step(dt);
      if (running || moving) lid.rotation.x = -Math.max(0, swing.at) - (running ? Math.abs(Math.sin(run.at * 16)) * 0.025 * bump(run.at, 0, 1) : 0);
      return running || moving;
    },
  };
}
