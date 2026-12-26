import * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';
import { SIGNS } from './books/signs';
import { games } from './pages';
import { BOOKS } from './plan';
import { TILED, tour } from './tour';

/** Everything in the games room that is printed, woven or painted. */

type Draw = CanvasRenderingContext2D;

const round = (g: Draw, x: number, y: number, r: number) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const shape = (g: Draw, points: readonly (readonly [number, number])[]) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};

export type Suit = 0 | 1 | 2 | 3;
/** Spades, hearts, diamonds and clubs, about as high as `size`, around a point. */
export function suit(g: Draw, which: Suit, x: number, y: number, size: number, upside = false): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, (upside ? -size : size) / 100);
  g.beginPath();
  if (which === 1) {
    g.moveTo(0, 48);
    g.bezierCurveTo(-14, 24, -44, 6, -44, -20);
    g.bezierCurveTo(-44, -52, -8, -56, 0, -26);
    g.bezierCurveTo(8, -56, 44, -52, 44, -20);
    g.bezierCurveTo(44, 6, 14, 24, 0, 48);
  } else if (which === 2) {
    g.moveTo(0, -50);
    g.quadraticCurveTo(14, -22, 37, 0);
    g.quadraticCurveTo(14, 22, 0, 50);
    g.quadraticCurveTo(-14, 22, -37, 0);
    g.quadraticCurveTo(-14, -22, 0, -50);
  } else {
    if (which === 0) {
      g.moveTo(0, -50);
      g.bezierCurveTo(12, -26, 44, -10, 44, 14);
      g.bezierCurveTo(44, 38, 14, 40, 4, 20);
      g.lineTo(-4, 20);
      g.bezierCurveTo(-14, 40, -44, 38, -44, 14);
      g.bezierCurveTo(-44, -10, -12, -26, 0, -50);
    } else for (const [a, b] of [[0, -27], [-23, 8], [23, 8]] as const) {
      g.moveTo(a + 21, b);
      g.arc(a, b, 21, 0, 7);
    }
    g.moveTo(-5, 4);
    g.quadraticCurveTo(-3, 38, -18, 48);
    g.lineTo(18, 48);
    g.quadraticCurveTo(3, 38, 5, 4);
  }
  g.fill();
  g.restore();
}

