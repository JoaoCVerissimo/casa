import type * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';

/** Everything in the planetarium that is drawn, engraved or cut out. */

type Draw = CanvasRenderingContext2D;
const SERIF = '"EB Garamond Variable", Garamond, serif';
const TURN = Math.PI * 2;

/** Where on a picture of many small ones each of them is: its left and lower edge, and how large it is, all from 0 to 1. */
export const tileOf = (i: number, across: number, down: number): [x: number, y: number, w: number, h: number] => [(i % across) / across, 1 - (Math.floor(i / across) + 1) / down, 1 / across, 1 / down];

/** Small brass plates with a name on each of them. */
export function plates(names: readonly string[], across: number, down: number): THREE.CanvasTexture {
  const [W, H] = [384, 72];
  return lettering(W * across, H * down, (g) => {
    names.forEach((name, i) => {
      g.save();
      g.translate((i % across) * W, Math.floor(i / across) * H);
      const brass = g.createLinearGradient(0, 0, W, H);
      for (const [at, c] of [[0, '#a8843f'], [0.4, '#c6a160'], [0.6, '#b98f4e'], [1, '#977238']] as const) brass.addColorStop(at, c);
      g.fillStyle = brass;
      g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgb(46 26 10 / .55)';
      g.lineWidth = 2;
      g.strokeRect(6, 6, W - 12, H - 12);
      g.fillStyle = '#2c190b';
      for (const x of [17, W - 17]) {
        g.beginPath();
        g.arc(x, H / 2, 3.6, 0, TURN);
        g.fill();
      }
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.font = `600 39px ${SERIF}`;
      g.letterSpacing = '6px';
      g.fillText(name.toUpperCase(), W / 2 + 3, H / 2 + 13, W - 58);
      g.restore();
    });
  });
}

/** Words in brass, set into the floor. They lie so that whoever comes in can read them. */
export function inlaid(words: readonly { text: string; x: number; y: number; align: 'left' | 'right' }[], W: number, H: number, size: number): THREE.CanvasTexture {
  return lettering(W, H, (g) => {
    g.font = `600 ${size}px ${SERIF}`;
    g.letterSpacing = `${size * 0.12}px`;
    g.textBaseline = 'middle';
    g.fillStyle = '#3a2716';
    for (const { text, x, y, align } of words) {
      g.textAlign = align;
      g.fillText(text.toUpperCase(), x, y);
    }
  });
}

/* Lisbon, all around ------------------------------------------------------------------------------ */

/** How far up the picture goes, in degrees. */
export const TALL = 9;
/** Dots to a degree, across and up. */
const FINE = [4096 / 360, 14] as const;

/**
 * What stands on the horizon, seen from the middle of Lisbon: everything where it really is, but a bit taller, because
 * nobody would find it otherwise. From the north by the east, all the way around.
 */
