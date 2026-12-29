import * as THREE from 'three';
import { lettering } from './shell';
import { dice } from '../lib/dice';

/** The wool it is made of: the field and its edge, the borders, and what the flowers are made of. */
const WOOL = {
  red: ['#7d1f1e', '#4d1214', '#1c2540', '#e2cfa4', '#bb8a3c', '#b4574a', '#3f6464'],
  blue: ['#24405a', '#17293b', '#6f2320', '#e2cfa4', '#bb8a3c', '#b4684a', '#5d7a68'],
} as const;

/** An oriental rug, knotted by a loop. Four quarters that mirror each other, as they should. */
export function rug(wide: number, deep: number, wool: keyof typeof WOOL = 'red'): THREE.CanvasTexture {
  const W = 2048;
  const H = Math.round((W * deep) / wide);
  const [red, dark, navy, cream, gold, rose, teal] = WOOL[wool];
  return lettering(W, H, (g) => {
    const fill = (c: string, inset: number) => {
      g.fillStyle = c;
      g.fillRect(inset, inset, W - inset * 2, H - inset * 2);
    };
    // The fringe, and then frames inside frames.
    fill(cream, 0);
    g.fillStyle = dark;
    for (let y = 0; y < H; y += 7) for (const x of [0, W - 26]) g.fillRect(x, y, 26, 2.5);
    g.fillStyle = navy;
    g.fillRect(26, 0, W - 52, H);
    const frame = (c: string, inset: number) => {
      g.fillStyle = c;
      g.fillRect(26 + inset, inset, W - 52 - inset * 2, H - inset * 2);
    };
    frame(gold, 14);
    frame(navy, 20);
    frame(cream, 58);
    frame(red, 64);
    frame(cream, 214);
    frame(navy, 220);
    frame(gold, 262);
    frame(red, 268);

    const flower = (x: number, y: number, r: number, petals: string, heart: string, n = 8, turn = 0) => {
      g.fillStyle = petals;
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * Math.PI * 2;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.44, r * 0.25, a, 0, 7);
        g.fill();
      }
      g.fillStyle = heart;
      g.beginPath();
      g.arc(x, y, r * 0.3, 0, 7);
      g.fill();
    };
    const leaf = (x: number, y: number, long: number, a: number, c: string) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(long * 0.5, -long * 0.3, long, 0);
      g.quadraticCurveTo(long * 0.5, long * 0.3, 0, 0);
      g.fill();
      g.restore();
    };
    /** Something every so often, all the way around, `inset` from the edge. */
    const around = (inset: number, every: number, draw: (x: number, y: number, i: number, turn: number) => void) => {
      const [x0, y0, x1, y1] = [26 + inset, inset, W - 26 - inset, H - inset];
      const nx = Math.round((x1 - x0) / every);
      const ny = Math.round((y1 - y0) / every);
      for (let i = 0; i < nx; i++) for (const [y, t] of [[y0, 0], [y1, Math.PI]] as const) draw(x0 + ((i + 0.5) * (x1 - x0)) / nx, y, i, t);
      for (let i = 0; i < ny; i++) for (const [x, t] of [[x0, -Math.PI / 2], [x1, Math.PI / 2]] as const) draw(x, y0 + ((i + 0.5) * (y1 - y0)) / ny, i, t);
    };
    around(39, 34, (x, y, i) => flower(x, y, 12, i % 2 ? rose : cream, gold, 4, Math.PI / 4));
    around(241, 40, (x, y, i) => flower(x, y, 14, i % 2 ? cream : rose, gold, 4));
    around(139, 122, (x, y, i, turn) => {
      for (const s of [-1, 1]) {
        leaf(x + Math.cos(turn) * s * 34, y + Math.sin(turn) * s * 34, 40, turn + (s > 0 ? -0.6 : Math.PI + 0.6), teal);
        leaf(x + Math.cos(turn) * s * 34, y + Math.sin(turn) * s * 34, 40, turn + (s > 0 ? 0.6 : Math.PI - 0.6), gold);
      }
      flower(x, y, i % 2 ? 44 : 34, i % 2 ? cream : rose, i % 2 ? navy : gold, 8, 0.4);
      if (i % 2) flower(x, y, 24, navy, gold, 6);
    });

    // The field: vines and flowers, and a medallion in the middle.
    g.save();
    g.beginPath();
    g.rect(26 + 268, 268, W - 52 - 536, H - 536);
    g.clip();
    const random = dice(77);
    const [cx, cy] = [W / 2, H / 2];
    const quarter = (draw: () => void) => {
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
        g.save();
        g.translate(cx, cy);
        g.scale(sx, sy);
        draw();
        g.restore();
      }
    };
    const spots = Array.from({ length: 46 }, () => [random() * (W / 2 - 300), random() * (H / 2 - 270), 13 + random() * 17, random()] as const);
    quarter(() => {
      g.strokeStyle = 'rgb(226 207 164 / .38)';
      g.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(120 + i * 130, 0);
        for (let y = 0; y < H / 2; y += 60) g.quadraticCurveTo(120 + i * 130 + (y % 120 ? 60 : -60), y + 30, 120 + i * 130, y + 60);
        g.stroke();
      }
      for (const [x, y, r, k] of spots) {
        leaf(x, y, r * 2, k * 6, teal);
        leaf(x, y, r * 1.8, k * 6 + 2.4, gold);
        flower(x, y, r, k < 0.35 ? cream : k < 0.7 ? rose : navy, k < 0.7 ? navy : cream, 6, k);
      }
    });
    const rose_ = (r: number, lobes: number, deepness: number, c: string) => {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * Math.PI * 2;
        const out = r * (1 + deepness * Math.abs(Math.cos((a * lobes) / 2)));
        g.lineTo(cx + Math.cos(a) * out * 1.28, cy + Math.sin(a) * out);
      }
      g.fill();
    };
    const big = (H / 2 - 268) * 0.72;
    rose_(big, 16, 0.12, cream);
    rose_(big * 0.96, 16, 0.12, navy);
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * Math.PI * 2;
      flower(cx + Math.cos(a) * big * 1.05, cy + Math.sin(a) * big * 0.83, big * 0.1, i % 2 ? rose : cream, gold, 6, a);
    }
    rose_(big * 0.6, 12, 0.14, gold);
    rose_(big * 0.57, 12, 0.14, red);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      leaf(cx + Math.cos(a) * big * 0.3, cy + Math.sin(a) * big * 0.24, big * 0.3, Math.atan2(Math.sin(a) * 0.8, Math.cos(a)), i % 2 ? cream : teal);
    }
    flower(cx, cy, big * 0.32, cream, navy, 12);
    flower(cx, cy, big * 0.18, gold, red, 8);
    // The corners get a quarter of another medallion each.
    quarter(() => {
      const [x, y] = [W / 2 - 26 - 268, H / 2 - 268];
      for (const [r, c] of [[big * 0.62, cream], [big * 0.59, navy], [big * 0.34, gold], [big * 0.31, red]] as const) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x, y);
        for (let i = 0; i <= 60; i++) {
          const a = Math.PI + (i / 60) * (Math.PI / 2);
          const out = r * (1 + 0.12 * Math.abs(Math.cos(a * 8)));
          g.lineTo(x + Math.cos(a) * out * 1.28, y + Math.sin(a) * out);
        }
        g.fill();
      }
      for (let i = 0; i < 4; i++) {
        const a = Math.PI + ((i + 0.5) / 4) * (Math.PI / 2);
        flower(x + Math.cos(a) * big * 0.6, y + Math.sin(a) * big * 0.47, big * 0.08, i % 2 ? rose : cream, gold, 6, a);
      }
    });
    g.restore();

    // Wool: rows of knots, and no two batches of dye that are quite the same.
    for (let y = 0; y < H; y += 4) {
      g.fillStyle = `rgb(${random() < 0.5 ? '0 0 0' : '255 235 200'} / ${(random() * 0.055).toFixed(3)})`;
      g.fillRect(26, y, W - 52, 4);
    }
    for (let x = 26; x < W - 26; x += 4) {
      g.fillStyle = `rgb(20 5 0 / ${(random() * 0.05).toFixed(3)})`;
      g.fillRect(x, 0, 2, H);
    }
  });
}