/** How large one repeat of the wallpaper is, in metres. */
export const REPEAT = [0.48, 0.48] as const;
/** Green on green: the four suits, each in a frame of leaves. */
export function wallpaper(): THREE.CanvasTexture {
  const S = 640;
  const map = lettering(S, S, (g) => {
    g.fillStyle = '#33493a';
    g.fillRect(0, 0, S, S);
    const q = S / 4;
    const one = (x: number, y: number, which: Suit) => {
      g.save();
      g.translate(x, y);
      // Four leaves on every side of a pointed frame, which touches the next one at its corners.
      g.strokeStyle = g.fillStyle = '#4b5d42';
      g.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        g.beginPath();
        g.moveTo(0, -q * 0.98);
        g.bezierCurveTo(q * 0.16, -q * 0.66, q * 0.34, -q * 0.56, q * 0.5, -q * 0.5);
        g.bezierCurveTo(q * 0.56, -q * 0.34, q * 0.66, -q * 0.16, q * 0.98, 0);
        g.stroke();
        for (const [t, long, side] of [[0.28, 34, 1], [0.44, 40, -1], [0.62, 40, 1], [0.78, 30, -1]] as const) {
          g.save();
          const bow = Math.sin(t * Math.PI) * q * 0.07;
          g.translate(q * 0.98 * t - bow, -q * 0.98 * (1 - t) + bow);
          g.rotate(Math.PI / 4 + side * 0.9);
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(long * 0.5, -long * 0.32, long, 0);
          g.quadraticCurveTo(long * 0.5, long * 0.32, 0, 0);
          g.fill();
          g.restore();
        }
      }
      g.fillStyle = '#66683f';
      suit(g, which, 0, 0, q * 0.66);
      g.restore();
    };
    for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) if ((i + j) % 2 === 0) one(i * q, j * q, (((i & 3) + (j & 2)) % 4) as Suit);
    // Paper has a grain, and sixty years of evenings have not made it more even.
    for (let y = 0; y < S; y += 4) {
      g.fillStyle = `rgb(0 0 0 / ${y % 8 ? 0.045 : 0.01})`;
      g.fillRect(0, y, S, 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / REPEAT[0], 1 / REPEAT[1]);
  return map;
}

/** The rug under the table. Around it run the points of a backgammon board, and the field is full of small squares standing on their corners. */
export function rug(wide: number, deep: number): THREE.CanvasTexture {
  const W = 1600;
  const H = Math.round((W * deep) / wide);
  const [night, madder, rust, sand, gold, sage] = ['#1f2a33', '#6b241f', '#93452a', '#d5c094', '#a98444', '#4d5b45'];
  return lettering(W, H, (g) => {
    const random = dice(28);
    const F = 22;
    g.fillStyle = sand;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgb(92 62 32 / .7)';
    for (let y = 0; y < H; y += 6) for (const x of [0, W - F]) g.fillRect(x, y, F, 2);
    const inside = (inset: number, c: string) => {
      g.fillStyle = c;
      g.fillRect(F + inset, inset, W - 2 * F - inset * 2, H - inset * 2);
    };
    const lozenge = (x: number, y: number, r: number, c: string, tall = 1) => {
      g.fillStyle = c;
      shape(g, [[x, y - r * tall], [x + r, y], [x, y + r * tall], [x - r, y]]);
    };
    inside(0, night);
    inside(10, gold);
    inside(16, night);
    inside(40, sand);
    inside(46, madder);
    /** Something at even steps along all four sides, always looking inwards. */
    const around = (inset: number, every: number, draw: (i: number, step: number) => void) => {
      const [w, h] = [W - 2 * F - inset * 2, H - inset * 2];
      for (const [x, y, long, turn] of [[F + inset, inset, w, 0], [W - F - inset, inset, h, 1], [W - F - inset, H - inset, w, 2], [F + inset, H - inset, h, 3]] as const) {
        const n = Math.round(long / every);
        g.save();
        g.translate(x, y);
        g.rotate((turn * Math.PI) / 2);
        for (let i = 0; i < n; i++) {
          g.save();
          g.translate(((i + 0.5) * long) / n, 0);
          draw(i, long / n);
          g.restore();
        }
        g.restore();
      }
    };
    around(28, 30, (i) => lozenge(0, 0, 8, i % 2 ? sand : rust));
    around(52, 44, (i, step) => {
      g.fillStyle = i % 2 ? night : sand;
      shape(g, [[-step / 2, 0], [step / 2, 0], [0, 92]]);
      lozenge(0, 26, 6, i % 2 ? gold : madder, 1.6);
    });
    inside(152, sand);
    inside(158, sage);
    around(176, 40, (i) => {
      lozenge(0, 0, 13, i % 2 ? sand : gold);
      lozenge(0, 0, 6, madder);
    });
    inside(196, gold);
    inside(202, madder);
    g.save();
    g.beginPath();
    g.rect(F + 202, 202, W - 2 * F - 404, H - 404);
    g.clip();
    const [sx, sy] = [58, 44];
    for (let j = -1; j * sy < H; j++)
      for (let i = -1; i * sx * 2 < W; i++) {
        const [x, y] = [W / 2 + (i - 7) * sx * 2 + (j % 2 ? sx : 0), H / 2 + (j - 11) * sy];
        const c = [night, rust, sage][(((i + j * 2) % 3) + 3) % 3]!;
        lozenge(x, y, 46, gold, 0.76);
        lozenge(x, y, 42, c, 0.76);
        lozenge(x, y, 20, sand, 0.76);
        lozenge(x, y, 13, madder, 0.76);
      }
    g.restore();
    for (let y = 0; y < H; y += 4) {
      g.fillStyle = `rgb(${random() < 0.5 ? '0 0 0' : '255 236 200'} / ${random() * 0.07})`;
      g.fillRect(F, y, W - F * 2, 4);
    }
    // Where everybody stands to play.
    for (const y of [H * 0.12, H * 0.88]) {
      const worn = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      worn.addColorStop(0, 'rgb(214 186 140 / .2)');
      worn.addColorStop(1, 'rgb(214 186 140 / 0)');
      g.save();
      g.translate(W / 2, y);
      g.scale(W * 0.42, H * 0.16);
      g.fillStyle = worn;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
  });
}

/** Tiles, painted blue by hand before they were burnt. The line on them is the way of a knight, see `tour.ts`. */
export function tiles(): THREE.CanvasTexture {
  const S = 100;
  const [W, H] = [(TILED.across + 2) * S, (TILED.up + 2) * S];
  return lettering(W, H, (g) => {
    const random = dice(1755);
    const [deep, blue, pale, white] = ['#1f3f74', '#3a639c', '#9db4cc', '#e9e6d8'];
    const at = ([x, y]: readonly [number, number]) => [(x + 1.5) * S, H - (y + 1.5) * S] as const;
    for (let j = 0; j < H / S; j++)
      for (let i = 0; i < W / S; i++) {
        const v = random() * 9;
        g.fillStyle = `rgb(${231 - v} ${229 - v} ${216 - v * 1.4})`;
        g.fillRect(i * S, j * S, S, S);
      }
    // A quarter of a flower in every corner, so that four tiles make one.
    g.strokeStyle = pale;
    g.lineWidth = 3;
    for (let j = 0; j <= TILED.up; j++)
      for (let i = 0; i <= TILED.across; i++) {
        const [x, y] = [(i + 1) * S, (j + 1) * S];
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + Math.cos(a - 0.6) * 22, y + Math.sin(a - 0.6) * 22, x + Math.cos(a) * 32, y + Math.sin(a) * 32);
          g.quadraticCurveTo(x + Math.cos(a + 0.6) * 22, y + Math.sin(a + 0.6) * 22, x, y);
          g.stroke();
        }
        g.fillStyle = pale;
        round(g, x, y, 5);
      }
    // The way: a broad stroke of thin paint, and a sharp one on either side.
    const way = tour().map(at);
    g.lineJoin = g.lineCap = 'round';
    for (const [c, wide] of [[deep, 17], ['#7f9fc3', 11], [white, 2.4]] as const) {
      g.strokeStyle = c;
      g.lineWidth = wide;
      g.beginPath();
      way.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.stroke();
    }
    for (const [x, y] of way) {
      g.fillStyle = deep;
      round(g, x, y, 15);
      g.fillStyle = white;
      round(g, x, y, 9);
      g.fillStyle = blue;
      round(g, x, y, 4.5);
    }
    // The border: acanthus, or what is left of it when somebody has to paint forty-eight of them.
    const border = (x: number, y: number, turn: number, corner: boolean) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.fillStyle = blue;
      g.fillRect(-50, -50, 100, 100);
      g.fillStyle = white;
      g.fillRect(-50, 38, 100, 5);
      g.fillRect(-50, -44, 100, 5);
      if (corner) {
        g.fillStyle = blue;
        g.fillRect(-50, -50, 100, 100);
        g.fillStyle = white;
        round(g, 0, 0, 40);
        g.fillStyle = deep;
        round(g, 0, 0, 34);
        g.fillStyle = white;
        g.rotate(-turn);
        suit(g, (Math.round(turn / (Math.PI / 2)) & 3) as Suit, 0, 1, 46);
      } else {
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, 32);
          g.bezierCurveTo(s * 10, 6, s * 44, 18, s * 46, -8);
          g.bezierCurveTo(s * 44, -30, s * 18, -28, s * 20, -10);
          g.bezierCurveTo(s * 30, -16, s * 34, 0, s * 20, 4);
          g.bezierCurveTo(s * 6, 8, 0, 14, 0, 32);
          g.fill();
        }
        shape(g, [[0, -34], [9, -12], [0, 10], [-9, -12]]);
      }
      g.restore();
    };
    for (let i = 1; i <= TILED.across; i++) for (const s of [0, 1]) border((i + 0.5) * S, s ? H - S / 2 : S / 2, s * Math.PI, false);
    for (let j = 1; j <= TILED.up; j++) for (const s of [0, 1]) border(s ? W - S / 2 : S / 2, (j + 0.5) * S, s ? Math.PI / 2 : -Math.PI / 2, false);
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([x, y], k) => border(x ? W - S / 2 : S / 2, y ? H - S / 2 : S / 2, (k * Math.PI) / 2, true));
    // Every tile has a rounded edge that catches the light, and next to it a thin dark line.
    for (let j = 0; j < H / S; j++)
      for (let i = 0; i < W / S; i++) {
        g.strokeStyle = 'rgb(72 58 38 / .5)';
        g.lineWidth = 2;
        g.strokeRect(i * S, j * S, S, S);
        g.fillStyle = 'rgb(255 255 255 / .28)';
        g.fillRect(i * S + 2, j * S + 2, S - 5, 2);
        g.fillStyle = `rgb(30 24 10 / ${random() * 0.05})`;
        g.fillRect(i * S, j * S, S, S);
      }
  });
}

