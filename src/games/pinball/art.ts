import * as THREE from 'three';
import { lettering } from '../../casa/shell';
import { dice } from '../../lib/dice';
import { hill } from '../patterns';
import { suit } from '../suits';
import { tram } from '../tram';
import { BUMPERS, LANE, LANES, SIZE, SPINNER, STAR, TARGETS, VIEW, WORD } from './board';

/** What is printed on the machine: Lisbon on the board, seven hills on the glass, and the numbers. */

type Draw = CanvasRenderingContext2D;
const MID = LANE / 2;
/** Points on the canvas for each metre of the board. */
const K = 2000;
const [W, H] = [SIZE.wide * K, SIZE.long * K];
const [CREAM, GOLD, RED, NIGHT] = ['#f6e7c1', '#f2b134', '#c8331f', '#152436'];

/** A light under the board: where it is, how large, and in which colour. */
export interface Lamp {
  id: string;
  at: readonly [x: number, y: number];
  r: number;
  colour: string;
  text?: string;
}
/** All the lights, in the order of how they are drawn. */
export const LAMPS: readonly Lamp[] = [
  ...TARGETS.map(({ id, letter, x, y, out }) => ({ id, at: [x + out * 0.036, y] as const, r: 0.0145, colour: '#ffcf4a', text: letter })),
  ...LANES.map(({ id, at: [x] }) => ({ id, at: [x, 0.825] as const, r: 0.013, colour: '#ff7a3c' })),
  ...[2, 3, 4, 5].map((n, i) => ({ id: `times ${n}`, at: [MID + (i - 1.5) * 0.042, 0.352 + Math.abs(i - 1.5) * -0.008] as const, r: 0.0155, colour: '#7fd6ff', text: `${n}×` })),
  { id: 'again', at: [MID, 0.092], r: 0.021, colour: '#ff5a3c', text: 'AGAIN' },
];

const at = (x: number, y: number): [number, number] => [x * K, (SIZE.long - y) * K];
const disc = (g: Draw, x: number, y: number, r: number, colour: string) => {
  g.fillStyle = colour;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const path = (g: Draw, points: readonly (readonly [number, number])[]) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
};

/** The bridge over the river, which is red. */
function bridge(g: Draw, y: number, s: number): void {
  g.strokeStyle = g.fillStyle = '#b5321f';
  g.lineWidth = 9 * s;
  path(g, [[-20, y], [W + 20, y]]);
  g.stroke();
  for (const x of [W * 0.24, W * 0.7]) {
    g.fillRect(x - 9 * s, y - 150 * s, 7 * s, 250 * s);
    g.fillRect(x + 6 * s, y - 150 * s, 7 * s, 250 * s);
    for (const up of [-140, -90, -40]) g.fillRect(x - 9 * s, y + up * s, 22 * s, 6 * s);
  }
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(-20, y - 60 * s);
  g.quadraticCurveTo(W * 0.12, y - 40 * s, W * 0.24, y - 146 * s);
  g.quadraticCurveTo(W * 0.47, y + 110 * s, W * 0.7, y - 146 * s);
  g.quadraticCurveTo(W * 0.86, y - 20 * s, W + 20, y - 40 * s);
  g.stroke();
  g.lineWidth = 1.6 * s;
  for (let x = W * 0.24 + 20; x < W * 0.7; x += 20) {
    const t = (x - W * 0.24) / (W * 0.46);
    const top = (1 - t) ** 2 * (y - 146 * s) + 2 * t * (1 - t) * (y + 110 * s) + t * t * (y - 146 * s);
    if (top > y) continue;
    path(g, [[x, top], [x, y]]);
    g.stroke();
  }
}

/** A small boat with one sail. */
function boat(g: Draw, x: number, y: number, s: number, colour: string): void {
  g.fillStyle = '#4a2a1a';
  path(g, [[x - 42 * s, y], [x + 46 * s, y - 8 * s], [x + 30 * s, y + 16 * s], [x - 32 * s, y + 16 * s]]);
  g.fill();
  g.fillStyle = colour;
  path(g, [[x - 2 * s, y - 6 * s], [x - 6 * s, y - 92 * s], [x + 44 * s, y - 14 * s]]);
  g.fill();
}

