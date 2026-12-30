import * as THREE from 'three';
import { bump, ease, enamel, Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { cushion, ring, turned } from '../../casa/shapes';
import { made, probe } from '../stuff';
import { HOUSE } from './card';

/** The squares of the code that somebody is making, or the word to stamp it. */
export type QrNews = { code?: boolean[][]; stamp?: boolean };

/** The tin with the ink in it. */
const TIN = enamel('#1c1a18', 0.5);
/** The card, in metres, how far it leans back, and where it stands. */
const [WIDE, HIGH, LEAN, CARD] = [0.176, 0.196, -0.2, { x: 0.095, y: 0.034, z: -0.012 }];
/** Where the stamp stands when nobody needs it, and how high it goes. */
const PAD = { x: -0.118, y: 0.0445, z: 0.012 };

function print(code: boolean[][]) {
  return (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = '#fbf4e2';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgb(96 58 20 / 0.55)';
    g.lineWidth = w * 0.006;
    g.strokeRect(w * 0.035, w * 0.035, w * 0.93, h - w * 0.07);
    // Whole pixels, or there would be thin lines between the squares.
    const each = Math.max(1, Math.floor((w * 0.78) / code.length));
    const [x, y] = [Math.round((w - each * code.length) / 2), Math.round((h - each * code.length) / 2)];
    g.fillStyle = '#1b1410';
    code.forEach((row, j) => row.forEach((dark, i) => dark && g.fillRect(x + i * each, y + j * each, each, each)));
  };
}

/** A stamp on its ink pad, and a card with what it has printed. */
export function qr(): Gadget<QrNews> {
  const group = new THREE.Group();
  const lit = probe('qr');
  const skin = made({ lit });
  group.add(new Parts()
    .add(cushion(0.45, 0.018, 0.2, 0.006, 3).translate(0, 0.009, 0), 'walnut')
    // What holds the card, with a slot in it.
    .add(cushion(0.2, 0.022, 0.02, 0.004, 2).translate(CARD.x, 0.029, CARD.z + 0.018), 'walnut')
    .add(cushion(0.2, 0.022, 0.02, 0.004, 2).translate(CARD.x, 0.029, CARD.z - 0.02), 'walnut')
    // The tin is open. Its lid lies behind it.
    .box([PAD.x - 0.062, 0.018, PAD.z - 0.05], [PAD.x + 0.062, 0.036, PAD.z + 0.05], TIN)
    .box([PAD.x - 0.056, 0.036, PAD.z - 0.044], [PAD.x + 0.056, 0.0385, PAD.z + 0.044], 'oxblood')
    .add(new THREE.BoxGeometry(0.126, 0.004, 0.102).rotateX(-1.26).translate(PAD.x, 0.075, PAD.z - 0.071), TIN)
    .mesh(skin));

  const card = new THREE.Group();
  card.position.set(CARD.x, CARD.y, CARD.z);
  card.rotation.x = LEAN;
  card.add(new Parts().add(new THREE.BoxGeometry(WIDE, HIGH, 0.0022).translate(0, HIGH / 2 - 0.012, 0), 'paper').mesh(skin));
  const face = new Picture(720, 802, print(HOUSE));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH).translate(0, HIGH / 2 - 0.012, 0.0014), made({ map: face.map, lit }));
  front.receiveShadow = true;
  card.add(front);
  group.add(card);

  const stamp = new THREE.Group();
  stamp.add(new Parts()
    .box([-0.038, -0.006, -0.038], [0.038, 0, 0.038], TIN)
    .add(cushion(0.082, 0.026, 0.082, 0.005, 3).translate(0, 0.013, 0), 'panel')
    .add(ring(0.0125, 0.0028, 28, 8).rotateX(Math.PI / 2).translate(0, 0.029, 0), 'brass')
    .add(turned([[0.0105, 0.026], [0.0115, 0.036], [0.0085, 0.05], [0.0088, 0.064], [0.0165, 0.078], [0.0205, 0.092], [0.0185, 0.106], [0.0105, 0.115], [0, 0.117]], 30), 'oxblood')
    .mesh(skin));
  group.add(stamp);

  const lift = new Spring(70, 8);
  const run = new Run(1.15);
  let next: boolean[][] | null = null;
  const set = () => {
    // Over to the card, against it, and back again.
    const t = run.on ? run.at : 0;
    const there = ease(Math.min(1, t / 0.4)) * (1 - ease(Math.max(0, (t - 0.58) / 0.42)));
    const high = Math.sin(there * Math.PI) * 0.05;
    stamp.position.set(PAD.x + (CARD.x - PAD.x) * there, PAD.y + lift.at * (1 - there) + (0.082 * there) + high, PAD.z + 0.062 * there);
    stamp.rotation.set((Math.PI / 2 + LEAN) * -there, 0, 0);
    const hit = bump(t, 0.4, 0.62);
    card.rotation.x = LEAN - hit * 0.05;
  };
  set();
  return {
    group,
    look: { at: [0, 0.115, 0], wide: 0.5, high: 0.3, nod: 0.24 },
    reach: (on) => (lift.goal = on ? 0.022 : 0),
    hear({ code, stamp }) {
      if (code) {
        next = code;
        if (!run.on) face.draw(print(next));
      }
      if (stamp) run.start();
    },
    update(_, dt) {
      const moves = [lift.step(dt), run.step(dt)].some(Boolean);
      set();
      return moves;
    },
  };
}
