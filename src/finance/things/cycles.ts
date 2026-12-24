import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, rod, turned } from '../../casa/shapes';
import { glass, Picture, Spring, type Gadget } from '../../casa/gadget';
import { made, probe } from '../stuff';

/** The lines to draw onto the drum: a colour, and heights from 0 to 1 from left to right. */
export type CyclesNews = { lines: { colour: string; heights: (number | null)[]; bold?: boolean }[] };

const R = 0.068;
const HIGH = 0.15;

/** Paper with a grid printed on it, the way it comes for a barograph. */
function grid(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f3e9d0';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgb(176 92 62 / .55)';
  for (let i = 0; i <= 64; i++) {
    g.lineWidth = i % 4 ? 1 : 2.4;
    g.beginPath();
    g.moveTo((i / 64) * w, h * 0.09);
    g.lineTo((i / 64) * w, h * 0.95);
    g.stroke();
  }
  for (let i = 0; i <= 20; i++) {
    g.lineWidth = i % 5 ? 1 : 2.4;
    g.beginPath();
    g.moveTo(0, h * (0.09 + (0.86 * i) / 20));
    g.lineTo(w, h * (0.09 + (0.86 * i) / 20));
    g.stroke();
  }
}

/** A recorder like the ones that used to draw the weather: a clockwork turns a drum, and pens write on it. */
export function cycles(): Gadget<CyclesNews> {
  const group = new THREE.Group();
  const lit = probe('cycles');
  const skin = made({ lit });
  const [w, d, h] = [0.25, 0.115, 0.255];
  const still = new Parts();
  for (const x of [-w + 0.02, w - 0.02]) for (const z of [-d + 0.02, d - 0.02]) still.add(turned([[0.014, 0], [0.018, 0.006], [0.012, 0.016]], 14).translate(x, 0, z), 'brass');
  still.box([-w - 0.02, 0.014, -d - 0.02], [w + 0.02, 0.03, d + 0.02], 'walnut').box([-w - 0.008, 0.03, -d - 0.008], [w + 0.008, 0.062, d + 0.008], 'panel').box([-w - 0.014, 0.062, -d - 0.014], [w + 0.014, 0.07, d + 0.014], 'walnut');
  // A case of glass, held by brass.
  for (const x of [-w, w]) for (const z of [-d, d]) still.box([x - 0.004, 0.07, z - 0.004], [x + 0.004, h, z + 0.004], 'brass');
  for (const z of [-d, d]) still.box([-w - 0.004, h, z - 0.004], [w + 0.004, h + 0.008, z + 0.004], 'brass');
  for (const x of [-w, w]) still.box([x - 0.004, h, -d], [x + 0.004, h + 0.008, d], 'brass');
  still.add(turned([[0.02, 0], [0.012, 0.004], [0.009, 0.014], [0.018, 0.024], [0.014, 0.034], [0, 0.038]], 18).translate(0, h + 0.008, 0), 'brass');
  // A stack of little cans that breathe with the air, and the levers that lead to the pens.
  for (let i = 0; i < 7; i++) still.add(turned([[0.01, 0], [0.034, 0.002], [0.036, 0.006], [0.034, 0.01], [0.01, 0.012]], 26).translate(-0.17, 0.076 + i * 0.013, -0.01), i % 2 ? 'brass' : 'steel');
  still.add(rod([-0.17, 0.166, -0.01], [-0.17, 0.2, -0.01], 0.003, 8), 'steel').add(rod([-0.17, 0.198, -0.01], [-0.1, 0.206, -0.01], 0.003, 8), 'steel');
  still.box([-0.115, 0.07, -0.05], [-0.1, 0.19, 0.03], 'brass');
  for (const z of [-0.032, -0.012, 0.008]) still.add(rod([-0.108, 0.16, z], [-0.108, 0.176, z], 0.004, 8), 'steel');
  still.add(turned([[0.076, 0.07], [0.076, 0.077], [0.02, 0.079]], 36).translate(0.105, 0, 0), 'brass');
  group.add(still.mesh(skin));

  const paper = new Picture(1536, 480, grid);
  const drum = new THREE.Group();
  drum.position.set(0.105, 0.08, 0);
  // Seen from outside, the chart has to run from left to right.
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(R, R, HIGH, 64, 1, true).translate(0, HIGH / 2, 0), made({ map: paper.map, lit }));
  sleeve.castShadow = true;
  const caps = new Parts().add(turned([[R + 0.001, 0], [R + 0.003, 0.004], [R + 0.001, 0.008]], 48), 'brass').add(turned([[R + 0.001, HIGH - 0.004], [R + 0.003, HIGH], [R - 0.004, HIGH + 0.004], [0.01, HIGH + 0.005], [0.009, HIGH + 0.016], [0, HIGH + 0.018]], 48), 'brass').mesh(skin);
  drum.add(sleeve, caps);
  group.add(drum);

  const pens = [-0.032, -0.012, 0.008].map((z, i) => {
    const pen = new THREE.Group();
    pen.position.set(-0.108, 0.168, z);
    const long = 0.108 + 0.105 - Math.sqrt(Math.max(0, R ** 2 - (z + 0.05) ** 2)) + 0.004;
    pen.add(new Parts().add(rod([0, 0, 0], [long, 0, 0.05], 0.0012, 6), 'steel').add(ball(0.0035, 8, 6).translate(long, 0, 0.05), ['oxblood', 'green', 'iron'][i] as 'iron').mesh(skin));
    group.add(pen);
    return pen;
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w * 2, h - 0.07, d * 2).translate(0, 0.07 + (h - 0.07) / 2, 0), glass(made, probe('cycles')));
  box.renderOrder = 2;
  group.add(box);

  const turn = new Spring(9, 5);
  let awake = false;
  const write = () => {
    drum.rotation.y = turn.at;
    pens.forEach((pen, i) => (pen.rotation.z = -0.12 - i * 0.11 + 0.05 * Math.sin(turn.at * (2.3 + i) + i * 2)));
  };
  write();
  return {
    group,
    look: { at: [0.02, 0.15, 0], wide: 0.56, high: 0.34, nod: 0.14 },
    reach(on) {
      if (on) turn.goal += 1.6;
      awake = on;
    },
    hear({ lines }) {
      paper.draw((g, wide, high) => {
        grid(g, wide, high);
        g.lineJoin = 'round';
        for (const { colour, heights, bold } of lines) {
          g.strokeStyle = colour;
          g.lineWidth = bold ? 7 : 5;
          g.beginPath();
          let down = false;
          heights.forEach((v, i) => {
            if (v === null) return void (down = false);
            const [x, y] = [wide * (0.02 + (0.96 * i) / (heights.length - 1)), high * (0.95 - 0.86 * v)];
            if (down) g.lineTo(x, y);
            else g.moveTo(x, y);
            down = true;
          });
          g.stroke();
        }
      });
      turn.goal += Math.PI * 2;
    },
    update(_, dt) {
      if (awake) turn.goal += dt * 0.5;
      const moving = turn.step(dt);
      if (moving) write();
      return moving || awake;
    },
  };
}
