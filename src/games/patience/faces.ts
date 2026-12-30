import type * as THREE from 'three';
import { lettering } from '../../casa/shell';
import { suit, type Suit } from '../suits';
import { tram } from '../tram';

/** The pictures on the cards. All of them are drawn here, on one sheet. */

type Draw = CanvasRenderingContext2D;
/** So many next to each other, and how large one of them is before it is made smaller. */
export const [ACROSS, DOWN] = [9, 6];
const [W, H] = [226, 317];
const [INK, RED, PAPER, GOLD, BLUE] = ['#1f1a17', '#b3241b', '#f8f0dd', '#cf9a3a', '#24406e'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** Where the pips are: how far across, and how far down. The same as on every other pack since about 1800. */
const [L, M, R] = [0.29, 0.5, 0.71];
const PIPS: [number, number][][] = [
  [],
  [[M, 0.2], [M, 0.8]],
  [[M, 0.2], [M, 0.5], [M, 0.8]],
  [[L, 0.2], [R, 0.2], [L, 0.8], [R, 0.8]],
  [[L, 0.2], [R, 0.2], [M, 0.5], [L, 0.8], [R, 0.8]],
  [[L, 0.2], [R, 0.2], [L, 0.5], [R, 0.5], [L, 0.8], [R, 0.8]],
  [[L, 0.2], [R, 0.2], [M, 0.35], [L, 0.5], [R, 0.5], [L, 0.8], [R, 0.8]],
  [[L, 0.2], [R, 0.2], [M, 0.35], [L, 0.5], [R, 0.5], [M, 0.65], [L, 0.8], [R, 0.8]],
  [[L, 0.2], [R, 0.2], [L, 0.4], [R, 0.4], [M, 0.5], [L, 0.6], [R, 0.6], [L, 0.8], [R, 0.8]],
  [[L, 0.2], [R, 0.2], [M, 0.3], [L, 0.4], [R, 0.4], [L, 0.6], [R, 0.6], [M, 0.7], [L, 0.8], [R, 0.8]],
];

const blob = (g: Draw, colour: string, points: number[][], line = INK, wide = 2) => {
  g.beginPath();
  points.forEach((p, i) => (i === 0 ? g.moveTo(p[0]!, p[1]!) : p.length === 2 ? g.lineTo(p[0]!, p[1]!) : p.length === 4 ? g.quadraticCurveTo(p[0]!, p[1]!, p[2]!, p[3]!) : g.bezierCurveTo(p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5]!)));
  g.closePath();
  g.fillStyle = colour;
  g.fill();
  g.strokeStyle = line;
  g.lineWidth = wide;
  g.stroke();
};
const dot = (g: Draw, colour: string, x: number, y: number, r: number) => {
  g.fillStyle = colour;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};

