import * as THREE from 'three';
import { lettering } from '../casa/shell';
import { dice } from '../lib/dice';

/** Everything in the finance room that is printed, pressed or polished. */

type Draw = CanvasRenderingContext2D;
const TURN = Math.PI * 2;
const SERIF = '"EB Garamond Variable", Garamond, serif';

/** How large one repeat of the leather on the walls is, in metres. */
export const REPEAT = [0.76, 1.14] as const;

/**
 * Gilded leather, the way it was made in Córdoba: pressed over a carved board, then painted. Whoever looks closely
 * finds a coin in the middle of every flower.
 */
export function leather(): THREE.CanvasTexture {
  const [W, H] = [512, 768];
  const map = lettering(W, H, (g) => {
    const [ground, leaf, gold, coin] = ['#4a2d20', '#5b3b29', '#6d4b30', '#7c5a38'];
    g.fillStyle = ground;
    g.fillRect(0, 0, W, H);
    const random = dice(1580);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgb(${random() < 0.5 ? '20 10 4' : '150 110 70'} / .05)`;
      g.beginPath();
      g.arc(random() * W, random() * H, 1 + random() * 5, 0, TURN);
      g.fill();
    }
    /** Pressed from behind: light on its upper edge, and dark on the lower one. */
    const pressed = (colour: string, draw: () => void) => {
      for (const [dx, dy, c] of [[2.4, 3.2, 'rgb(22 11 5 / .5)'], [-1.4, -2, 'rgb(206 160 100 / .26)'], [0, 0, colour]] as const) {
        g.save();
        // The light always comes from above, however the leaf is turned.
        const { a, b, c: k, d, e, f } = g.getTransform();
        g.setTransform(a, b, k, d, e + dx, f + dy);
        g.fillStyle = g.strokeStyle = c;
        draw();
        g.restore();
      }
    };
    const both = (draw: (s: 1 | -1) => void) => {
      for (const s of [1, -1] as const) {
        g.save();
        g.scale(s, 1);
        draw(s);
        g.restore();
      }
    };
    /** A leaf with a rolled edge: it swings out and comes back. */
    const acanthus = (x: number, y: number, long: number, turn: number, colour: string, fat = 0.36) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      pressed(colour, () => {
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(long * 0.2, -long * fat * 1.2, long * 0.55, -long * fat * 1.25, long, -long * 0.08);
        g.quadraticCurveTo(long * 0.8, long * 0.02, long * 0.74, long * 0.16);
        g.quadraticCurveTo(long * 0.6, long * 0.06, long * 0.5, long * 0.24);
        g.quadraticCurveTo(long * 0.36, long * 0.08, long * 0.24, long * 0.2);
        g.quadraticCurveTo(long * 0.12, long * 0.1, 0, 0);
        g.fill();
      });
      g.strokeStyle = 'rgb(30 16 8 / .4)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(long * 0.08, -long * 0.02);
      g.quadraticCurveTo(long * 0.45, -long * fat * 0.62, long * 0.86, -long * 0.1);
      g.stroke();
      g.restore();
    };
    const stem = (wide: number, colour: string, draw: () => void) => pressed(colour, () => {
      g.lineWidth = wide;
      g.lineCap = 'round';
      g.beginPath();
      draw();
      g.stroke();
    });
    const motif = () => {
      // Two stems make a frame like an onion, and leaves grow out of it to both sides.
      both(() => {
        stem(11, leaf, () => {
          g.moveTo(8, 214);
          g.bezierCurveTo(70, 176, 156, 120, 142, 16);
          g.bezierCurveTo(130, -78, 44, -108, 10, -204);
        });
        acanthus(132, 74, 92, 0.55, leaf);
        acanthus(144, -8, 86, -0.35, leaf);
        acanthus(104, -88, 78, -0.95, leaf);
        acanthus(76, 160, 84, 1.05, leaf);
        acanthus(24, -178, 66, -1.0, gold, 0.42);
        acanthus(12, 206, 60, 0.7, gold, 0.42);
      });
      // Petals around the coin.
      for (let i = 0; i < 12; i++) {
        g.save();
        g.rotate((i / 12) * TURN);
        pressed(i % 2 ? leaf : gold, () => {
          g.beginPath();
          g.ellipse(0, -76, i % 2 ? 13 : 19, i % 2 ? 26 : 32, 0, 0, TURN);
          g.fill();
        });
        g.restore();
      }
      pressed(coin, () => {
        g.beginPath();
        g.arc(0, 0, 54, 0, TURN);
        g.fill();
      });
      g.strokeStyle = 'rgb(40 22 10 / .5)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(0, 0, 40, 0, TURN);
      g.stroke();
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TURN;
        g.fillStyle = 'rgb(222 184 122 / .32)';
        g.beginPath();
        g.arc(Math.cos(a) * 47, Math.sin(a) * 47, 2, 0, TURN);
        g.fill();
      }
      // A cross with wide arms, like on the gold coins that left Lisbon five hundred years ago.
      pressed(gold, () => {
        g.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const at = (x: number, y: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as const;
          g.moveTo(...at(-5, -5));
          g.lineTo(...at(-13, -31));
          g.lineTo(...at(13, -31));
          g.lineTo(...at(5, -5));
          g.closePath();
        }
        g.fill();
      });
      // On top, a pomegranate about to burst.
      g.save();
      g.translate(0, -146);
      pressed(gold, () => {
        g.beginPath();
        g.moveTo(0, 34);
        g.bezierCurveTo(-46, 22, -34, -26, 0, -46);
        g.bezierCurveTo(34, -26, 46, 22, 0, 34);
        g.fill();
      });
      for (let i = 0; i < 9; i++) {
        g.fillStyle = 'rgb(46 24 12 / .5)';
        g.beginPath();
        g.arc(((i % 3) - 1) * 9, -12 + Math.floor(i / 3) * 11, 3.4, 0, TURN);
        g.fill();
      }
      g.restore();
      acanthus(0, 128, 70, Math.PI / 2, gold, 0.3);
    };
    // One in the middle, and a quarter of the next in every corner.
    for (const [x, y] of [[W / 2, H / 2], [0, 0], [W, 0], [0, H], [W, H]] as const) {
      g.save();
      g.translate(x, y);
      g.scale(0.92, 0.92);
      motif();
      g.restore();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / REPEAT[0], 1 / REPEAT[1]);
  return map;
}

/** How large one repeat of the floor is, in metres. There are two slabs of each colour across it. */
export const SLABS = 1.7;

/** A floor of polished stone, light and dark, laid at an angle to the walls. No two slabs are the same within one repeat. */
export function chequered(): THREE.CanvasTexture {
  const N = 2048;
  const half = N / 4;
  const map = lettering(N, N, (g) => {
    g.fillStyle = '#3a2a20';
    g.fillRect(0, 0, N, N);
    const slab = (x: number, y: number, dark: boolean, seed: number) => {
      const random = dice(seed);
      g.save();
      g.translate(x, y);
      g.beginPath();
      const r = half - 3;
      g.moveTo(0, -r);
      g.lineTo(r, 0);
      g.lineTo(0, r);
      g.lineTo(-r, 0);
      g.closePath();
      g.clip();
      g.fillStyle = dark ? ['#6d5140', '#654a3a', '#745645'][seed % 3]! : ['#c3b190', '#cbb998', '#bba986'][seed % 3]!;
      g.fillRect(-half, -half, half * 2, half * 2);
      // Clouds, and then veins that run through all of it in about the same direction.
      for (let i = 0; i < 46; i++) {
        const [a, b, size] = [(random() - 0.5) * half * 2, (random() - 0.5) * half * 2, half * (0.08 + random() * 0.4)];
        const cloud = g.createRadialGradient(a, b, 0, a, b, size);
        cloud.addColorStop(0, `rgb(${random() < 0.5 ? (dark ? '40 24 16' : '140 112 80') : dark ? '150 116 92' : '236 222 192'} / .16)`);
        cloud.addColorStop(1, 'rgb(0 0 0 / 0)');
        g.fillStyle = cloud;
        g.fillRect(-half, -half, half * 2, half * 2);
      }
      const way = random() * TURN;
      g.lineCap = 'round';
      for (let i = 0; i < (dark ? 11 : 9); i++) {
        let [a, b] = [(random() - 0.5) * half * 2.4 - Math.cos(way) * half * 1.3, (random() - 0.5) * half * 2.4 - Math.sin(way) * half * 1.3];
        let turn = way + (random() - 0.5) * 0.5;
        const thick = 0.7 + random() ** 3 * 5;
        g.strokeStyle = dark ? `rgb(214 184 146 / ${(0.1 + random() * 0.24).toFixed(2)})` : `rgb(112 82 54 / ${(0.12 + random() * 0.26).toFixed(2)})`;
        for (let k = 0; k < 60; k++) {
          g.lineWidth = thick * (0.4 + random() * 0.9);
          g.beginPath();
          g.moveTo(a, b);
          turn += (random() - 0.5) * 0.62 + (way - turn) * 0.12;
          a += Math.cos(turn) * half * 0.05;
          b += Math.sin(turn) * half * 0.05;
          g.lineTo(a, b);
          g.stroke();
        }
      }
      g.restore();
    };
    for (let i = 0; i <= 2; i++)
      for (let j = 0; j <= 2; j++) {
        slab(i * half * 2, j * half * 2, false, 11 + (i % 2) + (j % 2) * 2);
        if (i < 2 && j < 2) slab((i * 2 + 1) * half, (j * 2 + 1) * half, true, 71 + i + j * 2);
      }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / SLABS, 1 / SLABS);
  return map;
}

/** A line as an engraving machine draws it: a wheel that rolls inside another one, over and over. */
function rosette(g: Draw, x: number, y: number, r: number, { petals, deep, lines, ink, wide = 0.7, from = 0 }: { petals: number; deep: number; lines: number; ink: string; wide?: number; from?: number }): void {
  g.strokeStyle = ink;
  g.lineWidth = wide;
  for (let k = 0; k < lines; k++) {
    const t = k / lines;
    g.beginPath();
    for (let i = 0; i <= petals * 24; i++) {
      const a = (i / (petals * 24)) * TURN;
      const out = r * (from + (1 - from) * (1 - deep + deep * Math.cos(a * petals + t * TURN)) * (0.86 + 0.14 * Math.cos(a * petals * 2 - t * TURN)));
      if (i) g.lineTo(x + Math.cos(a) * out, y + Math.sin(a) * out);
      else g.moveTo(x + Math.cos(a) * out, y + Math.sin(a) * out);
    }
    g.stroke();
  }
}

/** Two waves that keep crossing, all the way around a piece of paper. */
function border(g: Draw, W: number, H: number, inset: number, wide: number, ink: string): void {
  g.strokeStyle = ink;
  g.lineWidth = 0.8;
  const [w, h] = [W - inset * 2, H - inset * 2];
  const line = (from: [number, number], long: number, turn: number, waves: number) => {
    g.save();
    g.translate(...from);
    g.rotate(turn);
    for (let k = 0; k < 14; k++) {
      g.beginPath();
      for (let i = 0; i <= waves * 16; i++) {
        const t = i / (waves * 16);
        const y = Math.sin(t * waves * TURN + (k / 14) * TURN) * wide * 0.46 * (0.7 + 0.3 * Math.cos(t * waves * TURN * 2));
        if (i) g.lineTo(t * long, y);
        else g.moveTo(t * long, y);
      }
      g.stroke();
    }
    g.restore();
  };
  const [across, down] = [Math.round(w / wide / 1.6), Math.round(h / wide / 1.6)];
  line([inset, inset], w, 0, across);
  line([inset, H - inset], w, 0, across);
  line([inset, inset], h, Math.PI / 2, down);
  line([W - inset, inset], h, Math.PI / 2, down);
  for (const [x, y] of [[inset, inset], [W - inset, inset], [inset, H - inset], [W - inset, H - inset]] as const) {
    g.fillStyle = '#e9dcbd';
    g.beginPath();
    g.arc(x, y, wide * 0.95, 0, TURN);
    g.fill();
    rosette(g, x, y, wide * 0.95, { petals: 8, deep: 0.34, lines: 12, ink });
  }
}

function paper(g: Draw, W: number, H: number): void {
  const old = g.createRadialGradient(W / 2, H * 0.45, H * 0.1, W / 2, H / 2, W * 0.62);
  old.addColorStop(0, '#efe4c8');
  old.addColorStop(1, '#dac79d');
  g.fillStyle = old;
  g.fillRect(0, 0, W, H);
}

function words(g: Draw, text: string, x: number, y: number, size: number, { ink = '#33211a', style = '500', space = 0, align = 'center' as CanvasTextAlign } = {}): void {
  g.fillStyle = ink;
  g.textAlign = align;
  g.font = `${style} ${size}px ${SERIF}`;
  g.letterSpacing = `${space}px`;
  g.fillText(text, x + (align === 'center' ? space / 2 : 0), y);
  g.letterSpacing = '0px';
}

/** The two papers over the steel. Both are as good as whoever signed them. */
export function certificate(which: 0 | 1): THREE.CanvasTexture {
  const [W, H] = [1072, 736];
  const [ink, soft] = which ? ['#2c4a3b', 'rgb(44 74 59 / .5)'] : ['#7a3323', 'rgb(122 51 35 / .5)'];
  return lettering(W, H, (g) => {
    paper(g, W, H);
    border(g, W, H, 58, 34, soft);
    rosette(g, W / 2, H * 0.5, 250, { petals: 18, deep: 0.16, lines: 20, ink: which ? 'rgb(44 74 59 / .17)' : 'rgb(122 51 35 / .17)', from: 0.35 });
    rosette(g, W / 2, H * 0.5, 160, { petals: 12, deep: 0.3, lines: 16, ink: which ? 'rgb(44 74 59 / .16)' : 'rgb(122 51 35 / .16)', from: 0.1 });
    words(g, which ? 'ONE BOND' : 'ONE SHARE', W / 2, 250, 104, { ink, style: '600', space: 10 });
    words(g, which ? 'between friends' : 'in whatever comes next', W / 2, 330, 54, { style: 'italic 400' });
    words(g, which ? 'Pays no interest, and lasts longer than most.' : 'It pays when it pays. Not to be sold in a hurry.', W / 2, 424, 33, { ink: '#4a3324' });
    for (const x of [212, W - 212]) {
      g.fillStyle = '#e9dcbd';
      g.beginPath();
      g.arc(x, 560, 74, 0, TURN);
      g.fill();
      rosette(g, x, 560, 74, { petals: 14, deep: 0.2, lines: 14, ink: soft });
      words(g, '1', x, 582, 66, { ink, style: '600' });
    }
    g.strokeStyle = 'rgb(51 33 26 / .7)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(W / 2 - 170, 600);
    g.lineTo(W / 2 + 170, 600);
    g.stroke();
    // Somebody has signed it, a long time ago.
    g.strokeStyle = 'rgb(40 34 60 / .75)';
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(W / 2 - 130, 588);
    for (const [a, b, c, d, e, f] of [[-120, 520, -88, 540, -100, 596], [-104, 616, -70, 560, -52, 566], [-40, 570, -48, 594, -32, 588], [-14, 580, -20, 556, -4, 566], [8, 574, -2, 596, 18, 586], [40, 574, 30, 540, 52, 552], [70, 562, 30, 604, 150, 574]] as const) g.bezierCurveTo(W / 2 + a, b, W / 2 + c, d, W / 2 + e, f);
    g.stroke();
    words(g, 'Whoever signs', W / 2, 630, 22, { ink: '#5d4636', style: 'italic 400' });
  });
}

/** Three things about money that are true at any time. */
export function engraving(which: number): THREE.CanvasTexture {
  const [W, H] = [1040, 736];
  return lettering(W, H, (g) => {
    paper(g, W, H);
    border(g, W, H, 50, 26, 'rgb(74 50 32 / .5)');
    const [left, right, low, high] = [150, W - 150, H - 170, 190];
    const ink = '#3a2618';
    const axis = () => {
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(left, high - 20);
      g.lineTo(left, low);
      g.lineTo(right + 14, low);
      g.stroke();
    };
    const curve = (at: (t: number) => number, colour: string, wide = 4) => {
      g.strokeStyle = colour;
      g.lineWidth = wide;
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 200; i++) {
        const [x, y] = [left + (i / 200) * (right - left), low - at(i / 200) * (low - high)];
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    };
    /** Thin lines under a curve, closer to each other than any pen could draw them. */
    const hatched = (at: (t: number) => number, colour: string) => {
      g.strokeStyle = colour;
      g.lineWidth = 0.9;
      for (let x = left; x <= right; x += 5) {
        g.beginPath();
        g.moveTo(x, low);
        g.lineTo(x, low - at((x - left) / (right - left)) * (low - high));
        g.stroke();
      }
    };
    if (which === 0) {
      words(g, 'One coin at seven per cent', W / 2, 142, 52);
      const grown = (t: number) => (1.07 ** (t * 100) - 1) / (1.07 ** 100 - 1);
      hatched(grown, 'rgb(138 47 34 / .5)');
      axis();
      curve(grown, '#8a2f22');
      for (const years of [0, 25, 50, 75, 100]) {
        const x = left + (years / 100) * (right - left);
        words(g, String(years), x, low + 38, 28, { ink });
        const coins = Math.round(1.07 ** years);
        if (years) words(g, String(coins), x - (years === 100 ? 20 : 0), low - grown(years / 100) * (low - high) - 14, 32, { ink: '#8a2f22', align: years === 100 ? 'right' : 'center' });
      }
      words(g, 'years', W / 2, low + 76, 28, { ink, style: 'italic 400' });
    } else if (which === 1) {
      words(g, 'What everybody agrees on', W / 2, 142, 52);
      axis();
      const [supply, demand] = [(t: number) => 0.12 + 0.78 * t ** 1.4, (t: number) => 0.92 - 0.78 * t ** 0.72];
      curve(supply, '#2c4a3b');
      curve(demand, '#8a2f22');
      let meet = 0;
      while (supply(meet) < demand(meet)) meet += 0.001;
      const [x, y] = [left + meet * (right - left), low - supply(meet) * (low - high)];
      g.setLineDash([3, 7]);
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(left, y);
      g.lineTo(x, y);
      g.lineTo(x, low);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = ink;
      g.beginPath();
      g.arc(x, y, 9, 0, TURN);
      g.fill();
      words(g, 'the price', x + 26, y + 10, 34, { ink, style: 'italic 400', align: 'left' });
      words(g, 'who sells', right - 30, low - supply(0.93) * (low - high) - 26, 30, { ink: '#2c4a3b', style: 'italic 400', align: 'right' });
      words(g, 'who buys', right, low - demand(1) * (low - high) - 22, 30, { ink: '#8a2f22', style: 'italic 400', align: 'right' });
    } else {
      words(g, 'Heads or tails, a thousand times', W / 2, 142, 52);
      // Pascal has worked out how often each of them comes up. It always looks like this.
      const bell = (t: number) => Math.exp(-(((t - 0.5) * 6.4) ** 2) / 2);
      hatched(bell, 'rgb(36 72 77 / .5)');
      axis();
      curve(bell, '#24484d');
      for (const heads of [450, 475, 500, 525, 550]) words(g, String(heads), left + (0.5 + (heads - 500) / 15.81 / 6.4) * (right - left), low + 38, 28, { ink });
      words(g, 'heads', W / 2, low + 76, 28, { ink, style: 'italic 400' });
    }
  });
}

/** Two pages of an account book. Whatever is in there, it adds up. */
export function pages(side: 0 | 1): THREE.CanvasTexture {
  const [W, H] = [384, 496];
  return lettering(W, H, (g) => {
    g.fillStyle = '#ebdfc3';
    g.fillRect(0, 0, W, H);
    const shade = g.createLinearGradient(0, 0, W, 0);
    for (const [at, c] of side ? ([[0, 'rgb(70 44 20 / .34)'], [0.14, 'rgb(70 44 20 / 0)']] as const) : ([[0.86, 'rgb(70 44 20 / 0)'], [1, 'rgb(70 44 20 / .34)']] as const)) shade.addColorStop(at, c);
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);
    for (const x of [44, 250, 306, 352]) {
      g.fillStyle = 'rgb(150 60 44 / .5)';
      g.fillRect(x, 24, 1.4, H - 48);
    }
    const random = dice(1494 + side);
    let sum = 0;
    for (let i = 0; i < 20; i++) {
      const y = 48 + i * 21.5;
      g.fillStyle = 'rgb(60 80 100 / .3)';
      g.fillRect(16, y + 5, W - 32, 1);
      if (i > 17) continue;
      // Nobody can read this, and nobody has to.
      g.strokeStyle = 'rgb(44 34 60 / .8)';
      g.lineWidth = 1.3;
      g.beginPath();
      let x = 52;
      g.moveTo(x, y);
      for (let k = 0; k < 9 + random() * 13; k++) {
        const tall = random() < 0.24 ? 11 : 5;
        g.quadraticCurveTo(x + 2, y - tall, x + 5 + random() * 3, y - random() * 2);
        x += 7 + (random() < 0.18 ? 8 : 0);
      }
      g.stroke();
      const amount = Math.floor(1 + random() ** 3 * 900);
      sum += amount;
      words(g, String(amount), 300, y + 1, 17, { ink: 'rgb(44 34 60 / .85)', align: 'right', style: 'italic 400' });
    }
    words(g, String(sum), 300, 48 + 19 * 21.5, 19, { ink: 'rgb(130 40 30 / .9)', align: 'right', style: 'italic 600' });
  });
}

/** A shade of green glass with a bulb under it: bright where it is open, and dark where it bends over. */
export function shaded(): THREE.CanvasTexture {
  return lettering(16, 128, (g) => {
    const glow = g.createLinearGradient(0, 128, 0, 0);
    for (const [at, c] of [[0, '#ffffff'], [0.3, '#cfcfcf'], [0.65, '#8a8a8a'], [1, '#4c4c4c']] as const) glow.addColorStop(at, c);
    g.fillStyle = glow;
    g.fillRect(0, 0, 16, 128);
  });
}

/** What light looks like in a globe of white glass. */
export function frosted(): THREE.CanvasTexture {
  return lettering(64, 128, (g) => {
    const glow = g.createLinearGradient(0, 0, 0, 128);
    for (const [at, c] of [[0, '#a8a8a8'], [0.3, '#e2e2e2'], [0.55, '#ffffff'], [0.82, '#e8e8e8'], [1, '#b4b4b4']] as const) glow.addColorStop(at, c);
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 128);
  });
}

/** Small brass plates with something engraved in them, one below the other. */
export function plates(names: readonly string[]): THREE.CanvasTexture {
  return lettering(384, 96 * names.length, (g) => {
    names.forEach((name, i) => {
      const brass = g.createLinearGradient(0, i * 96, 384, i * 96 + 96);
      for (const [at, c] of [[0, '#b18a4c'], [0.4, '#c9a463'], [0.6, '#bd9553'], [1, '#a37c40']] as const) brass.addColorStop(at, c);
      g.fillStyle = brass;
      g.fillRect(0, i * 96, 384, 96);
      words(g, name.toUpperCase(), 192, i * 96 + 65, name.length > 8 ? 47 : 54, { ink: '#24140a', style: '600', space: 5 });
    });
  });
}

/** How the letters of the board are laid out on one picture: so many across and down, and how large each is in pixels. */
export const TYPE = { across: 8, down: 6, wide: 96, high: 144 } as const;
/** Every letter the board has, on a black flap that is folded in the middle. */
export function types(glyphs: string): THREE.CanvasTexture {
  const { across, down, wide: w, high: h } = TYPE;
  const map = lettering(across * w, down * h, (g) => {
    for (let i = 0; i < across * down; i++) {
      const [x, y] = [(i % across) * w, Math.floor(i / across) * h];
      // The upper half hangs over the lower one, and gets a bit more light.
      for (const [from, a, b] of [[0, '#221c18', '#1a1512'], [h / 2, '#120e0b', '#1c1713']] as const) {
        const flap = g.createLinearGradient(0, y + from, 0, y + from + h / 2);
        flap.addColorStop(0, a);
        flap.addColorStop(from ? 0.3 : 1, b);
        g.fillStyle = flap;
        g.fillRect(x, y + from, w, h / 2);
      }
      const it = glyphs[i] ?? ' ';
      g.save();
      g.translate(x + w / 2, y + h / 2);
      g.font = '600 104px "Besley Variable", "Rockwell", serif';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = '#efe2c6';
      // Wide letters have to pull their elbows in, as on the real ones.
      const wide = g.measureText(it).width;
      g.scale(Math.min(1, (w * 0.84) / wide), 1);
      g.fillText(it, 0, 37);
      g.restore();
      // The fold, and the pins it hangs on.
      g.fillStyle = 'rgb(8 5 3 / .9)';
      g.fillRect(x, y + h / 2 - 1.5, w, 3);
      for (const k of [0, w - 5]) g.fillRect(x + k, y + h / 2 - 9, 5, 18);
    }
  });
  map.anisotropy = 4;
  return map;
}

/** What is written above the letters, so far apart as `at` says, from 0 to 1. */
export function headings(names: readonly { text: string; at: number; align: 'left' | 'right' }[], wide: number, high: number): THREE.CanvasTexture {
  const H = 72;
  const W = Math.round((H * wide) / high);
  return lettering(W, H, (g) => {
    g.fillStyle = '#1d1814';
    g.fillRect(0, 0, W, H);
    for (const { text, at, align } of names) words(g, text.toUpperCase(), at * W, H * 0.66, 40, { ink: '#bd9550', style: '600', space: 6, align });
  });
}

/** A small clock for somewhere else in the world. There is only room for four numbers. */
export function dial(): THREE.CanvasTexture {
  return lettering(256, 256, (g) => {
    const old = g.createRadialGradient(128, 118, 20, 128, 128, 131);
    for (const [at, c] of [[0, '#fbf1d9'], [0.7, '#f3e4c3'], [1, '#d8bf8e']] as const) old.addColorStop(at, c);
    g.fillStyle = old;
    g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    g.fillStyle = '#21160f';
    for (let i = 0; i < 60; i++) {
      g.save();
      g.rotate((i / 60) * TURN);
      g.fillRect(i % 5 ? -0.7 : -3, -121, i % 5 ? 1.4 : 6, i % 5 ? 8 : 15);
      g.restore();
    }
    g.textBaseline = 'middle';
    for (const [text, x, y] of [['XII', 0, -84], ['III', 86, 2], ['VI', 0, 86], ['IX', -84, 2]] as const) words(g, text, x, y, 44, { ink: '#21160f', style: '600' });
  });
}

/** What is on every one of the boxes that people rent: a number, and holes for two keys. Nobody can open one alone. */
export function numbers(across: number, up: number): THREE.CanvasTexture {
  const [w, h] = [96, 64];
  return lettering(across * w, up * h, (g) => {
    for (let i = 0; i < across * up; i++) {
      const [x, y] = [(i % across) * w, Math.floor(i / across) * h];
      const brass = g.createLinearGradient(x, y, x + w, y + h);
      brass.addColorStop(0, '#a9874f');
      brass.addColorStop(0.5, '#bf9b5e');
      brass.addColorStop(1, '#9c7a43');
      g.fillStyle = brass;
      g.fillRect(x, y, w, h);
      words(g, String(i + 1), x + w / 2, y + 30, 30, { ink: '#22140a', style: '600' });
      g.fillStyle = '#1c110a';
      for (const k of [-1, 1]) {
        g.beginPath();
        g.arc(x + w / 2 + k * 20, y + 45, 4.2, 0, TURN);
        g.fill();
        g.fillRect(x + w / 2 + k * 20 - 1.7, y + 45, 3.4, 11);
      }
    }
  });
}
