import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { cushion, knob } from '../../casa/shapes';
import { Picture, Spring, type Gadget } from '../../casa/gadget';
import { lettersFor } from '../../casa/dom';
import { made, probe } from '../stuff';

/** Which drawer somebody has pulled out, counted from the top. */
export type DrawerNews = { open: number };

const WORDS = ['{ json }', 'a | b', 'base64', '# # #', '1970'];
/** Half as wide, the height of one drawer, where the first one begins, and how deep they are. */
const [W, HIGH, FROM, D] = [0.15, 0.068, 0.034, 0.21];
const FRONT = 0.12;
const TOP = FROM + WORDS.length * HIGH;
/** How far one of them comes out. */
const OUT = 0.105;

/** A small cabinet for small things, with a label on every drawer. */
export function drawer(): Gadget<DrawerNews> {
  const group = new THREE.Group();
  const lit = probe('drawer');
  const skin = made({ lit });
  const still = new Parts();
  // Feet, a foot board, two sides, a back and a lid. It is hollow, because somebody is going to look into it.
  for (const x of [-W + 0.01, W - 0.01]) for (const z of [-FRONT + 0.022, FRONT - 0.022]) still.add(new THREE.CylinderGeometry(0.013, 0.01, 0.014, 18).translate(x, 0.007, z), 'brass');
  still.add(cushion(W * 2 + 0.036, 0.02, FRONT * 2 + 0.026, 0.005, 2).translate(0, 0.023, 0), 'walnut', 0);
  for (const s of [-1, 1]) still.box([s * W, FROM, -FRONT], [s * (W + 0.011), TOP, FRONT - 0.002], 'walnut', 1);
  still.box([-W, FROM, -FRONT], [W, TOP, -FRONT + 0.008], 'dark', 0);
  for (let i = 0; i <= WORDS.length; i++) still.box([-W, FROM + i * HIGH - 0.003, -FRONT + 0.008], [W, FROM + i * HIGH + 0.003, FRONT - 0.004], 'dark', 0);
  still.add(cushion(W * 2 + 0.04, 0.02, FRONT * 2 + 0.03, 0.006, 2).translate(0, TOP + 0.01, 0), 'walnut', 0);
  // What did not fit: a folding rule, and a pencil.
  still.box([-0.1, TOP + 0.02, -0.03], [0.05, TOP + 0.03, -0.012], 'crate', 0).box([-0.085, TOP + 0.03, -0.029], [0.055, TOP + 0.036, -0.013], 'crate', 0);
  still.add(new THREE.CylinderGeometry(0.0038, 0.0038, 0.14, 6).rotateZ(Math.PI / 2).rotateY(0.3).translate(0.03, TOP + 0.024, 0.045), 'oxblood', 0);
  group.add(still.mesh(skin));

  // All labels are on one picture, one above the other.
  const write = (g: CanvasRenderingContext2D, w: number, h: number) => {
    const one = h / WORDS.length;
    g.fillStyle = '#f1e4c6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a1c10';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `500 ${one * 0.56}px "EB Garamond Variable", Garamond, serif`;
    WORDS.forEach((word, i) => g.fillText(word, w / 2, one * (i + 0.5)));
  };
  const names = new Picture(384, 480, write);
  void lettersFor('500 54px "EB Garamond Variable"', WORDS.join('')).then(() => names.draw(write));
  const paper = made({ map: names.map, lit });

  const boxes = WORDS.map((_, i) => {
    const it = new THREE.Group();
    it.position.y = TOP - (i + 1) * HIGH;
    const [low, high] = [0.005, HIGH - 0.005];
    const p = new Parts();
    p.add(cushion(W * 2 - 0.006, high - low, 0.014, 0.003, 2).translate(0, (low + high) / 2, FRONT - 0.006), i % 2 ? 'panel' : 'walnut', 0);
    // The box behind it, open above.
    for (const s of [-1, 1]) p.box([s * (W - 0.008), low, FRONT - D], [s * (W - 0.014), high - 0.01, FRONT - 0.012], 'crate', 2);
    p.box([-W + 0.014, low, FRONT - D], [W - 0.014, high - 0.01, FRONT - D + 0.006], 'crate', 0).box([-W + 0.014, low, FRONT - D], [W - 0.014, low + 0.004, FRONT - 0.012], 'crate', 0);
    // Cards, with a few that stick out.
    for (let k = 0; k < 9; k++) p.box([-W + 0.022, low + 0.004, FRONT - 0.026 - k * 0.0195], [W - 0.022, high - (((k * 5 + i * 3) % 4) + 2.4) * 0.0035, FRONT - 0.0285 - k * 0.0195], k === (i * 2 + 1) % 9 ? 'oxblood' : 'paper', 0);
    for (const s of [-1, 1]) p.add(knob().translate(s * 0.103, HIGH / 2, FRONT + 0.001), 'brass');
    // A brass frame around the label.
    const [a, b] = [0.047, 0.0175];
    for (const s of [-1, 1]) p.box([-a, HIGH / 2 + s * b - 0.0018, FRONT], [a, HIGH / 2 + s * b + 0.0018, FRONT + 0.004], 'brass', 0).box([s * a - 0.0018, HIGH / 2 - b, FRONT], [s * a + 0.0018, HIGH / 2 + b, FRONT + 0.004], 'brass', 1);
    it.add(p.mesh(skin));
    const label = new THREE.PlaneGeometry(a * 2, b * 2);
    const uv = label.getAttribute('uv');
    for (let v = 0; v < uv.count; v++) uv.setY(v, 1 - (i + 1 - uv.getY(v)) / WORDS.length);
    const sheet = new THREE.Mesh(label.translate(0, HIGH / 2, FRONT + 0.0022), paper);
    sheet.receiveShadow = true;
    it.add(sheet);
    group.add(it);
    return { it, slide: new Spring(60, 13) };
  });

  /** None, until somebody has said which. */
  let open = -1;
  /** A hand is on it: then the one it is about comes a little further. */
  let held = false;
  const pull = () => boxes.forEach(({ slide }, i) => (slide.goal = (i === open ? OUT : 0) + (held && i === Math.max(0, open) ? 0.02 : 0)));
  return {
    group,
    look: { at: [0, 0.2, 0.05], wide: 0.42, high: 0.48, turn: 0.28, nod: 0.34 },
    reach(on) {
      held = on;
      pull();
    },
    hear({ open: which }) {
      open = which;
      pull();
    },
    update(_, dt) {
      let moves = false;
      for (const { it, slide } of boxes) {
        moves = slide.step(dt) || moves;
        it.position.z = slide.at;
      }
      return moves;
    },
  };
}