/** A king, a queen or a knave down to the chest. The middle of the card is at 0, and the head is above it. */
function person(g: Draw, rank: 10 | 11 | 12, which: Suit): void {
  const [coat, lining] = which === 1 ? [RED, BLUE] : which === 2 ? ['#c9602a', RED] : which === 0 ? [BLUE, RED] : ['#2c5a3c', '#8c2a20'];
  const [face, hair] = ['#f3d7b2', which === 1 || which === 2 ? '#c98f3b' : '#5b3a22'];
  // Shoulders, and a coat with a pattern on it.
  blob(g, coat, [[-66, 4], [-64, -28, -34, -38], [0, -46, 34, -38], [64, -28, 66, 4]]);
  g.save();
  g.clip();
  g.strokeStyle = GOLD;
  g.lineWidth = 2.5;
  for (let i = -6; i < 7; i++) {
    g.beginPath();
    g.moveTo(i * 15 - 40, 6);
    g.lineTo(i * 15 + 10, -46);
    g.moveTo(i * 15 + 40, 6);
    g.lineTo(i * 15 - 10, -46);
    g.stroke();
  }
  g.restore();
  // The collar.
  blob(g, lining, [[-13, 4], [-27, -37], [0, -30, 27, -37], [13, 4]]);
  for (let i = 0; i < 3; i++) dot(g, GOLD, 0, -22 + i * 10, 3);
  if (rank === 11) {
    blob(g, hair, [[-27, -28], [-42, -66, -22, -90], [0, -104, 22, -90], [42, -66, 27, -28], [14, -24, 0, -34], [-14, -24, -27, -28]]);
  } else blob(g, hair, [[-24, -48], [-32, -72, -20, -88], [0, -98, 20, -88], [32, -72, 24, -48], [0, -36, -24, -48]]);
  // The neck and the face.
  blob(g, face, [[-8, -34], [-8, -50], [8, -50], [8, -34], [0, -28, -8, -34]], INK, 1.5);
  blob(g, face, [[-17, -78], [-19, -56, -9, -47], [0, -41, 9, -47], [19, -56, 17, -78], [0, -90, -17, -78]], INK, 1.8);
  if (rank === 12) blob(g, hair, [[-17, -64], [-20, -44, 0, -27], [20, -44, 17, -64], [9, -55, 0, -58], [-9, -55, -17, -64]], INK, 1.5);
  g.strokeStyle = INK;
  g.lineWidth = 1.8;
  for (const s of [-1, 1]) {
    dot(g, INK, s * 7, -68, 1.9);
    g.beginPath();
    g.arc(s * 7, -70, 5, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(1, -67);
  g.quadraticCurveTo(5, -60, 0, -59);
  g.stroke();
  g.strokeStyle = '#a03a2a';
  g.beginPath();
  g.arc(0, -56.5, 4.5, 0.3, Math.PI - 0.3);
  g.stroke();
  if (rank === 12) {
    blob(g, GOLD, [[-24, -80], [-30, -110], [-15, -97], [0, -118], [15, -97], [30, -110], [24, -80], [0, -88, -24, -80]]);
    for (const [x, y] of [[-30, -110], [0, -118], [30, -110]] as const) dot(g, lining, x, y - 1, 4.5);
    for (const x of [-13, 0, 13]) dot(g, coat, x, -90 + Math.abs(x) * 0.12, 3);
  } else if (rank === 11) {
    blob(g, GOLD, [[-20, -84], [-24, -102], [-12, -95], [-6, -108], [0, -96], [6, -108], [12, -95], [24, -102], [20, -84], [0, -92, -20, -84]]);
    // She holds a flower.
    g.strokeStyle = '#2c5a3c';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(42, -4);
    g.quadraticCurveTo(40, -32, 50, -48);
    g.stroke();
    for (let i = 0; i < 6; i++) dot(g, lining, 50 + Math.cos(i * 1.047) * 6, -52 + Math.sin(i * 1.047) * 6, 4.6);
    dot(g, GOLD, 50, -52, 3.6);
  } else {
    blob(g, lining, [[-29, -80], [-34, -96, -12, -101], [12, -105, 30, -93], [36, -86, 27, -79], [0, -88, -29, -80]]);
    blob(g, PAPER, [[18, -93], [30, -122, 56, -112], [44, -108, 40, -96], [32, -88, 18, -93]], INK, 1.5);
  }
  if (rank !== 11) {
    // He holds something that is taller than he is.
    g.strokeStyle = GOLD;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-49, 4);
    g.lineTo(-49, -88);
    g.stroke();
    if (rank === 12) dot(g, GOLD, -49, -92, 7);
    else blob(g, '#c9c4b8', [[-49, -112], [-41, -92], [-49, -84], [-57, -92]], INK, 1.5);
  }
}

/** The same person twice, once upside down, in a frame on a card. Kings are 12, queens 11 and knaves 10. */
export function court(g: Draw, rank: 10 | 11 | 12, which: Suit): void {
  const [x, y, w, h] = [35, 49, W - 70, H - 98];
  g.fillStyle = '#f1e2bd';
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (const upside of [false, true]) {
    g.save();
    g.translate(W / 2, H / 2);
    if (upside) g.rotate(Math.PI);
    g.scale(0.92, 0.9);
    person(g, rank, which);
    g.restore();
  }
  // A sash where the two of them meet.
  g.fillStyle = GOLD;
  g.fillRect(x, H / 2 - 5, w, 10);
  g.fillStyle = INK;
  g.fillRect(x, H / 2 - 6, w, 1.5);
  g.fillRect(x, H / 2 + 4.5, w, 1.5);
  for (let i = 0; i < 9; i++) suit(g, which, x + 14 + i * 16, H / 2, 7);
  g.fillStyle = which === 1 || which === 2 ? RED : INK;
  suit(g, which, x + 20, y + 22, 28);
  suit(g, which, x + w - 20, y + h - 22, 28, true);
  g.restore();
  g.strokeStyle = which === 1 || which === 2 ? RED : INK;
  g.lineWidth = 2;
  g.strokeRect(x, y, w, h);
}

function card(g: Draw, n: number): void {
  const [which, rank] = [Math.floor(n / 13) as Suit, n % 13];
  const ink = which === 1 || which === 2 ? RED : INK;
  g.fillStyle = PAPER;
  g.fillRect(-3, -3, W + 6, H + 6);
  if (rank > 9) court(g, rank as 10 | 11 | 12, which);
  g.fillStyle = ink;
  if (rank === 0) {
    suit(g, which, W / 2, H / 2, 104);
    if (which === 0) {
      // The ace of spades has always been the one with the ornaments.
      g.fillStyle = PAPER;
      suit(g, 0, W / 2, H / 2 + 2, 74);
      g.fillStyle = ink;
      suit(g, 1, W / 2, H / 2 + 2, 34, true);
    }
  } else if (rank < 10) for (const [x, y] of PIPS[rank]!) suit(g, which, x * W, (y - 0.5) * H * 0.94 + H / 2, rank > 7 ? 41 : 46, y > 0.5);
  // What it is, twice. It has to be readable when only this strip can be seen.
  for (const upside of [false, true]) {
    g.save();
    if (upside) {
      g.translate(W, H);
      g.rotate(Math.PI);
    }
    g.fillStyle = PAPER;
    g.fillRect(5, 6, rank === 9 ? 94 : 82, 40);
    g.fillStyle = ink;
    g.font = '700 47px "Besley Variable"';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const text = RANKS[rank]!;
    if (rank === 9) {
      g.save();
      g.translate(8, 43);
      g.scale(0.84, 1);
      g.fillText(text, 0, 0);
      g.restore();
    } else g.fillText(text, 10, 43);
    suit(g, which, rank === 9 ? 80 : 63, 27, 32);
    g.restore();
  }
  // Where one card ends and the next one begins.
  g.strokeStyle = 'rgb(60 40 20 / 0.5)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(1.5, 1.5, W - 3, H - 3, 15);
  g.stroke();
}

/** All fifty-two faces, a suit after the other. */
export const faces = (small: boolean): THREE.CanvasTexture => {
  const k = small ? 0.75 : 1;
  const map = lettering(Math.round(ACROSS * W * k), Math.round(DOWN * H * k), (g) => {
    g.scale(k, k);
    for (let n = 0; n < 52; n++) {
      g.save();
      g.translate((n % ACROSS) * W, Math.floor(n / ACROSS) * H);
      g.beginPath();
      g.rect(0, 0, W, H);
      g.clip();
      card(g, n);
      g.restore();
    }
  });
  map.anisotropy = 4;
  return map;
};

/** The back: a tram on a hill, both ways up. */
export const back = (): THREE.CanvasTexture => {
  const map = lettering(W * 2, H * 2, (g) => {
    g.scale(2, 2);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#7d1f1a';
    g.beginPath();
    g.roundRect(11, 11, W - 22, H - 22, 7);
    g.fill();
    g.save();
    g.clip();
    // Small diamonds, like on old tiles.
    g.fillStyle = '#93302a';
    for (let y = 0; y < 26; y++) for (let x = 0; x < 19; x++) if ((x + y) % 2) suit(g, 2, x * 12.6, y * 12.7, 11);
    g.restore();
    g.strokeStyle = '#d8b06a';
    g.lineWidth = 1.6;
    g.beginPath();
    g.roundRect(17, 17, W - 34, H - 34, 4);
    g.stroke();
    // An oval in the middle, with the same view from either end.
    g.save();
    g.beginPath();
    g.ellipse(W / 2, H / 2, 64, 104, 0, 0, 7);
    g.fillStyle = '#f0dfb6';
    g.fill();
    g.stroke();
    g.clip();
    for (const upside of [false, true]) {
      g.save();
      g.translate(W / 2, H / 2);
      if (upside) g.rotate(Math.PI);
      g.beginPath();
      g.rect(-70, -110, 140, 110);
      g.clip();
      dot(g, '#dc7a34', 26, -68, 14);
      tram(g, -4, -12, 66);
      g.restore();
    }
    g.fillStyle = '#7d1f1a';
    g.fillRect(0, H / 2 - 3, W, 6);
    g.restore();
    g.strokeStyle = 'rgb(60 40 20 / 0.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(1.5, 1.5, W - 3, H - 3, 15);
    g.stroke();
  });
  map.anisotropy = 4;
  return map;
};
