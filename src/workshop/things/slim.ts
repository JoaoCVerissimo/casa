import * as THREE from 'three';
import { Picture, Spring, type Gadget } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { cushion, ring, rod, sawn, stepped, turned } from '../../casa/shapes';
import { made, probe } from '../stuff';

/** How many bytes there are on the tray. */
export type SlimNews = { weigh?: number };

/** The middle of the dial, how large it is, and how high the tray stands above it. */
const [UP, FACE, TRAY] = [0.146, 0.074, 0.268];
/** From ten kilobytes to a hundred megabytes, most of the way around. */
const [LEAST, MOST, FROM, TO] = [4, 8, 2.35, -2.35];
const MARKS = ['10 KB', '100 KB', '1 MB', '10 MB', '100 MB'];
const share = (weight: number) => Math.min(1, Math.max(0, (Math.log10(Math.max(1, weight)) - LEAST) / (MOST - LEAST)));

function dial(g: CanvasRenderingContext2D, w: number): void {
  g.fillStyle = '#f7edd6';
  g.fillRect(0, 0, w, w);
  g.translate(w / 2, w / 2);
  g.strokeStyle = g.fillStyle = '#2a1c10';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `600 ${w * 0.062}px Georgia, serif`;
  for (let i = LEAST; i <= MOST; i++)
    for (let n = 1; n < (i === MOST ? 2 : 10); n++) {
      const a = FROM + (TO - FROM) * share(n * 10 ** i);
      const [x, y] = [-Math.sin(a), -Math.cos(a)];
      const deep = n === 1 ? 0.1 : n === 5 ? 0.07 : 0.045;
      g.lineWidth = w * (n === 1 ? 0.011 : 0.005);
      g.beginPath();
      g.moveTo(x * w * 0.455, y * w * 0.455);
      g.lineTo(x * w * (0.455 - deep), y * w * (0.455 - deep));
      g.stroke();
      if (n === 1) g.fillText(MARKS[i - LEAST]!, x * w * 0.236, y * w * 0.286);
    }
  g.lineWidth = w * 0.004;
  g.beginPath();
  g.arc(0, 0, w * 0.462, 0, Math.PI * 2);
  g.stroke();
}

/** A letter scale. Its pointer knows how heavy a file is. */
export function slim(): Gadget<SlimNews> {
  const group = new THREE.Group();
  const lit = probe('slim');
  const skin = made({ lit });
  group.add(new Parts()
    .add(cushion(0.2, 0.024, 0.13, 0.008, 3).translate(0, 0.012, 0), 'walnut')
    .add(turned([[0.05, 0.024], [0.05, 0.029], [0.038, 0.034], [0.022, 0.042], [0.015, 0.056], [0.014, 0.07]], 36), 'brass')
    // The house of the dial, open in front.
    .add(stepped([[0, -0.021], [FACE - 0.006, -0.021], [FACE + 0.006, -0.012], [FACE + 0.006, 0.013], [FACE, 0.013], [FACE, 0.008], [0, 0.008]], 56).rotateX(Math.PI / 2).translate(0, UP, 0), 'green')
    .add(ring(FACE + 0.002, 0.0042, 56, 10).translate(0, UP, 0.0135), 'brass')
    .add(turned([[0.013, UP + FACE + 0.002], [0.013, UP + FACE + 0.012], [0.009, UP + FACE + 0.016], [0, UP + FACE + 0.016]], 24), 'brass')
    .mesh(skin));
  const plate = new Picture(640, 640, dial);
  const face = new THREE.Mesh(new THREE.CircleGeometry(FACE, 56).translate(0, UP, 0.0085), made({ map: plate.map, lit }));
  face.receiveShadow = true;
  group.add(face);

  const hand = new THREE.Group();
  hand.position.set(0, UP, 0.0112);
  hand.add(new Parts()
    .add(sawn([[-0.0022, -0.018], [0.0022, -0.018], [0.0016, 0.03], [0.0005, 0.0655], [-0.0005, 0.0655], [-0.0016, 0.03]], 0.0012), 'dark')
    .add(turned([[0.0062, 0], [0.0062, 0.0022], [0.003, 0.0042], [0, 0.0046]], 24).rotateX(Math.PI / 2), 'brass')
    .mesh(skin));
  group.add(hand);

  const tray = new THREE.Group();
  tray.add(new Parts()
    .add(rod([0, -0.05, 0], [0, 0, 0], 0.0052, 16), 'brass')
    .add(turned([[0.012, -0.006], [0.02, -0.001], [0.082, 0.001], [0.089, 0.005], [0.0905, 0.0085], [0.088, 0.0085], [0.081, 0.004], [0, 0.0035]], 52), 'brass')
    .mesh(skin));
  // Letters, one on top of the other. How many there are says how much there is to carry.
  const letters = Array.from({ length: 6 }, (_, i) => {
    const it = new Parts().add(cushion(0.118, 0.0068, 0.082, 0.0024, 2).rotateY(((i * 41) % 7) * 0.045 - 0.13).translate(((i * 5) % 3) * 0.002 - 0.002, 0.0075 + i * 0.0069, 0), i % 3 === 1 ? 'crate' : 'paper').mesh(skin);
    tray.add(it);
    return it;
  });
  group.add(tray);

  const turn = new Spring(34, 5);
  const press = new Spring(90, 9);
  let weight = 180_000;
  turn.at = turn.goal = share(weight);
  const set = () => {
    hand.rotation.z = FROM + (TO - FROM) * turn.at;
    tray.position.y = TRAY - turn.at * 0.012 - press.at;
  };
  const load = () => letters.forEach((it, i) => (it.visible = i < 1 + Math.round(share(weight) * 5)));
  load();
  set();
  return {
    group,
    look: { at: [0, 0.16, 0], wide: 0.32, high: 0.34, nod: 0.16 },
    // A finger on the tray.
    reach: (on) => {
      press.goal = on ? 0.006 : 0;
      turn.goal = share(weight) + (on ? 0.07 : 0);
    },
    hear({ weigh }) {
      if (weigh === undefined) return;
      weight = weigh;
      turn.goal = share(weight);
      load();
    },
    update(_, dt) {
      const moves = [turn.step(dt), press.step(dt)].some(Boolean);
      set();
      return moves;
    },
  };
}
