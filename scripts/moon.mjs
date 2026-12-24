/**
 * Draws the side of the moon that we see, for the planetarium: `node scripts/moon.mjs` writes
 * `src/planetarium/sky/moon.webp`. Its north is up.
 *
 * It is a drawing, and not a photograph. The seas and the brightest craters are where they are and as large as they are.
 * What their edges look like is made up.
 */
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { dice } from '../src/lib/dice.ts';

const SIZE = 384;

/** The seas: where they are, how far they reach, in degrees, how dark they are, and how flat. */
const SEAS = [
  [32.8, -15.6, 18.5, 0.92], [28, 17.5, 10.8, 1], [8.5, 31.4, 13.6, 1], [17, 59.1, 8.4, 1, 0.8], [-7.8, 51.3, 12, 0.86], [-15.2, 34.6, 5.8, 0.86],
  [-21.3, -16.6, 11.6, 0.8], [-24.4, -38.6, 7, 0.96], [18.4, -54, 20, 0.82], [2, -44, 14, 0.76], [38, -50, 11, 0.7], [-10, -23.1, 6.4, 0.8], [7.5, -30.9, 9, 0.72],
  [13.3, 3.6, 5, 0.72], [56, 4, 15, 0.62, 0.28], [57, -28, 12, 0.55, 0.3], [1.8, 1.7, 4.4, 0.6], [46, -31, 5, 0.8],
];
/** What is bright: young craters, and how far around them they have thrown things. */
const CRATERS = [[-43.3, -11.4, 1.7, 46], [9.6, -20.1, 1.9, 15], [8.1, -38, 1, 9], [23.7, -47.4, 1.1, 5], [16.1, 46.8, 0.8, 7], [-9, 61, 1.6, 8], [36, 61, 1, 9]];

const RAD = Math.PI / 180;
const clamp = (v) => Math.min(1, Math.max(0, v));
const step = (from, to, v) => clamp((v - from) / (to - from)) ** 2 * (3 - 2 * clamp((v - from) / (to - from)));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
/** To the right, up, and towards us. */
const place = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
/** Which way is east there, and which way is north. */
const ways = ([x, y, z]) => [unit([z, 0, -x]), unit([-x * y, 1 - y * y, -z * y])];

const random = dice(1969);
const N = 24;
const grid = Float32Array.from({ length: N ** 3 }, () => random() - 0.5);
const mod = (v) => ((v % N) + N) % N;
/** Something that goes up and down in all directions, slowly. */
function noise(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [step(0, 1, x - i), step(0, 1, y - j), step(0, 1, z - k)];
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
    sum += grid[(mod(i + a) * N + mod(j + b)) * N + mod(k + d)] * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
  }
  return sum;
}
const rough = ([x, y, z], k) => noise(x * k, y * k, z * k) + noise(x * k * 2.1, y * k * 2.1, z * k * 2.1) * 0.5 + noise(x * k * 4.3, y * k * 4.3, z * k * 4.3) * 0.25;

const seas = SEAS.map(([lat, lon, r, dark, flat = 1]) => ({ at: place(lat, lon), north: ways(place(lat, lon))[1], r: r * RAD, dark, flat }));
const craters = CRATERS.map(([lat, lon, r, rays]) => ({ at: place(lat, lon), ways: ways(place(lat, lon)), r: r * RAD, rays: rays * RAD, turns: Array.from({ length: 4 }, () => random() * 7) }));

const data = Buffer.alloc(SIZE * SIZE * 3);
for (let row = 0; row < SIZE; row++) {
  for (let col = 0; col < SIZE; col++) {
    // What is beyond the edge looks like the edge, and gets cut off later.
    let [x, y] = [((col + 0.5) / SIZE) * 2 - 1, 1 - ((row + 0.5) / SIZE) * 2];
    const far = Math.hypot(x, y);
    if (far > 1) [x, y] = [x / far, y / far];
    const p = [x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))];
    const [ragged, fine] = [rough(p, 5), rough(p, 21)];
    let land = 1;
    for (const { at, north, r, dark, flat } of seas) {
      const off = Math.acos(clamp(dot(p, at)));
      if (off > r * 1.6) continue;
      const up = dot(p, north);
      land *= 1 - dark * step(r * 1.12, r * 0.8, Math.sqrt(Math.max(0, off * off - up * up) + (up / flat) ** 2) + ragged * (0.05 + r * 0.42));
    }
    let light = 0.86 + ragged * 0.09 + fine * (0.1 + 0.12 * land) - (1 - land) * 0.45;
    for (const { at, ways: [east, north], r, rays, turns: [i, j, k, l] } of craters) {
      const off = Math.acos(clamp(dot(p, at)));
      if (off > rays * 1.3) continue;
      const a = Math.atan2(dot(p, north), dot(p, east));
      const ray = Math.max(0, Math.sin(a * 5 + i) + Math.sin(a * 9 + j) * 0.8 + Math.sin(a * 17 + k) * 0.6 + Math.sin(a * 2 + l) * 0.5 - 0.5) / 2.2;
      light += 0.26 * step(r * 2.1, r * 0.7, off) + 0.24 * ray * step(rays * 1.2, r, off) + 0.1 * step(rays * 0.45, r, off);
    }
    // It hardly gets any darker towards the edge. That is why it looks so flat.
    light *= 0.9 + 0.1 * p[2];
    data.set([246 * light, 240 * light, 226 * light + 5].map((v) => Math.min(255, Math.max(0, Math.round(v)))), (row * SIZE + col) * 3);
  }
}
const out = fileURLToPath(new URL('../src/planetarium/sky/moon.webp', import.meta.url));
const { size } = await sharp(data, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: 84 }).toFile(out);
console.log('the moon', `${(size / 1024).toFixed(1)} kB`);