/** The tram that has gone up and down these hills since long before anybody here was born, from the front. `s` is how wide it is. */
export function tram(g: Draw, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  const [yellow, cream, dark, glass, red] = ['#e2a526', '#f1e3bd', '#2c1a12', '#22303a', '#96281b'];
  const box = (a: number, b: number, w: number, h: number, c: string, r = 0) => {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(a, b, w, h, r);
    g.fill();
  };
  // Its arm on the wire.
  g.strokeStyle = dark;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-10, -66);
  g.lineTo(2, -96);
  g.lineTo(14, -66);
  g.stroke();
  box(-12, -98, 28, 2.4, dark, 1);
  box(-38, -68, 76, 7, dark, 5);
  box(-46, -64, 92, 9, cream, 7);
  box(-48, -57, 96, 62, yellow, 5);
  box(-48, -57, 96, 39, cream, 5);
  for (const [a, w] of [[-42, 22], [-15.5, 31], [20, 22]] as const) {
    box(a - 1.4, -45, w + 2.8, 27, dark, 3);
    box(a, -43.6, w, 24.4, glass, 2.4);
    g.fillStyle = 'rgb(255 255 255 / .16)';
    shape(g, [[a + w * 0.2, -43.6], [a + w * 0.55, -43.6], [a + w * 0.25, -19.2], [a, -19.2], [a, -30]]);
  }
  box(-13, -56, 26, 9.4, dark, 2);
  g.fillStyle = '#ffd877';
  g.font = '600 9px "EB Garamond Variable", serif';
  g.textAlign = 'center';
  g.fillText('28', 0, -48.6);
  box(-48, -15, 96, 2, dark);
  box(-48, -10, 96, 1.4, red);
  box(-9, -6, 18, 9, cream, 1.5);
  g.fillStyle = dark;
  g.font = '600 8px "EB Garamond Variable", serif';
  g.fillText('576', 0, 1.2);
  g.fillStyle = dark;
  round(g, 0, -12.6, 5.4);
  g.fillStyle = '#fff1c0';
  round(g, 0, -12.6, 4);
  box(-44, 5, 88, 6, dark, 1);
  box(-51, 0, 102, 5, '#5b3a24', 2);
  for (const k of [-1, 1]) {
    g.fillStyle = '#4b4038';
    round(g, k * 27, 13, 6.5);
    g.fillStyle = red;
    round(g, k * 41, -5, 2.6);
  }
  g.restore();
}