export function skyline(): THREE.CanvasTexture {
  const map = lettering(4096, Math.round(TALL * FINE[1]), (g) => {
    g.translate(0, TALL * FINE[1]);
    g.scale(FINE[0], -FINE[1]);
    // From here on, everything is in degrees.
    const random = dice(1755);
    const shape = (tone: string, points: readonly (readonly [x: number, y: number])[], at = 0) => {
      g.fillStyle = tone;
      g.beginPath();
      points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](at + x, y));
      g.fill();
    };
    const box = (tone: string, x: number, y: number, w: number, h: number) => {
      g.fillStyle = tone;
      g.fillRect(x, y, w, h);
    };
    const dome = (tone: string, x: number, y: number, r: number, high: number) => {
      g.fillStyle = tone;
      g.beginPath();
      g.ellipse(x, y, r, high, 0, 0, Math.PI);
      g.fill();
    };
    /** Somebody is still up. */
    const light = (x: number, y: number, a = 0.9, w = 0.1) => box(`rgb(255 ${190 + Math.round(random() * 30)} ${110 + Math.round(random() * 50)} / ${a})`, x, y, w, 0.075);
    const [FAR, BACK, NEAR] = ['#0a1322', '#070c16', '#04060b'];

    /** The hills behind the town, by where they are, how wide, and how high. */
    const hill = (tone: string, from: number, to: number, high: number, rough = 0) => {
      const points: [number, number][] = [[from, 0]];
      for (let x = from; x <= to; x += 0.35) points.push([x, high * Math.sin(((x - from) / (to - from)) * Math.PI) ** 1.3 + rough * random()]);
      points.push([to, 0]);
      shape(tone, points);
    };
    box(FAR, 0, 0, 360, 0.5);
    hill(FAR, 262, 322, 1.7);
    hill(FAR, 280, 300, 2.3);
    hill(FAR, 118, 208, 1.35);
    hill(FAR, -20, 60, 0.9);
    hill(FAR, 340, 420, 0.9);

    // The bridge across the river, and next to its far end a man with open arms.
    {
      const [north, south] = [231, 209];
      const towers = [226.4, 214.2];
      const deck = (x: number) => 1.15 - 0.25 * Math.abs((x - 220) / 11) ** 2;
      g.strokeStyle = BACK;
      g.lineWidth = 0.09;
      const cable = (from: number, to: number, high: (t: number) => number) => {
        g.beginPath();
        for (let t = 0; t <= 1.001; t += 0.04) g[t ? 'lineTo' : 'moveTo'](from + (to - from) * t, high(t));
        g.stroke();
        for (let t = 0.05; t < 1; t += 0.05) box(BACK, from + (to - from) * t, deck(from + (to - from) * t), 0.035, Math.max(0, high(t) - deck(from + (to - from) * t)));
      };
      cable(towers[1]!, towers[0]!, (t) => 1.3 + 2.55 * (2 * t - 1) ** 2);
      cable(towers[0]!, north, (t) => 3.85 - 2.7 * t ** 0.8);
      cable(towers[1]!, south, (t) => 3.85 - 2.7 * t ** 0.8);
      for (let x = south; x < north; x += 0.2) box(BACK, x, deck(x) - 0.12, 0.22, 0.2);
      for (const x of towers) {
        box(BACK, x - 0.24, 0, 0.13, 3.95);
        box(BACK, x + 0.11, 0, 0.13, 3.95);
        for (const y of [1.5, 2.3, 3.1, 3.7]) box(BACK, x - 0.2, y, 0.4, 0.12);
        light(x - 0.05, 3.98, 1);
      }
      for (let x = south; x < north; x += 0.55) light(x, deck(x) + 0.1, 0.5, 0.05);
      const x = 207.4;
      hill(BACK, 202, 212.5, 1.3);
      for (const s of [-1, 1]) shape(BACK, [[s * 0.34, 1], [s * 0.2, 3], [s * 0.05, 3], [s * 0.12, 1]], x);
      box(BACK, x - 0.26, 2.95, 0.52, 0.16);
      shape(BACK, [[-0.13, 3.1], [-0.09, 3.9], [-0.5, 3.95], [-0.5, 4.04], [-0.07, 4.1], [-0.06, 4.28], [0.06, 4.28], [0.07, 4.1], [0.5, 4.04], [0.5, 3.95], [0.09, 3.9], [0.13, 3.1]], x);
    }
    // The aqueduct, where it crosses the valley.
    {
      const [from, to, top] = [274.5, 287.5, 1.75];
      g.fillStyle = BACK;
      g.beginPath();
      g.rect(from, 0, to - from, top);
      for (let x = from + 0.5; x < to - 0.4; x += 0.92) {
        const high = top - 0.3 - 0.75 * Math.abs((x - (from + to) / 2) / ((to - from) / 2)) ** 2;
        g.moveTo(x - 0.32, 0);
        g.lineTo(x - 0.32, high - 0.42);
        g.lineTo(x, high);
        g.lineTo(x + 0.32, high - 0.42);
        g.lineTo(x + 0.32, 0);
        g.closePath();
      }
      g.fill('evenodd');
    }

    /** A row of houses, some of them with a light on. */
    const houses = (tone: string, low: number, high: number, wide: number, lit: number) => {
      for (let x = -1; x < 361; ) {
        const w = wide * (0.6 + random() * 0.9);
        const h = low + (high - low) * random() ** 1.7;
        box(tone, x, 0, w + 0.05, h);
        const roof = random();
        if (roof < 0.5) shape(tone, [[0, h], [w * 0.5, h + w * 0.2], [w, h]], x);
        else if (roof < 0.62) box(tone, x + w * 0.3, h, 0.06, 0.4 + random() * 0.3);
        else if (roof < 0.8) box(tone, x + w * 0.55, h, 0.16, 0.18);
        for (let k = 0; k < 3; k++) if (random() < lit) light(x + 0.14 + random() * Math.max(0, w - 0.35), 0.16 + random() * Math.max(0, h - 0.3), 0.55 + random() * 0.45);
        x += w;
      }
    };
    houses(BACK, 0.7, 1.7, 1.5, 0.2);

    // Two towers for offices, and the one by the river that has a sail.
    for (const [x, w, h] of [[316, 0.7, 2.9], [317.2, 0.7, 2.6], [301, 0.55, 2.4], [8, 0.6, 2.1], [12.5, 0.5, 2.5], [349, 0.7, 2.3], [352.5, 0.55, 2.7], [22, 0.6, 1.9]] as const) {
      box(BACK, x, 0, w, h);
      for (let y = 0.4; y < h - 0.2; y += 0.24) for (let k = 0; k < 3; k++) if (random() < 0.36) light(x + 0.08 + k * (w / 3.4), y, 0.75, 0.08);
    }
    shape(BACK, [[0, 0], [0, 4], [0.1, 4.05], [0.14, 4.7], [0.18, 4.05], [0.24, 3.9], [0.5, 3.2], [0.72, 2.2], [0.8, 1.2], [0.74, 0]], 34.6);
    light(34.68, 4.74, 1);
    // Three large ones that nobody agrees about.
    for (const [x, h] of [[262, 2.5], [263.3, 2.8], [264.6, 2.45]] as const) {
      box(BACK, x, 0, 1.05, h);
      dome(BACK, x + 0.52, h, 0.52, 0.42);
      for (let y = 0.5; y < h; y += 0.3) if (random() < 0.7) light(x + 0.2 + random() * 0.6, y);
    }

    // The castle, on its hill.
    hill(NEAR, 137, 168, 2.35, 0.05);
    {
      const top = (x: number) => 2.35 * Math.sin(((x - 137) / 31) * Math.PI) ** 1.3 - 0.1;
      for (let x = 145.2; x < 159; x += 0.36) {
        box(NEAR, x, 0, 0.37, top(152) + 0.36);
        box(NEAR, x, top(152) + 0.34, 0.2, 0.14);
      }
      for (const [x, h] of [[145, 0.78], [147.6, 1], [150.4, 1.32], [152.4, 1.14], [155, 0.92], [158, 0.74]] as const) {
        box(NEAR, x, 0, 0.94, top(152) + h);
        for (let k = 0; k < 3; k++) box(NEAR, x + k * 0.36, top(152) + h - 0.02, 0.2, 0.16);
      }
      box(NEAR, 151.05, top(152) + 1.3, 0.05, 0.75);
      shape(NEAR, [[0, 0], [0.62, -0.08], [0.6, -0.32], [0, -0.3]], 151.08);
      shape(NEAR, [[0, top(152) + 2.03], [0.66, top(152) + 1.95], [0.62, top(152) + 1.7], [0, top(152) + 1.72]], 151.08);
      for (let k = 0; k < 22; k++) light(141 + random() * 22, 0.3 + random() * 1.4);
      // Pines.
      for (const x of [143, 144.2, 160.6, 161.5, 163]) {
        g.fillStyle = NEAR;
        g.beginPath();
        g.ellipse(x, top(x) + 0.78, 0.7, 0.26, 0, 0, TURN);
        g.fill();
        box(NEAR, x - 0.04, top(x) - 0.1, 0.09, 0.8);
      }
    }
    // A church with two towers, the pantheon, and the basilica.
    for (const x of [130, 132.1]) {
      box(NEAR, x, 0, 0.86, 2.75);
      dome(NEAR, x + 0.43, 2.75, 0.36, 0.42);
      box(NEAR, x + 0.4, 3.1, 0.06, 0.34);
      light(x + 0.36, 2.3, 0.8);
    }
    box(NEAR, 130, 0, 2.9, 2.3);
    box(NEAR, 121.6, 0, 3, 1.7);
    box(NEAR, 122.3, 1.6, 1.6, 0.5);
    dome(NEAR, 123.1, 2.1, 0.85, 1.15);
    box(NEAR, 122.96, 3.1, 0.28, 0.42);
    box(NEAR, 240.4, 0, 3.6, 1.8);
    for (const x of [240.5, 243.1]) {
      box(NEAR, x, 0, 0.62, 2.5);
      shape(NEAR, [[0, 2.5], [0.31, 3.25], [0.62, 2.5]], x);
    }
    box(NEAR, 241.5, 1.7, 1.2, 0.65);
    dome(NEAR, 242.1, 2.3, 0.62, 0.95);
    box(NEAR, 241.98, 3.2, 0.24, 0.5);
    houses(NEAR, 0.45, 1.25, 2.1, 0.34);
  });
  map.generateMipmaps = true;
  return map;
}