export const field = (): THREE.CanvasTexture => lettering(W, H, (g) => {
  // An evening: dark at the top, and warm where the sun has just gone.
  const sky = g.createLinearGradient(0, 0, 0, at(0, 0.44)[1]);
  sky.addColorStop(0, '#14263d');
  sky.addColorStop(0.42, '#3a3a5c');
  sky.addColorStop(0.7, '#b4553c');
  sky.addColorStop(1, '#e09a45');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const random = dice(8);
  for (let i = 0; i < 70; i++) disc(g, random() * W, random() * 420, 1.5 + random() * 2.5, 'rgb(255 240 205 / 0.75)');
  disc(g, ...at(MID, 0.7), 285, '#e8913a');
  disc(g, ...at(MID, 0.7), 262, '#f0a748');
  // The town, from its highest hill down to the river.
  hill(g, W, at(0, 0.36)[1], at(0, 0.62)[1], 14, 1.75, 0.72);
  // The river.
  const [, shore] = at(0, 0.335);
  g.fillStyle = '#1d4a63';
  g.fillRect(0, shore, W, H - shore);
  for (let i = 0; i < 130; i++) {
    const y = shore + 14 + (i / 130) ** 1.2 * (H - shore);
    g.fillStyle = i % 5 ? 'rgb(120 180 190 / 0.2)' : 'rgb(240 170 80 / 0.36)';
    g.beginPath();
    g.ellipse(random() * W, y, 24 + random() * 60, 2.6, 0, 0, 7);
    g.fill();
  }
  bridge(g, shore + 26, 1);
  boat(g, 300, at(0, 0.215)[1], 1, CREAM);
  boat(g, 640, at(0, 0.27)[1], 0.7, '#e9a24a');
  g.fillStyle = CREAM;
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  // Rings around whatever counts.
  for (const { at: [x, y], r } of BUMPERS) {
    const [a, b] = at(x, y);
    disc(g, a, b, r * K + 34, NIGHT);
    disc(g, a, b, r * K + 28, GOLD);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = RED;
      g.beginPath();
      g.moveTo(a, b);
      g.arc(a, b, r * K + 28, (i / 8) * Math.PI, ((i + 0.5) / 8) * Math.PI);
      g.fill();
    }
  }
  {
    const [a, b] = at(...STAR.at);
    disc(g, a, b, 62, NIGHT);
    disc(g, a, b, 56, CREAM);
    g.fillStyle = RED;
    path(g, Array.from({ length: 10 }, (_, i) => [a + Math.sin((i / 5) * Math.PI) * (i % 2 ? 22 : 54), b - Math.cos((i / 5) * Math.PI) * (i % 2 ? 22 : 54)] as const));
    g.fill();
    const [c, d] = at(...VIEW.at);
    disc(g, c, d, 58, NIGHT);
    disc(g, c, d, 52, GOLD);
    disc(g, c, d, 36, '#0c0a09');
    g.save();
    g.translate(c - 88, d + 6);
    g.rotate(-Math.PI / 2);
    label(g, 'MIRADOURO', 0, 0, 25);
    label(g, '1000', 0, 32, 30);
    g.restore();
    // The rails up the hill.
    const [e, f] = at(SPINNER.at[0], 0.6);
    g.strokeStyle = '#d9d2c0';
    g.lineWidth = 5;
    for (const s of [-1, 1]) {
      path(g, [[e + s * 20, f + 130], [e + s * 20, f - 330]]);
      g.stroke();
    }
    g.fillStyle = '#6a4630';
    for (let y = f + 120; y > f - 330; y -= 26) g.fillRect(e - 32, y, 64, 8);
    tram(g, e + 4, f + 190, 92);
  }
  // The lights when they are off.
  for (const { at: [x, y], r, colour, text } of LAMPS) {
    const [a, b] = at(x, y);
    disc(g, a, b, r * K + 6, NIGHT);
    disc(g, a, b, r * K, `color-mix(in oklab, ${colour} 46%, #3a2a20)`);
    g.fillStyle = NIGHT;
    g.font = `700 ${text === 'AGAIN' ? 21 : 34}px "Besley Variable"`;
    if (text) g.fillText(text, a, b + 2);
  }
  // Out here, nothing can be saved any more.
  for (const x of [0.021, LANE - 0.021]) {
    const [a, b] = at(x, 0.29);
    for (let i = 0; i < 3; i++) {
      path(g, [[a - 13, b - i * 30], [a, b + 16 - i * 30], [a + 13, b - i * 30]]);
      g.lineWidth = 7;
      g.strokeStyle = CREAM;
      g.stroke();
    }
  }
  // The lane the ball comes up.
  g.fillStyle = 'rgb(20 28 40 / 0.62)';
  g.fillRect(LANE * K, at(0, 0.79)[1], W - LANE * K, H);
  for (let i = 0; i < 9; i++) {
    const [a, b] = at((LANE + SIZE.wide) / 2, 0.2 + i * 0.06);
    path(g, [[a - 14, b + 12], [a, b - 12], [a + 14, b + 12]]);
    g.lineWidth = 6;
    g.strokeStyle = i % 2 ? GOLD : CREAM;
    g.stroke();
  }
});