/** Houses up a hill, one above the other, in the colours they have here. */
export function hill(g: Draw, W: number, from: number, to: number, seed: number, high = 1, dim = 1): void {
  const random = dice(seed);
  const tones = [['#dcb98a', '#a3502e'], ['#c98f74', '#8f4027'], ['#e4d3a4', '#a3502e'], ['#9db3a8', '#8f4027'], ['#d9a066', '#7d3520'], ['#e9dfc4', '#a3502e']] as const;
  const dimmed = (c: string) => `color-mix(in oklab, ${c} ${dim * 100}%, #14202c)`;
  const rows = 5;
  for (let j = 0; j < rows; j++) {
    const base = to + ((from - to) * (j + 1)) / rows;
    for (let x = -30 * high * random(); x < W; ) {
      const w = (34 + random() * 34) * high;
      // Higher in the middle than on the sides.
      const rise = Math.sin((Math.min(W, Math.max(0, x + w / 2)) / W) * Math.PI) * 60 * high * (1 - j / rows);
      const h = (54 + random() * 30) * high;
      const y = base - rise;
      const [wall, roof] = tones[Math.floor(random() * tones.length)]!;
      g.fillStyle = dimmed(wall);
      g.fillRect(x, y - h, w, h + 90 * high);
      g.fillStyle = dimmed(roof);
      shape(g, [[x - 3 * high, y - h], [x + w * 0.5, y - h - 17 * high], [x + w + 3 * high, y - h]]);
      for (let v = 0; v < 3; v++)
        for (let u = 0; u < 2; u++) {
          g.fillStyle = random() < 0.42 ? '#ffd98a' : dimmed('#4b3a34');
          g.fillRect(x + w * (0.2 + u * 0.4), y - h + (12 + v * 19) * high, w * 0.18, 11 * high);
        }
      x += w;
    }
  }
}

