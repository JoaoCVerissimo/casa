import * as THREE from 'three';
import { type Gadget, Picture, Spring } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { rod, turned } from '../../casa/shapes';
import type { News } from '../desk';
import { made, probe } from '../stuff';

/** The shopping list: a pad on a board, with a clip of brass, and a pencil that has been sharpened with the bread knife. It says what the list on the sheet says. */

const [WIDE, LONG] = [0.19, 0.27];
type Lines = News['list']['lines'];
const FIRST: Lines = ['Potatoes', 'Kale', 'Chouriço', 'Eggs', 'Lemons'].map((text, i) => ({ text, done: i === 2 }));

const written = (lines: Lines) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = '#ecdfbf';
  g.fillRect(0, 0, w, h);
  const row = h * 0.072;
  g.fillStyle = 'rgb(66 98 132 / 0.36)';
  for (let y = h * 0.235; y < h * 0.97; y += row) g.fillRect(0, y, w, 2);
  g.fillStyle = 'rgb(156 58 38 / 0.5)';
  g.fillRect(w * 0.13, 0, 2.5, h);
  g.fillStyle = '#33251b';
  g.textBaseline = 'alphabetic';
  lines.slice(0, 11).forEach(({ text, done }, i) => {
    const y = h * 0.224 + i * row;
    g.font = `italic 400 ${h * 0.056}px "EB Garamond Variable", Garamond, serif`;
    g.globalAlpha = done ? 0.55 : 0.92;
    g.fillText(text, w * 0.17, y, w * 0.78);
    if (done) {
      g.strokeStyle = '#33251b';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(w * 0.15, y - h * 0.013);
      g.lineTo(w * 0.17 + Math.min(w * 0.78, g.measureText(text).width) + 8, y - h * 0.02);
      g.stroke();
    }
    g.globalAlpha = 1;
  });
};

export function list(): Gadget<News['list']> {
  const lit = probe('list');
  const all = made({ lit });
  const group = new THREE.Group();
  const [w, l] = [WIDE / 2, LONG / 2];
  const parts = new Parts();
  parts.box([-w - 0.013, 0, -l - 0.022], [w + 0.013, 0.006, l + 0.012], { colour: '#6d4429', grain: 'straight', depth: 0.5, gloss: 0.34 }, 2);
  for (let i = 0; i < 5; i++) parts.box([-w + (i % 2) * 0.0012, 0.006 + i * 0.0012, -l], [w + (i % 3) * 0.0008, 0.0071 + i * 0.0012, l], 'paper', 0);
  // The clip.
  parts.box([-0.038, 0.012, -l - 0.014], [0.038, 0.0145, -l + 0.02], 'brass', 0);
  parts.add(rod([-0.038, 0.0165, -l - 0.006], [0.038, 0.0165, -l - 0.006], 0.0055, 12), 'brass');
  parts.add(new THREE.TorusGeometry(0.011, 0.0024, 8, 20, Math.PI).rotateX(-Math.PI / 2 + 0.5).translate(0, 0.018, -l - 0.012), 'brass');
  const page = new Picture(608, 864, written(FIRST));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, LONG).rotateX(-Math.PI / 2).translate(0, 0.0123, 0), made({ map: page.map, lit }));
  sheet.receiveShadow = true;

  const pencil = new Parts()
    .add(rod([0, 0, -0.07], [0, 0, 0.062], 0.0041, 6, 0.0041), { colour: '#8c2f20', grain: 'mottled', depth: 0.1, gloss: 0.5 })
    .add(turned([[0.0041, 0], [0.0012, 0.014]], 8).rotateX(Math.PI / 2).translate(0, 0, 0.062), { colour: '#c79a63', grain: 'straight', depth: 0.3, gloss: 0 })
    .add(turned([[0.0012, 0.014], [0, 0.0175]], 6).rotateX(Math.PI / 2).translate(0, 0, 0.062), 'iron')
    .add(rod([0, 0, -0.078], [0, 0, -0.07], 0.0044, 10), 'brass')
    .mesh(all);
  const held = new THREE.Group().add(pencil);
  held.position.set(w * 0.62, 0.0166, 0.045);
  held.rotation.y = -0.5;
  group.add(parts.mesh(all), sheet, held);

  const lift = new Spring(120, 14);
  let said = '';
  return {
    group,
    look: { at: [0, 0.01, 0], wide: 0.28, high: 0.32, nod: 0.92 },
    reach: (on) => (lift.goal = on ? 1 : 0),
    hear({ lines }) {
      const now = JSON.stringify(lines.slice(0, 11));
      if (now === said) return;
      said = now;
      page.draw(written(lines));
      lift.speed += 3;
    },
    update(_, dt) {
      const moves = lift.step(Math.min(dt, 0.05));
      held.position.y = 0.0166 + Math.max(0, lift.at) * 0.016;
      held.rotation.x = Math.max(0, lift.at) * 0.16;
      return moves;
    },
  };
}
