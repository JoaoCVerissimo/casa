import * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';

/** Everything in the kitchen that is painted or burnt: the tiles behind the stove, and the ones on the floor. */

const repeated = (map: THREE.CanvasTexture, across: number, up: number): THREE.CanvasTexture => {
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(across, up);
  map.anisotropy = 8;
  return map;
};

/** How wide one tile is, in metres. */
export const TILE = 0.14;
/** Blue on old white. Each tile has a quarter of everything on it, so four of them make a flower. No two have been painted by the same hand. */
export function azulejos(wide: number, high: number): THREE.CanvasTexture {
  const [n, px] = [4, 256];
  const random = dice(12);
  const map = lettering(n * px, n * px, (g) => {
    for (let row = 0; row < n; row++)
      for (let col = 0; col < n; col++) {
        g.save();
        g.translate((col + 0.5) * px, (row + 0.5) * px);
        // The corner with the flower in it always looks to the middle of the four.
        g.scale(col % 2 ? -1 : 1, row % 2 ? -1 : 1);
        const old = random();
        g.fillStyle = `rgb(${222 + old * 10} ${208 + old * 11} ${174 + old * 14})`;
        g.fillRect(-px / 2, -px / 2, px, px);
        g.globalAlpha = 0.82 + random() * 0.18;
        const blue = ['#1f4690', '#1a3c80', '#2a539e'][Math.floor(random() * 3)]!;
        g.strokeStyle = g.fillStyle = blue;
        g.translate(px / 2, px / 2);
        // A quarter of a flower in this corner.
        for (const [a, long, wide] of [[-Math.PI / 2, 92, 20], [-Math.PI, 92, 20], [-Math.PI * 0.75, 112, 25]] as const) {
          g.save();
          g.rotate(a + Math.PI / 2);
          g.beginPath();
          g.moveTo(0, -14);
          g.bezierCurveTo(wide * 1.5, -long * 0.5, wide * 0.8, -long * 0.85, 0, -long);
          g.bezierCurveTo(-wide * 0.8, -long * 0.85, -wide * 1.5, -long * 0.5, 0, -14);
          g.fill();
          g.restore();
        }
        g.beginPath();
        g.arc(0, 0, 21, 0, 7);
        g.fill();
        g.fillStyle = '#d29a35';
        g.beginPath();
        g.arc(0, 0, 11, 0, 7);
        g.fill();
        // A ribbon from one side to the other, around that.
        g.lineWidth = 17;
        g.beginPath();
        g.arc(0, 0, 148, Math.PI, Math.PI * 1.5);
        g.stroke();
        g.lineWidth = 5;
        g.beginPath();
        g.arc(0, 0, 169, Math.PI, Math.PI * 1.5);
        g.stroke();
        // And a leaf in the corner across.
        g.fillStyle = blue;
        g.translate(-px, -px);
        for (const a of [0.2, Math.PI / 4, Math.PI / 2 - 0.2]) {
          g.save();
          g.rotate(a);
          g.beginPath();
          g.ellipse(44, 0, 32, 8.5, 0, 0, 7);
          g.fill();
          g.restore();
        }
        g.restore();
        // The joint, and a little shine on the edge of the glaze.
        const [x, y] = [col * px, row * px];
        g.strokeStyle = '#8d7c5c';
        g.lineWidth = 5;
        g.strokeRect(x, y, px, px);
        g.strokeStyle = 'rgb(255 250 230 / 0.35)';
        g.lineWidth = 2;
        g.strokeRect(x + 5, y + 5, px - 10, px - 10);
      }
  });
  return repeated(map, wide / (n * TILE), high / (n * TILE));
}

/** Tiles of burnt clay, each from another corner of the oven. They lie in rows that are shifted by half, like bricks. */
export function clay(wide: number, high: number): THREE.CanvasTexture {
  const [n, px, size] = [6, 170, 0.3];
  const random = dice(5);
  const map = lettering(n * px, n * px, (g) => {
    g.fillStyle = '#5a4030';
    g.fillRect(0, 0, n * px, n * px);
    for (let row = 0; row < n; row++)
      for (let col = 0; col <= n; col++) {
        const at = ((col * 7 + row * 13) % 11) / 11;
        const warm = (col % n) * 31 + row * 17;
        const [r, k, b] = [150 + ((warm * 7) % 23), 86 + ((warm * 5) % 19), 58 + ((warm * 3) % 15)];
        const x = (col - (row % 2 ? 0.5 : 0)) * px;
        g.fillStyle = `rgb(${r} ${k} ${b})`;
        g.beginPath();
        g.roundRect(x + 4, row * px + 4, px - 8, px - 8, 9);
        g.fill();
        const worn = g.createRadialGradient(x + px * (0.3 + at * 0.4), row * px + px * 0.5, 8, x + px / 2, (row + 0.5) * px, px * 0.72);
        worn.addColorStop(0, 'rgb(226 168 118 / 0.3)');
        worn.addColorStop(1, 'rgb(70 32 16 / 0.22)');
        g.fillStyle = worn;
        g.fill();
      }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgb(${random() < 0.5 ? '50 24 12' : '224 176 130'} / ${random() * 0.13})`;
      g.fillRect(random() * n * px, random() * n * px, 1 + random() * 3, 1 + random() * 3);
    }
  });
  return repeated(map, wide / (n * size), high / (n * size));
}

/** Embers behind the bars of the stove. */
export const embers = (): THREE.CanvasTexture => lettering(192, 96, (g) => {
  const random = dice(9);
  g.fillStyle = '#1a0703';
  g.fillRect(0, 0, 192, 96);
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [random() * 192, 46 + random() * 52, 6 + random() * 13];
    const it = g.createRadialGradient(x, y, 0, x, y, r);
    it.addColorStop(0, random() < 0.3 ? 'rgb(255 214 128 / 0.8)' : 'rgb(255 122 38 / 0.7)');
    it.addColorStop(1, 'rgb(150 24 4 / 0)');
    g.fillStyle = it;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.fillStyle = '#0c0705';
  for (let x = 14; x < 192; x += 27) g.fillRect(x, 0, 9, 96);
});
