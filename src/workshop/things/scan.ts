import * as THREE from 'three';
import { lettersFor } from '../../casa/dom';
import { Picture, Spring, type Gadget } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { bent, cushion, ring, rod, turned } from '../../casa/shapes';
import { made, probe } from '../stuff';

/** How far somebody is with reading: from 0 to 1, or null if they have stopped. */
export type ScanNews = { share?: number | null };

/** Where the post stands, how high it is, and how large the glass. */
const [POST, UP, LENS] = [[-0.072, -0.05], 0.212, 0.05] as const;
const SERIF = '"EB Garamond Variable", Garamond, Georgia, serif';
/** What is on the page, as far as the glass shows it: the words, how far down, and how large. A lens makes its middle the largest. */
const SEEN = [['a page is', 0.3, 0.86], ['only ink', 0.55, 1.06], ['and light', 0.79, 0.86]] as const;

/** A page of a book. Nobody can read it from where they stand, so it only has lines. */
function leaf(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#efe0bd';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#5a4630';
  for (let y = 0; y < 15; y++) {
    const top = h * 0.1 + y * h * 0.055;
    let x = w * (y === 0 || y === 8 ? 0.16 : 0.1);
    const end = w * (y === 7 || y === 14 ? 0.55 : 0.9);
    for (let n = y * 5; x < end; n++) {
      const long = w * (0.03 + ((n * 37) % 11) * 0.008);
      g.fillRect(x, top, Math.min(long, end - x), h * 0.014);
      x += long + w * 0.018;
    }
  }
}
/** What somebody sees in the glass: the same page, and much larger. */
function larger(g: CanvasRenderingContext2D, w: number): void {
  const light = g.createRadialGradient(w * 0.4, w * 0.34, w * 0.06, w / 2, w / 2, w * 0.54);
  light.addColorStop(0, '#fbf0d6');
  light.addColorStop(0.75, '#eddcb4');
  light.addColorStop(1, '#b89a66');
  g.fillStyle = light;
  g.fillRect(0, 0, w, w);
  g.fillStyle = '#2c1d10';
  g.textAlign = 'center';
  g.font = `500 ${w * 0.235}px ${SERIF}`;
  for (const [line, y, size] of SEEN) {
    g.save();
    g.translate(w / 2, w * y);
    g.scale(size, size);
    g.fillText(line, 0, 0);
    g.restore();
  }
}

/** A reading glass on a stand, above a page that lies on its foot. */
export function scan(): Gadget<ScanNews> {
  const group = new THREE.Group();
  const lit = probe('scan');
  const skin = made({ lit });
  group.add(new Parts()
    .add(cushion(0.19, 0.016, 0.15, 0.006, 3).translate(0, 0.008, 0), 'walnut')
    .add(turned([[0.02, 0.015], [0.02, 0.02], [0.013, 0.025], [0.0075, 0.036], [0.0052, 0.05]], 28).translate(POST[0], 0, POST[1]), 'brass')
    .add(rod([POST[0], 0.04, POST[1]], [POST[0], UP, POST[1]], 0.0048, 14), 'brass')
    .add(turned([[0.005, UP - 0.002], [0.009, UP + 0.003], [0.0095, UP + 0.009], [0.006, UP + 0.015], [0, UP + 0.0165]], 20).translate(POST[0], 0, POST[1]), 'brass')
    .mesh(skin));
  const page = new Picture(512, 400, leaf);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.1).rotateX(-Math.PI / 2).rotateY(0.07).translate(0.02, 0.0168, 0.016), made({ map: page.map, lit }));
  sheet.receiveShadow = true;
  group.add(sheet);

  // The arm turns around the post, and the glass at its end looks at whoever stands there.
  const arm = new THREE.Group();
  arm.position.set(POST[0], 0.156, POST[1]);
  const holder = new Parts();
  holder.add(turned([[0.0055, -0.011], [0.0095, -0.009], [0.0095, 0.009], [0.0055, 0.011]], 20), 'brass');
  holder.add(bent([[0.006, 0, 0.002], [0.016, 0, 0.012], [0.024, 0, 0.024], [0.03, -0.004, 0.036]], 0.0034, 16, 10), 'brass');
  arm.add(holder.mesh(skin));
  const head = new THREE.Group();
  head.position.set(0.078, -0.014, 0.06);
  head.rotation.x = -0.62;
  const rim = new Parts();
  rim.add(ring(LENS, 0.0046, 56, 12), 'brass').add(ring(LENS - 0.0035, 0.0028, 56, 8).translate(0, 0, -0.004), 'iron');
  rim.add(turned([[0.0036, 0], [0.0062, 0.003], [0.0062, 0.01], [0.004, 0.014]], 16).rotateZ(Math.PI / 2).translate(-LENS + 0.001, 0, 0), 'brass');
  head.add(rim.mesh(skin));
  const seen = new Picture(512, 512, larger);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(LENS - 0.002, 48), made({ map: seen.map, lit }));
  head.add(lens);
  arm.add(head);
  group.add(arm);
  void lettersFor(`500 40px ${SERIF}`, SEEN.map(([line]) => line).join('')).then(() => seen.draw(larger));

  const swing = new Spring(46, 9);
  const nod = new Spring(60, 10);
  const set = () => {
    arm.rotation.y = swing.at;
    head.rotation.x = -0.62 + nod.at;
  };
  set();
  return {
    group,
    look: { at: [0.005, 0.1, 0.01], wide: 0.3, high: 0.27, nod: 0.5 },
    reach: (on) => void (nod.goal = on ? 0.16 : 0),
    hear({ share }) {
      if (share === undefined) return;
      // Along the lines, from left to right, a few times for the whole of it.
      swing.goal = share === null || share >= 1 ? 0 : 0.2 - ((share * 6) % 1) * 0.4;
    },
    update(_, dt) {
      const moving = [swing.step(dt), nod.step(dt)].some(Boolean);
      if (moving) set();
      return moving;
    },
  };
}