/* The moon ----------------------------------------------------------------------------------------- */

/** What is dark on the moon: where the middle of it is, from the north and from the east, how large it is, both in degrees, and how dark. */
const SEAS: [lat: number, lon: number, r: number, dark: number, flat?: number][] = [
  [32.8, -15.6, 18.5, 0.92], [28, 17.5, 10.8, 1], [8.5, 31.4, 13.6, 1], [17, 59.1, 8.4, 1, 0.8], [-7.8, 51.3, 12, 0.86], [-15.2, 34.6, 5.8, 0.86],
  [-21.3, -16.6, 11.6, 0.8], [-24.4, -38.6, 7, 0.96], [18.4, -54, 20, 0.82], [2, -44, 14, 0.76], [38, -50, 11, 0.7], [-10, -23.1, 6.4, 0.8], [7.5, -30.9, 9, 0.72],
  [13.3, 3.6, 5, 0.72], [56, 4, 15, 0.62, 0.28], [57, -28, 12, 0.55, 0.3], [1.8, 1.7, 4.4, 0.6], [46, -31, 5, 0.8],
];
/** What is bright: young craters, and how far around them they have thrown things. */
const CRATERS: [lat: number, lon: number, r: number, rays: number][] = [[-43.3, -11.4, 1.7, 46], [9.6, -20.1, 1.9, 15], [8.1, -38, 1, 9], [23.7, -47.4, 1.1, 5], [16.1, 46.8, 0.8, 7], [-9, 61, 1.6, 8], [36, 61, 1, 9]];