/** A poster from a time when people travelled because a poster had told them to. */
export function poster(): THREE.CanvasTexture {
  const [W, H] = [600, 794];
  return lettering(W, H, (g) => {
    g.fillStyle = '#ead9ae';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(34, 34, W - 68, H - 196);
    g.clip();
    const sky = g.createLinearGradient(0, 34, 0, 480);
    for (const [at, c] of [[0, '#2f5a63'], [0.5, '#8fa58c'], [1, '#e9c27c']] as const) sky.addColorStop(at, c);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#f0b04c';
    round(g, W * 0.7, 190, 62);
    hill(g, W, 640, 330, 7, 1.15);
    // The street, and rails that only seem to meet.
    g.fillStyle = '#5a4a40';
    shape(g, [[0, 640], [W * 0.36, 430], [W * 0.62, 430], [W, 640]]);
    g.strokeStyle = '#c9b48c';
    g.lineWidth = 5;
    for (const [a, b] of [[0.18, 0.44], [0.72, 0.54]] as const) {
      g.beginPath();
      g.moveTo(W * a, 640);
      g.lineTo(W * b, 430);
      g.stroke();
    }
    tram(g, W * 0.46, 590, 270);
    g.restore();
    g.fillStyle = '#7d2b1d';
    g.textAlign = 'center';
    g.font = '700 104px "Besley Variable", serif';
    g.letterSpacing = '9px';
    g.fillText('LISBOA', W / 2 + 4, H - 66);
    g.letterSpacing = '1px';
    g.fillStyle = '#3a2a20';
    g.font = 'italic 400 34px "EB Garamond Variable", serif';
    g.fillText('uphill since 1914', W / 2, H - 24);
    g.strokeStyle = '#3a2a20';
    g.lineWidth = 3;
    g.strokeRect(34, 34, W - 68, H - 196);
  });
}

/** Two rows of numbers on dark wood, for whoever keeps count at the billiard table. */
export function marker(): THREE.CanvasTexture {
  const [W, H] = [1024, 327];
  return lettering(W, H, (g) => {
    g.fillStyle = '#2b1a12';
    g.fillRect(0, 0, W, H);
    g.fillStyle = g.strokeStyle = '#d8b265';
    g.textAlign = 'center';
    g.lineWidth = 2.5;
    g.strokeRect(12, 12, W - 24, H - 24);
    for (const y of [96, 231]) {
      g.fillRect(40, y + 26, W - 80, 2.5);
      for (let i = 0; i <= 20; i++) {
        const x = 56 + (i / 20) * (W - 112);
        const ten = i % 5 === 0;
        g.fillRect(x - 1.2, y + 14, 2.4, 12);
        g.font = `${ten ? 700 : 500} ${ten ? 40 : 30}px "EB Garamond Variable", serif`;
        g.fillText(String(i), x, y);
      }
    }
  });
}

