import * as THREE from 'three';
import { bump, ease, type Gadget, Picture, Run } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { moved, rod, turned } from '../../casa/shapes';
import type { News } from '../desk';
import { made, probe } from '../stuff';

/** The box with the recipes: made of cherry, with a lid that stands open and more cards in it than anybody can cook. One of them comes up when somebody takes it. */

const WOOD = { colour: '#7c4328', grain: 'straight', depth: 0.54, gloss: 0.46 } as const;
const [WIDE, HIGH, DEEP] = [0.26, 0.125, 0.2];
const CARD = { wide: 0.22, high: 0.14 } as const;

const ruled = (title: string) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  const old = g.createLinearGradient(0, 0, w, h);
  old.addColorStop(0, '#efe2c2');
  old.addColorStop(1, '#e2d0a6');
  g.fillStyle = old;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#9c3a26';
  g.fillRect(0, h * 0.245, w, 3);
  g.fillStyle = 'rgb(66 98 132 / 0.42)';
  for (let y = h * 0.35; y < h * 0.96; y += h * 0.088) g.fillRect(0, y, w, 2);
  g.fillStyle = '#2a1a10';
  g.textBaseline = 'alphabetic';
  let size = h * 0.135;
  const font = () => (g.font = `italic 400 ${size}px "EB Garamond Variable", Garamond, serif`);
  font();
  const long = g.measureText(title).width;
  if (long > w * 0.9) {
    size *= (w * 0.9) / long;
    font();
  }
  g.fillText(title, w * 0.05, h * 0.2);
  // What is below it is not for reading. It only looks as if somebody has written it in a hurry.
  g.strokeStyle = 'rgb(42 26 16 / 0.72)';
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  for (let row = 0; row < 6; row++) {
    const y = h * (0.335 + row * 0.088);
    let x = w * 0.05;
    const end = w * [0.62, 0.48, 0.7, 0.4, 0.56, 0.3][row]!;
    while (x < end) {
      const word = 20 + ((x * 7 + row * 31) % 38);
      g.beginPath();
      for (let t = 0; t <= word; t += 3) g.lineTo(x + t, y + Math.sin(t * 0.9 + row) * 4.4 - (t % 17 === 0 ? 5 : 0));
      g.stroke();
      x += word + 13;
    }
  }
};

export function box(): Gadget<News['recipes']> {
  const lit = probe('box');
  const wood = made({ lit });
  const group = new THREE.Group();
  const [w, d, t] = [WIDE / 2, DEEP / 2, 0.011];
  const parts = new Parts();
  parts.box([-w, 0.006, -d], [w, 0.016, d], WOOD, 0);
  parts.box([-w, 0.006, d - t], [w, HIGH * 0.78, d], WOOD, 0);
  parts.box([-w, 0.006, -d], [w, HIGH, -d + t], WOOD, 0);
  for (const s of [-1, 1]) parts.box([s * w, 0.006, -d + t], [s * (w - t), HIGH * 0.9, d - t], WOOD, 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.add(moved(turned([[0.008, 0], [0.011, 0.004], [0.008, 0.008]], 12), [sx * (w - 0.02), 0, sz * (d - 0.02)]), 'brass');
  // A small frame of brass on the front, with a name in it.
  parts.box([-0.045, 0.034, d], [0.045, 0.066, d + 0.002], 'brass');
  parts.box([-0.039, 0.039, d + 0.001], [0.039, 0.061, d + 0.003], 'paper', 0);
  // The lid leans back.
  const lid = new Parts();
  lid.box([-w, 0, -0.008], [w, 0.012, DEEP - 0.008], WOOD, 0);
  for (const s of [-1, 1]) lid.box([s * w, -0.024, 0], [s * (w - t), 0, DEEP - 0.008], WOOD, 2);
  lid.box([-w, -0.024, DEEP - t - 0.008], [w, 0, DEEP - 0.008], WOOD, 0);
  const top = lid.mesh(wood);
  top.position.set(0, HIGH + 0.006, -d);
  top.rotation.x = -1.86;
  for (const s of [-0.07, 0.07]) parts.add(moved(rod([-0.016, 0, 0], [0.016, 0, 0], 0.005, 8), [s, HIGH + 0.002, -d - 0.004]), 'brass');

  // Many cards, and between them some with a tab.
  const cards = new Parts();
  for (let i = 0; i < 26; i++) {
    const z = -d + 0.024 + i * 0.0062;
    const tab = i % 6 === 2;
    const high = HIGH + 0.008 + ((i * 13) % 7) * 0.0009 + (tab ? 0.003 : 0);
    const colour = tab ? ['#a9793a', '#8c3b27', '#4d6a58', '#3e5b7a', '#a9793a'][Math.floor(i / 6)]! : ['#e6d6b0', '#ddcba2', '#eadcba'][i % 3]!;
    const skin = { colour, grain: 'mottled', depth: 0.05, gloss: 0 } as const;
    cards.add(new THREE.BoxGeometry(CARD.wide, high - 0.018, 0.0011).translate(0, (high + 0.018) / 2, z), skin);
    if (tab) cards.add(new THREE.BoxGeometry(0.04, 0.014, 0.0011).translate(-0.078 + Math.floor(i / 6) * 0.039, high + 0.006, z), skin);
  }

  const face = new Picture(880, 560, ruled('Caldo verde'));
  const card = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(CARD.wide, CARD.high).translate(0, CARD.high / 2, 0.0008), made({ map: face.map, lit }));
  const behind = new Parts().box([-CARD.wide / 2, 0, -0.0006], [CARD.wide / 2, CARD.high, 0.0006], 'paper', 0).mesh(wood);
  card.add(paper, behind);
  const [DOWN, UP] = [0.03, 0.098];
  card.position.set(0, UP, -d + 0.1);
  card.rotation.x = -0.1;
  group.add(parts.mesh(wood), top, cards.mesh(wood), card);

  const run = new Run(0.9);
  let next: string | null = null;
  let lift = 0;
  let goal = 0;
  return {
    group,
    look: { at: [0, 0.12, 0], wide: 0.42, high: 0.36, turn: 0.06, nod: 0.42 },
    reach: (on) => (goal = on ? 1 : 0),
    hear({ card: title }) {
      if (next === title) return;
      next = title;
      run.start();
    },
    update(_, dt) {
      const away = goal - lift;
      lift = Math.abs(away) < 0.004 ? goal : lift + away * (1 - Math.exp(-dt * 9));
      const was = run.at;
      const on = run.step(dt);
      // It goes down, and another one comes up.
      if (on && was < 0.5 && run.at >= 0.5 && next !== null) face.draw(ruled(next || 'Something new'));
      const gone = on ? ease(Math.min(1, bump(run.at, 0, 1) * 1.15)) : 0;
      card.position.y = DOWN + (UP - DOWN + lift * 0.014) * (1 - gone);
      return on || lift !== goal;
    },
  };
}