/** The side of the moon we see, as large as the canvas. Its north is up. */
export function moonFace(g: Draw, size: number): void {
  const R = size / 2;
  const RAD = Math.PI / 180;
  const at = (lat: number, lon: number): [number, number, number] => [R + R * Math.cos(lat * RAD) * Math.sin(lon * RAD), R - R * Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  g.save();
  g.beginPath();
  g.arc(R, R, R, 0, TURN);
  g.clip();
  g.fillStyle = '#d9d5ca';
  g.fillRect(0, 0, size, size);
  const random = dice(1969);
  for (let i = 0; i < 700; i++) {
    const [x, y] = [random() * size, random() * size];
    g.fillStyle = `rgb(${random() < 0.5 ? '90 86 78' : '250 247 238'} / .06)`;
    g.beginPath();
    g.arc(x, y, R * (0.01 + random() * 0.05), 0, TURN);
    g.fill();
  }
  const blot = (lat: number, lon: number, r: number, paint: (glow: CanvasGradient) => void, flat = 1) => {
    const [x, y, deep] = at(lat, lon);
    if (deep < 0.05) return;
    const far = R * Math.sin(r * RAD);
    g.save();
    g.translate(x, y);
    // Towards the edge, everything looks narrower.
    const way = Math.atan2(y - R, x - R);
    g.rotate(way);
    g.scale(Math.max(0.12, deep), 1);
    g.rotate(-way);
    g.scale(1, flat);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, far);
    paint(glow);
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 0, far, 0, TURN);
    g.fill();
    g.restore();
  };
  for (const [lat, lon, r, dark, flat] of SEAS)
    blot(lat, lon, r * 1.16, (glow) => {
      for (const [k, a] of [[0, 0.62], [0.62, 0.58], [0.84, 0.4], [1, 0]] as const) glow.addColorStop(k, `rgb(86 84 84 / ${a * dark})`);
    }, flat);
  for (const [lat, lon, r, rays] of CRATERS) {
    const [x, y] = at(lat, lon);
    g.strokeStyle = 'rgb(255 253 244 / .1)';
    for (let i = 0; i < 26; i++) {
      const a = random() * TURN;
      const long = R * Math.sin(rays * RAD) * (0.3 + 0.7 * random());
      g.lineWidth = R * 0.012 * (0.6 + random());
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
      g.stroke();
    }
    blot(lat, lon, r * 2.6, (glow) => {
      for (const [k, a] of [[0, 0.95], [0.4, 0.7], [1, 0]] as const) glow.addColorStop(k, `rgb(255 253 246 / ${a})`);
    });
  }
  g.restore();
}
