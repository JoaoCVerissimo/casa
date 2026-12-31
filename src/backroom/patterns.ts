import * as THREE from 'three';
import { lettering } from '../casa/shell';
import { court } from '../games/patience/faces';
import { suit, type Suit } from '../games/suits';
import { BAIZE, FIELD } from './plan';

/** Everything in the back room that is printed, painted, or made of coloured glass. */

type Draw = CanvasRenderingContext2D;

/** How large one repeat of the wallpaper is, in metres. */
export const REPEAT = [0.42, 0.63] as const;
/** Red on red: a pointed frame, and in it something between a flower and a spade. Velvet once, and quite worn by now. */
export function damask(): THREE.CanvasTexture {
  const [W, H] = [480, 720];
  const map = lettering(W, H, (g) => {
    g.fillStyle = '#5c231d';
    g.fillRect(0, 0, W, H);
    const one = (x: number, y: number) => {
      g.save();
      g.translate(x, y);
      g.strokeStyle = '#7a3a26';
      g.lineWidth = 7;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, -H * 0.5);
        g.bezierCurveTo(s * 30, -H * 0.33, s * W * 0.5, -H * 0.26, s * W * 0.5, 0);
        g.bezierCurveTo(s * W * 0.5, H * 0.26, s * 30, H * 0.33, 0, H * 0.5);
        g.stroke();
      }
      g.fillStyle = '#733123';
      const leaf = (angle: number, from: number, long: number, wide: number) => {
        g.save();
        g.translate(0, 46);
        g.rotate(angle);
        g.beginPath();
        g.moveTo(0, -from);
        g.bezierCurveTo(wide, -from - long * 0.35, wide * 0.9, -from - long * 0.75, 0, -from - long);
        g.bezierCurveTo(-wide * 0.9, -from - long * 0.75, -wide, -from - long * 0.35, 0, -from);
        g.fill();
        g.restore();
      };
      for (const s of [-1, 1]) for (const [a, long, wide] of [[0.52, 150, 25], [1.02, 126, 22], [1.55, 100, 19], [2.15, 84, 16], [2.7, 90, 15]] as const) leaf(s * a, 24, long, wide);
      leaf(0, 24, 176, 27);
      g.fillStyle = '#8a4a2c';
      suit(g, 0, 0, 48, 66);
      for (const [dx, dy] of [[0, -170], [0, 176], [-96, -84], [96, -84]] as const) {
        g.beginPath();
        g.arc(dx, dy, 8, 0, 7);
        g.fill();
      }
      g.restore();
    };
    for (const [x, y] of [[W / 2, H / 2], [0, 0], [W, 0], [0, H], [W, H]] as const) one(x, y);
    // What the threads leave.
    for (let y = 0; y < H; y += 4) {
      g.fillStyle = `rgb(0 0 0 / ${y % 8 ? 0.06 : 0.015})`;
      g.fillRect(0, y, W, 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / REPEAT[0], 1 / REPEAT[1]);
  return map;
}

const stadium = (g: Draw, x: number, y: number, half: number, r: number) => {
  g.beginPath();
  g.arc(x + half, y, r, -Math.PI / 2, Math.PI / 2);
  g.arc(x - half, y, r, Math.PI / 2, -Math.PI / 2);
  g.closePath();
};
/** The cloth on the table: a line to keep the chips behind, and room for five cards in the middle. `spots` says where they go, and how large they are. */
export function felt(spots: readonly (readonly [x: number, z: number])[], [wide, high]: readonly [wide: number, high: number]): THREE.CanvasTexture {
  const k = 1000;
  const [W, H] = [FIELD.x * 2 * k, FIELD.r * 2 * k];
  return lettering(W, H, (g) => {
    g.fillStyle = '#1f5c43';
    g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W / 2);
    glow.addColorStop(0, 'rgb(70 150 104 / 0.34)');
    glow.addColorStop(1, 'rgb(4 26 18 / 0.3)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = g.fillStyle = '#c9ab63';
    g.globalAlpha = 0.62;
    g.lineWidth = 5;
    const half = (FIELD.x - FIELD.r) * k;
    stadium(g, W / 2, H / 2, half, FIELD.r * k * 0.66);
    g.stroke();
    g.lineWidth = 2;
    stadium(g, W / 2, H / 2, half, FIELD.r * k * 0.63);
    g.stroke();
    g.globalAlpha = 0.34;
    g.lineWidth = 3;
    for (const [x, z] of spots) {
      g.beginPath();
      g.roundRect(W / 2 + (x - wide / 2) * k, H / 2 + (z - high / 2) * k, wide * k, high * k, 11);
      g.stroke();
    }
  });
}

/** The cloth on the small table: two thin lines all around, and one of the four suits in every corner. */
export function baize(): THREE.CanvasTexture {
  const S = 900;
  return lettering(S, S, (g) => {
    g.fillStyle = BAIZE.colour;
    g.fillRect(0, 0, S, S);
    const glow = g.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.72);
    glow.addColorStop(0, 'rgb(176 74 66 / 0.3)');
    glow.addColorStop(1, 'rgb(28 6 5 / 0.34)');
    g.fillStyle = glow;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = g.fillStyle = '#c9ab63';
    g.globalAlpha = 0.62;
    for (const [out, wide, round] of [[30, 4, 26], [40, 1.6, 18]] as const) {
      g.lineWidth = wide;
      g.beginPath();
      g.roundRect(out, out, S - out * 2, S - out * 2, round);
      g.stroke();
    }
    for (const [i, [x, y]] of ([[82, 82], [S - 82, 82], [S - 82, S - 82], [82, S - 82]] as const).entries()) suit(g, i as Suit, x, y, 42);
  });
}