/** The backs of the four books, next to each other: leather over five cords, and everything else stamped into it in gold. */
export function spines(): THREE.CanvasTexture {
  const [W, H] = [240, Math.round((240 * BOOKS.high) / BOOKS.thick)];
  const cords = [0.05, 0.25, 0.8, 0.95].map((t) => t * H);
  return lettering(W * games.length, H, (g) => {
    games.forEach(({ id, name }, i) => {
      g.save();
      g.translate(i * W, 0);
      g.fillStyle = BOOKS.colours[id];
      g.fillRect(0, 0, W, H);
      // It is round, so it gets darker to the sides.
      const round = g.createLinearGradient(0, 0, W, 0);
      for (const [at, colour] of [[0, 'rgb(0 0 0 / .55)'], [0.22, 'rgb(0 0 0 / .1)'], [0.4, 'rgb(255 230 190 / .13)'], [0.6, 'rgb(0 0 0 / 0)'], [1, 'rgb(0 0 0 / .6)']] as const) round.addColorStop(at, colour);
      g.fillStyle = round;
      g.fillRect(0, 0, W, H);
      for (const y of cords) {
        const cord = g.createLinearGradient(0, y - 11, 0, y + 15);
        for (const [at, colour] of [[0, 'rgb(255 232 190 / 0)'], [0.25, 'rgb(255 232 190 / .34)'], [0.55, 'rgb(0 0 0 / .1)'], [0.8, 'rgb(0 0 0 / .5)'], [1, 'rgb(0 0 0 / 0)']] as const) cord.addColorStop(at, colour);
        g.fillStyle = cord;
        g.fillRect(0, y - 11, W, 26);
      }
      g.fillStyle = '#dcb364';
      for (const y of cords) for (const dy of [-20, 21]) g.fillRect(14, y + dy, W - 28, 3);
      g.save();
      g.translate(W / 2 - 62, (cords[0]! + cords[1]!) / 2 - 62);
      g.scale(124 / 48, 124 / 48);
      g.fill(new Path2D(SIGNS[id]));
      g.restore();
      g.textAlign = 'center';
      g.save();
      g.translate(W / 2 - 34, (cords[1]! + cords[2]!) / 2);
      g.rotate(Math.PI / 2);
      g.font = '600 104px "EB Garamond Variable", serif';
      g.fillText(name, 0, 0, cords[2]! - cords[1]! - 70);
      g.restore();
      g.font = '500 64px "EB Garamond Variable", serif';
      g.fillText(['I', 'II', 'III', 'IV'][i]!, W / 2, (cords[2]! + cords[3]!) / 2 + 21);
      g.restore();
    });
  });
}

/** What light looks like in a shade of green glass, from the bulb at the top to its edge. */
export function lit(): THREE.CanvasTexture {
  return lettering(8, 64, (g) => {
    const glow = g.createLinearGradient(0, 0, 0, 64);
    for (const [at, v] of [[0, 1], [0.35, 0.72], [0.8, 0.4], [1, 0.3]] as const) glow.addColorStop(at, `rgb(${255 * v} ${255 * v} ${255 * v})`);
    g.fillStyle = glow;
    g.fillRect(0, 0, 8, 64);
  });
}

/** Linen over a wire, in many small folds, with a bulb behind it. */
export function linen(): THREE.CanvasTexture {
  return lettering(512, 128, (g) => {
    const glow = g.createLinearGradient(0, 0, 0, 128);
    for (const [at, v] of [[0, 0.5], [0.07, 0.72], [0.5, 1], [0.93, 0.74], [1, 0.5]] as const) glow.addColorStop(at, `rgb(${255 * v} ${246 * v} ${226 * v})`);
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 8) {
      g.fillStyle = 'rgb(70 40 14 / .2)';
      g.fillRect(x, 0, 3, 128);
    }
    g.fillStyle = 'rgb(86 40 20 / .7)';
    for (const y of [0, 123]) g.fillRect(0, y, 512, 5);
  });
}
