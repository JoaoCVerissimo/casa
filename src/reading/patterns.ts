import * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';

/** Skin of an animal, stretched over a frame, with a light behind it. It is brightest at the height of the bulb, and dark at both seams. */
export function vellum(): THREE.CanvasTexture {
  return lettering(512, 256, (g) => {
    const random = dice(12);
    const light = g.createLinearGradient(0, 0, 0, 256);
    for (const [at, v] of [[0, 0.42], [0.06, 0.62], [0.42, 1], [0.7, 0.92], [0.94, 0.66], [1, 0.4]] as const) light.addColorStop(at, `rgb(${255 * v} ${246 * v ** 1.12} ${226 * v ** 1.3})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [random() * 512, random() * 256, 10 + random() * 46];
      const spot = g.createRadialGradient(x, y, 0, x, y, r);
      const a = random() * 0.055;
      spot.addColorStop(0, `rgb(90 48 12 / ${a})`);
      spot.addColorStop(1, 'rgb(90 48 12 / 0)');
      g.fillStyle = spot;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Where it is sewn onto the wire.
    g.fillStyle = 'rgb(70 40 16 / .55)';
    for (const y of [5, 246]) g.fillRect(0, y, 512, 4);
    for (let x = 0; x < 512; x += 16) for (const y of [2, 243]) g.fillRect(x, y, 2.5, 10);
  });
}

/** A rug that many people have warmed their feet on: a dark field with one medallion, and a border of hooks. */
export function rug(wide: number, deep: number): THREE.CanvasTexture {
  const W = 1536;
  const H = Math.round((W * deep) / wide);
  const [night, madder, rust, sand, gold, sage, plum] = ['#27303a', '#6f2620', '#9a4a2c', '#d9c59a', '#b08a4a', '#5e6a4c', '#4b2430'];
  return lettering(W, H, (g) => {
    const random = dice(1894);
    g.fillStyle = sand;
    g.fillRect(0, 0, W, H);
    const inside = (inset: number, c: string) => {
      g.fillStyle = c;
      g.fillRect(24 + inset, inset, W - 48 - inset * 2, H - inset * 2);
    };
    g.fillStyle = 'rgb(96 66 34 / .7)';
    for (let y = 0; y < H; y += 6) for (const x of [0, W - 24]) g.fillRect(x, y, 24, 2);
    inside(0, night);
    inside(12, rust);
    inside(18, night);
    inside(46, sand);
    inside(52, madder);
    inside(172, sand);
    inside(178, night);
    inside(210, gold);
    inside(216, plum);
    const M = 4;
    /** Everything on it is made of steps, because it was knotted, not painted. */
    const steps = (x: number, y: number, size: number, c: string, shape: (u: number, v: number) => boolean) => {
      g.fillStyle = c;
      for (let v = -size; v <= size; v++) for (let u = -size; u <= size; u++) if (shape(u, v)) g.fillRect(x + u * M - M / 2, y + v * M - M / 2, M + 0.5, M + 0.5);
    };
    const lozenge = (r: number) => (u: number, v: number) => Math.abs(u) + Math.abs(v) <= r;
    const star = (r: number) => (u: number, v: number) => Math.max(Math.abs(u), Math.abs(v)) <= r * 0.72 || Math.abs(u) + Math.abs(v) <= r;
    const hook = (u: number, v: number) => (Math.abs(v) <= 1 && Math.abs(u) <= 9) || (Math.abs(u) >= 8 && Math.abs(u) <= 9 && v * Math.sign(u) <= 0 && Math.abs(v) <= 6) || (Math.abs(v) >= 5 && Math.abs(v) <= 6 && v * Math.sign(u) < 0 && Math.abs(u) <= 9 && Math.abs(u) >= 4);
    const around = (inset: number, every: number, draw: (x: number, y: number, i: number, upright: boolean) => void) => {
      const [x0, y0, x1, y1] = [24 + inset, inset, W - 24 - inset, H - inset];
      const [nx, ny] = [Math.round((x1 - x0) / every), Math.round((y1 - y0) / every)];
      for (let i = 0; i <= nx; i++) for (const y of [y0, y1]) draw(x0 + (i * (x1 - x0)) / nx, y, i, false);
      for (let i = 1; i < ny; i++) for (const x of [x0, x1]) draw(x, y0 + (i * (y1 - y0)) / ny, i, true);
    };
    around(32, 46, (x, y, i) => steps(x, y, 3, i % 2 ? gold : rust, lozenge(3)));
    around(194, 42, (x, y, i) => steps(x, y, 3, i % 2 ? sand : rust, lozenge(3)));
    around(112, 118, (x, y, i, upright) => {
      steps(x, y, 15, i % 2 ? night : sage, star(14));
      steps(x, y, 11, i % 2 ? sand : gold, star(9));
      steps(x, y, 7, i % 2 ? madder : plum, lozenge(6));
      steps(x, y, 2, gold, lozenge(2));
      const [dx, dy] = upright ? [0, 59] : [59, 0];
      steps(x + dx, y + dy, 9, sand, upright ? (u, v) => hook(v, u) : hook);
    });
    // The field: small things strewn between hooks, and a medallion that is wider than it is high.
    g.save();
    g.beginPath();
    g.rect(24 + 220, 220, W - 48 - 440, H - 440);
    g.clip();
    for (let j = 0; j < 30; j++)
      for (let i = 0; i < 30; i++) {
        const [x, y] = [24 + 250 + i * 52 + (j % 2) * 26, 246 + j * 44];
        const c = [rust, gold, sage, sand][Math.floor(random() * 4)]!;
        steps(x, y, 4, c, random() < 0.5 ? lozenge(3) : (u, v) => (u === 0 || v === 0) && Math.abs(u) + Math.abs(v) <= 3);
      }
    const [cx, cy] = [W / 2, H / 2];
    const medal = (r: number, c: string) => steps(cx, cy, Math.ceil(r * 1.6), c, (u, v) => Math.abs(u) * 0.62 + Math.abs(v) <= r - (Math.floor(Math.abs(u) / 6) % 2) * 3);
    medal(74, sand);
    medal(71, madder);
    medal(54, gold);
    medal(51, night);
    medal(34, sand);
    medal(31, rust);
    medal(15, gold);
    medal(12, plum);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) steps(cx + s * 172, cy + t * 62, 9, sand, hook);
      steps(cx + s * 306, cy, 12, sage, star(11));
      steps(cx + s * 306, cy, 8, sand, lozenge(6));
    }
    g.restore();
    // Worn where people walk, and a little uneven, because no two lots of wool were quite the same.
    for (let y = 0; y < H; y += M) {
      g.fillStyle = `rgb(${random() < 0.5 ? '0 0 0' : '255 236 200'} / ${random() * 0.07})`;
      g.fillRect(24, y, W - 48, M);
    }
    for (let i = 0; i < 9; i++) {
      const [x, y, r] = [W * (0.2 + random() * 0.6), H * (0.3 + random() * 0.5), 120 + random() * 220];
      const worn = g.createRadialGradient(x, y, 0, x, y, r);
      worn.addColorStop(0, 'rgb(190 160 118 / .16)');
      worn.addColorStop(1, 'rgb(190 160 118 / 0)');
      g.fillStyle = worn;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
}