/** The lamp: small panes of glass in lead, sixteen times around. Below, a band with the four suits. */
export function stained(): THREE.CanvasTexture {
  const [W, H, many] = [2048, 512, 16];
  const map = lettering(W, H, (g) => {
    const wide = W / many;
    for (let i = 0; i < many; i++) {
      const x = i * wide;
      const pane = (y0: number, y1: number, colours: readonly [string, string], a = 0, b = 1) => {
        const fill = g.createLinearGradient(0, y0, 0, y1);
        fill.addColorStop(0, colours[0]);
        fill.addColorStop(1, colours[1]);
        g.fillStyle = fill;
        g.fillRect(x + a * wide, y0, (b - a) * wide, y1 - y0);
      };
      pane(0, 150, ['#d9862c', '#f1b352']);
      pane(150, 330, i % 2 ? ['#efb65a', '#f7d489'] : ['#f3c46c', '#fae0a0']);
      // Two leaves reach up from the band.
      g.fillStyle = i % 2 ? '#3f7a45' : '#2f6a44';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + wide / 2, 332);
        g.bezierCurveTo(x + wide * (0.5 + s * 0.1), 270, x + wide * (0.5 + s * 0.46), 262, x + wide * (0.5 + s * 0.42), 196);
        g.bezierCurveTo(x + wide * (0.5 + s * 0.12), 226, x + wide * (0.5 + s * 0.02), 280, x + wide / 2, 332);
        g.fill();
      }
      pane(330, 450, ['#f6e3b4', '#fbeecb']);
      g.fillStyle = i % 4 === 1 || i % 4 === 2 ? '#c02a1c' : '#1f5a3c';
      suit(g, (i % 4) as Suit, x + wide / 2, 390, 84, false);
      pane(450, H, i % 2 ? ['#b8371f', '#a02c1a'] : ['#d98a2f', '#c97824']);
    }
    // The lead between them.
    g.strokeStyle = '#1a120c';
    g.lineWidth = 7;
    for (const y of [150, 330, 450]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    for (let i = 0; i <= many; i++) {
      g.beginPath();
      g.moveTo(i * wide, 0);
      g.lineTo(i * wide, H);
      g.stroke();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

/** One of the people on the cards, as large as somebody who is proud of it would have it. */
export const royal = (rank: 11 | 12, which: Suit): THREE.CanvasTexture =>
  lettering(660, 925, (g) => {
    g.fillStyle = '#efe0bb';
    g.fillRect(0, 0, 660, 925);
    g.strokeStyle = '#8a6a34';
    g.lineWidth = 3;
    g.strokeRect(34, 34, 592, 857);
    g.save();
    g.translate(330, 462);
    g.scale(3.5, 3.5);
    g.translate(-113, -158.5);
    court(g, rank, which);
    g.restore();
  });

/** All four suits next to each other, in gold on dark green. */
export const four = (): THREE.CanvasTexture =>
  lettering(1376, 400, (g) => {
    g.fillStyle = '#1d3429';
    g.fillRect(0, 0, 1376, 400);
    ([0, 1, 2, 3] as Suit[]).forEach((which) => {
      const x = 172 + which * 344;
      g.strokeStyle = '#a5833f';
      g.lineWidth = 4;
      g.strokeRect(x - 146, 26, 292, 348);
      g.lineWidth = 1.5;
      g.strokeRect(x - 136, 36, 272, 328);
      g.fillStyle = '#d0a856';
      suit(g, which, x, 200, 190);
      g.fillStyle = '#1d3429';
      suit(g, which, x, 200 + (which === 0 ? 8 : which === 1 ? -6 : 0), 120);
      g.fillStyle = '#d0a856';
      suit(g, which, x, 200 + (which === 0 ? 10 : which === 1 ? -8 : 0), 74);
    });
  });

/** All kinds of chips next to each other, and the button of whoever has dealt. Each one is a face, with its side in the strip above. */
export function chipFaces(): THREE.CanvasTexture {
  const S = 160;
  const COLOURS = [['#c08a2a', '#f3e2b4'], ['#57336f', '#e6d6b4'], ['#26221f', '#e3d3ae'], ['#256043', '#efe2c0'], ['#9f2b20', '#f1e3c4'], ['#ded3bb', '#7a5a34'], ['#f2e8d0', '#2a1c12']] as const;
  return lettering(S * 7, S * 1.25, (g) => {
    COLOURS.forEach(([body, light], i) => {
      const [x, y] = [i * S + S / 2, S * 0.25 + S / 2];
      g.fillStyle = body;
      g.fillRect(i * S, 0, S, S * 1.25);
      if (i === 6) {
        g.strokeStyle = '#b08a48';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(x, y, S * 0.41, 0, 7);
        g.stroke();
        g.fillStyle = light;
        g.font = `700 ${S * 0.56}px "Besley Variable"`;
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        g.fillText('D', x, y + S * 0.2);
        return;
      }
      g.fillStyle = light;
      // Six light spots around the edge, which go on down the side.
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        g.beginPath();
        g.arc(x, y, S * 0.5, a - 0.17, a + 0.17);
        g.arc(x, y, S * 0.385, a + 0.17, a - 0.17, true);
        g.fill();
        g.fillRect(i * S + (k / 6) * S - 4, 0, 9, S * 0.25);
      }
      g.strokeStyle = light;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, S * 0.35, 0, 7);
      g.stroke();
      g.globalAlpha = 0.9;
      suit(g, (i % 4) as Suit, x, y, S * 0.36);
      g.globalAlpha = 1;
    });
  });
}
