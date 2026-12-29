import * as THREE from 'three';
import { ease, enamel, Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { bent, cushion, rod, sawn, turned } from '../../casa/shapes';
import { made, probe } from '../stuff';

/** The first page of what somebody has brought, or the word to sign it. */
export type SignNews = { page?: { it: CanvasImageSource; w: number; h: number }; write?: boolean };

const INK = enamel('#16203f', 0.8);
/** The board: how wide and how deep it is, how high in front and at the back, and where its middle is. */
const [WIDE, DEEP, FRONT, BACK, X] = [0.34, 0.3, 0.022, 0.128, -0.04];
const LEAN = Math.atan((BACK - FRONT) / DEEP);
/** The sheet on it, in metres: smaller than a real one. */
const [ACROSS, DOWN, MIDDLE] = [0.172, 0.2433, -0.012];

/** Something that wants to be signed. */
function letter(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f8f0de';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgb(60 42 24 / 0.74)';
  g.fillRect(w * 0.12, h * 0.09, w * 0.5, h * 0.022);
  g.fillStyle = 'rgb(60 42 24 / 0.34)';
  for (let y = 0.17, i = 0; y < 0.72; y += 0.031, i++) if (i % 6 !== 5) g.fillRect(w * 0.12, h * y, w * (i % 6 === 4 ? 0.34 : 0.74 + ((i * 37) % 5) * 0.006), h * 0.009);
  // The line for the name.
  g.fillRect(w * 0.5, h * 0.872, w * 0.38, h * 0.003);
}

/** Where the pen goes when it writes, on the board. */
const HAND = Array.from({ length: 70 }, (_, i): [number, number, number] => {
  const t = i / 69;
  const small = 1 - 0.55 * t;
  return [0.004 + 0.06 * t + Math.sin(t * 27) * 0.0055 * small, 0.0042, MIDDLE + DOWN * 0.36 - Math.cos(t * 27 + 0.6) * 0.0095 * small];
});

/** A writing slope, with a pen and a bottle of ink. */
export function sign(): Gadget<SignNews> {
  const group = new THREE.Group();
  const lit = probe('sign');
  const skin = made({ lit });
  group.add(new Parts()
    .add(sawn([[-DEEP / 2, 0], [DEEP / 2 + 0.024, 0], [DEEP / 2 + 0.024, BACK], [DEEP / 2, BACK], [-DEEP / 2, FRONT]], WIDE, 0.003).rotateY(Math.PI / 2).translate(X, 0, 0), 'walnut')
    // A drawer nobody opens.
    .add(turned([[0.0045, 0], [0.0045, 0.006], [0.0085, 0.01], [0.0085, 0.015], [0, 0.017]], 20).rotateZ(-Math.PI / 2).translate(X + WIDE / 2, 0.034, -0.07), 'brass')
    // The ink.
    .add(turned([[0, 0], [0.031, 0], [0.034, 0.004], [0.034, 0.034], [0.025, 0.044], [0.018, 0.047], [0.018, 0.052]], 36).translate(0.2, 0, 0.012), INK)
    .add(turned([[0.0205, 0.05], [0.0215, 0.053], [0.0215, 0.063], [0.017, 0.069], [0.006, 0.072], [0.0045, 0.076], [0.0065, 0.081], [0.004, 0.086], [0, 0.087]], 32).translate(0.2, 0, 0.012), 'brass')
    .mesh(skin));

  const board = new THREE.Group();
  board.position.set(X, (FRONT + BACK) / 2, 0);
  board.rotation.x = LEAN;
  board.add(new Parts()
    .box([-WIDE / 2 + 0.018, -0.004, -DEEP / 2 + 0.014], [WIDE / 2 - 0.018, 0.0012, DEEP / 2 - 0.018], 'oxblood')
    .add(cushion(WIDE - 0.03, 0.013, 0.01, 0.003, 2).translate(0, 0.005, DEEP / 2 - 0.004), 'walnut')
    .box([-ACROSS / 2, 0.0012, MIDDLE - DOWN / 2], [ACROSS / 2, 0.0028, MIDDLE + DOWN / 2], 'paper')
    .mesh(skin));
  const picture = new Picture(724, 1024, letter);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(ACROSS, DOWN).rotateX(-Math.PI / 2).translate(0, 0.0034, MIDDLE), made({ map: picture.map, lit }));
  top.receiveShadow = true;
  board.add(top);
  const line = new Parts().add(bent(HAND, 0.00075, 180, 5), INK).mesh(skin);
  line.visible = false;
  board.add(line);
  const long = line.geometry.index?.count ?? line.geometry.getAttribute('position').count;
  group.add(board);

  const pen = new THREE.Group();
  pen.add(new Parts()
    .add(turned([[0, 0], [0.0014, 0.005], [0.0034, 0.019], [0.0034, 0.024]], 14), 'brass')
    .add(turned([[0.0036, 0.021], [0.0056, 0.028], [0.0062, 0.052], [0.0056, 0.088], [0.004, 0.128], [0.0026, 0.15], [0, 0.152]], 18), 'panel')
    .add(rod([0, 0.026, 0], [0, 0.0295, 0], 0.0066, 18), 'brass')
    .mesh(skin));
  board.add(pen);

  const up = new THREE.Vector3(0, 1, 0);
  const lying = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0.07, 0.02, -1).normalize());
  const writing = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0.42, 0.78, 0.3).normalize());
  const rest = new THREE.Vector3(0.112, 0.0075, 0.075);
  const lift = new Spring(70, 9);
  const run = new Run(1.5);
  const set = () => {
    const t = run.on ? run.at : 0;
    // Over to the line, along it, and back to where it was.
    const [there, along] = [ease(Math.min(1, t / 0.22)) * (1 - ease(Math.max(0, (t - 0.78) / 0.22))), Math.min(1, Math.max(0, (t - 0.22) / 0.5))];
    const [x, y, z] = HAND[Math.round(along * (HAND.length - 1))]!;
    pen.position.set(rest.x + (x - rest.x) * there, rest.y + lift.at * (1 - there) + (y - rest.y) * there + Math.sin(there * Math.PI) * 0.03, rest.z + (z - rest.z) * there);
    pen.quaternion.slerpQuaternions(lying, writing, there);
    if (!run.on) return;
    line.visible = along > 0;
    line.geometry.setDrawRange(0, Math.round((long * along) / 3) * 3);
  };
  set();
  return {
    group,
    look: { at: [0, 0.085, 0.01], wide: 0.46, high: 0.27, nod: 0.6 },
    reach: (on) => (lift.goal = on ? 0.012 : 0),
    hear({ page, write }) {
      if (page) {
        picture.show(page.it, page.w, page.h, '#fffdf8');
        line.visible = false;
      }
      if (write) run.start();
    },
    update(_, dt) {
      const moves = [lift.step(dt), run.step(dt)].some(Boolean);
      set();
      if (!run.on && line.visible) line.geometry.setDrawRange(0, long);
      return moves;
    },
  };
}