/** Letters with a dark edge, so that they can be read on anything. */
function label(g: Draw, text: string, x: number, y: number, size: number, colour = CREAM): void {
  g.font = `700 ${size}px "Besley Variable"`;
  g.lineJoin = 'round';
  g.lineWidth = size * 0.24;
  g.strokeStyle = NIGHT;
  g.strokeText(text, x, y);
  g.fillStyle = colour;
  g.fillText(text, x, y);
}

/** Two cards at the bottom, that tell how it works. */
export const card = (side: 0 | 1): THREE.CanvasTexture => lettering(420, 260, (g) => {
  g.fillStyle = CREAM;
  g.fillRect(0, 0, 420, 260);
  g.strokeStyle = RED;
  g.lineWidth = 6;
  g.strokeRect(10, 10, 400, 240);
  g.fillStyle = '#2a1a12';
  g.textAlign = 'center';
  const lines = side ? ['Finish the word', WORD, 'and play the same', 'ball again'] : ['All three lanes', 'and everything', 'counts more', '5 balls'];
  lines.forEach((t, i) => {
    const large = t === WORD;
    g.fillStyle = large ? RED : '#2a1a12';
    g.font = large ? '700 52px "Besley Variable"' : '600 38px "EB Garamond Variable"';
    g.fillText(t, 210, 66 + i * 52);
  });
});

/** The glass at the back. */
export const glass = (): THREE.CanvasTexture => {
  const [w, h] = [810, 930];
  return lettering(w, h, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    for (const [t, c] of [[0, '#101c33'], [0.4, '#33365c'], [0.62, '#b0503c'], [0.8, '#eaa04a']] as const) sky.addColorStop(t, c);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const random = dice(3);
    for (let i = 0; i < 60; i++) disc(g, random() * w, random() * 330, 1 + random() * 2.4, 'rgb(255 244 214 / 0.85)');
    disc(g, w * 0.5, 440, 236, '#ffb84a');
    disc(g, w * 0.5, 440, 210, '#ffd070');
    hill(g, w, 770, 470, 27, 1.35, 0.94);
    // The street the tram comes down on.
    g.fillStyle = '#3b3440';
    path(g, [[w * 0.36, 560], [w * 0.64, 560], [w * 0.95, h], [w * 0.05, h]]);
    g.fill();
    g.strokeStyle = '#c9c2b4';
    g.lineWidth = 7;
    for (const s of [-1, 1]) {
      path(g, [[w / 2 + s * 50, 560], [w / 2 + s * 180, h]]);
      g.stroke();
    }
    tram(g, w / 2, 690, 330);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.translate(w / 2, 128);
    g.transform(1, -0.05, 0, 1, 0, 0);
    label(g, 'SETE COLINAS', 0, 0, 82, GOLD);
    g.restore();
    for (let i = 0; i < 7; i++) suit(g, 2, w / 2 + (i - 3) * 62, 222 - (i - 3) * 2, 26);
    // Room for the numbers.
    g.fillStyle = '#0f1520';
    g.fillRect(0, h - 154, w, 154);
    g.fillStyle = GOLD;
    g.fillRect(0, h - 158, w, 5);
  });
};

/** The numbers: six wheels, which ball it is, and what else there is to say. Only drawn again when something changes. */
export class Numbers {
  readonly map: THREE.CanvasTexture;
  private g: Draw;
  private was = '';
  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = 810;
    canvas.height = 150;
    this.g = canvas.getContext('2d')!;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.generateMipmaps = true;
  }
  /** True if there was something new. */
  show(points: number, says: string): boolean {
    const now = `${points} ${says}`;
    if (now === this.was) return false;
    this.was = now;
    const { g } = this;
    g.fillStyle = '#0f1520';
    g.fillRect(0, 0, 810, 150);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [...String(Math.min(999_999, points)).padStart(6, '0')].forEach((n, i) => {
      const x = 28 + i * 76;
      const wheel = g.createLinearGradient(0, 18, 0, 132);
      for (const [t, c] of [[0, '#8f8468'], [0.35, '#f8eccb'], [0.65, '#f8eccb'], [1, '#8f8468']] as const) wheel.addColorStop(t, c);
      g.fillStyle = wheel;
      g.fillRect(x, 18, 68, 114);
      g.fillStyle = '#1b1512';
      g.font = '700 84px "Besley Variable"';
      g.fillText(n, x + 34, 80);
    });
    g.fillStyle = says === 'TILT' ? '#ff6a48' : '#ffd27a';
    g.font = `700 ${says.length > 7 ? 40 : 54}px "Besley Variable"`;
    g.fillText(says, 646, 78);
    this.map.needsUpdate = true;
    return true;
  }
}
