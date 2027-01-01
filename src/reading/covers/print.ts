import { lettersFor } from '../../casa/dom';
import { dice } from '../../lib/dice';
import type { Look } from './look';

/** Prints covers: cloth, a frame in foil, a title, a picture and a name. */

const FACE = '"EB Garamond Variable", Garamond, serif';
type G = CanvasRenderingContext2D;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Lighter, or darker below 0. */
export const shaded = (hex: string, by: number): string => `rgb(${channels(hex).map((v) => Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by))).join(' ')})`;

/** Threads that go over and under each other. */
let woven: HTMLCanvasElement | undefined;
function weave(): HTMLCanvasElement {
  if (woven) return woven;
  woven = document.createElement('canvas');
  woven.width = woven.height = 96;
  const g = woven.getContext('2d')!;
  const random = dice(4);
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const up = (x + y) % 2;
      g.fillStyle = up ? `rgb(255 240 214 / ${0.035 + random() * 0.05})` : `rgb(0 0 0 / ${0.05 + random() * 0.07})`;
      g.fillRect(x * 2, y * 2, 2, 2);
    }
  }
  return woven;
}

/** A title on as many lines as it takes, and as large as it fits. */
function set(g: G, text: string, style: (px: number) => string, wide: number, high: number, most: number, spacing = 0): { lines: string[]; px: number } {
  const words = text.split(/\s+/);
  for (let px = most; ; px *= 0.94) {
    g.font = style(px);
    g.letterSpacing = `${px * spacing}px`;
    const lines: string[] = [];
    let line = '';
    let fits = true;
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (g.measureText(next).width <= wide || !line) line = next;
      else {
        lines.push(line);
        line = word;
      }
      if (g.measureText(line).width > wide) fits = false;
    }
    lines.push(line);
    // One short word by itself at the end looks like a mistake.
    if ((fits && lines.length * px * 1.06 <= high) || px < most * 0.28) return { lines, px };
  }
}

/** Something in foil: a dark edge below it, because it has been pressed in, and then the foil itself. */
function pressed(g: G, u: number, foil: CanvasGradient | string, draw: () => void): void {
  g.save();
  g.translate(u * 0.22, u * 0.34);
  g.fillStyle = g.strokeStyle = 'rgb(0 0 0 / .42)';
  draw();
  g.restore();
  g.fillStyle = g.strokeStyle = foil;
  draw();
}

/** The front of a book, onto this part of a canvas. */
export function front(g: G, look: Look, x: number, y: number, w: number, h: number): void {
  const u = w / 100;
  const tall = h / u;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x, y);
  g.scale(u, u);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if (look.waiting) card(g, look, tall);
  else cloth(g, look, tall);
  g.restore();
}

function cloth(g: G, { title, author, cloth: colour, foil, stamp, frame }: Look, tall: number): void {
  g.fillStyle = colour;
  g.fillRect(0, 0, 100, tall);
  const threads = g.createPattern(weave(), 'repeat')!;
  threads.setTransform(new DOMMatrix().scale(0.42));
  g.fillStyle = threads;
  g.fillRect(0, 0, 100, tall);
  // Many hands have held it, always at the same edge. And it bends right next to its back.
  const fade = (x0: number, y0: number, x1: number, y1: number, ...stops: [number, string][]) => {
    const it = g.createLinearGradient(x0, y0, x1, y1);
    for (const [at, c] of stops) it.addColorStop(at, c);
    g.fillStyle = it;
    g.fillRect(0, 0, 100, tall);
  };
  fade(0, 0, 100, tall, [0, 'rgb(255 236 200 / .1)'], [0.45, 'rgb(255 236 200 / 0)'], [1, 'rgb(0 0 0 / .16)']);
  fade(0, 0, 9, 0, [0, 'rgb(0 0 0 / .3)'], [0.35, 'rgb(255 236 200 / .1)'], [0.62, 'rgb(0 0 0 / .34)'], [0.8, 'rgb(0 0 0 / .1)'], [1, 'rgb(0 0 0 / 0)']);
  fade(100, 0, 94, 0, [0, 'rgb(255 236 200 / .2)'], [1, 'rgb(255 236 200 / 0)']);
  fade(0, 0, 0, 5, [0, 'rgb(255 236 200 / .18)'], [1, 'rgb(255 236 200 / 0)']);
  fade(0, tall, 0, tall - 5, [0, 'rgb(0 0 0 / .26)'], [1, 'rgb(0 0 0 / 0)']);

  const leaf = g.createLinearGradient(0, 0, 100, tall);
  for (const [at, by] of [[0, -0.08], [0.22, 0.28], [0.4, -0.06], [0.62, 0.2], [0.8, -0.16], [1, 0.05]] as const) leaf.addColorStop(at, shaded(foil, by));
  const inked = (draw: () => void) => pressed(g, 1, leaf, draw);
  const [left, right, up, down] = [14, 94, 6, tall - 6];
  const [wide, mid] = [right - left, (left + right) / 2];
  const box = (inset: number, line: number) => {
    g.lineWidth = line;
    g.strokeRect(left + inset, up + inset, wide - inset * 2, down - up - inset * 2);
  };
  const rule = (at: number, half: number, line = 0.7) => g.fillRect(mid - half, at - line / 2, half * 2, line);
  const dot = (cx: number, cy: number, r: number) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.fill();
  };
  /** A leaf that starts in a corner. */
  const sprig = (cx: number, cy: number, sx: number, sy: number) => {
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(cx, cy + sy * 15);
    g.bezierCurveTo(cx, cy + sy * 5, cx + sx * 5, cy, cx + sx * 15, cy);
    g.stroke();
    for (const [a, b, turn] of [[4.2, 4.2, 0.785], [1.4, 9.2, 1.2], [9.2, 1.4, 0.37]] as const) {
      g.save();
      g.translate(cx + sx * a, cy + sy * b);
      g.scale(sx, sy);
      g.rotate(turn);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(3, -2.4, 6.4, 0);
      g.quadraticCurveTo(3, 2.4, 0, 0);
      g.fill();
      g.restore();
    }
  };
  inked(() => {
    if (frame === 0) {
      box(0, 1);
      box(2.4, 0.45);
      for (const [cx, sx] of [[left + 4.6, 1], [right - 4.6, -1]] as const) for (const [cy, sy] of [[up + 4.6, 1], [down - 4.6, -1]] as const) sprig(cx, cy, sx, sy);
    } else if (frame === 1) {
      for (const [at, line] of [[up, 1.5], [up + 3, 0.5], [down, 1.5], [down - 3, 0.5]] as const) g.fillRect(left, at - line / 2, wide, line);
      for (let i = 0; i <= 12; i++) for (const at of [up + 6.4, down - 6.4]) dot(left + 1.2 + (i * (wide - 2.4)) / 12, at, 0.75);
    } else if (frame === 2) {
      box(0, 0.55);
      // Two lines that meet above the title.
      g.lineWidth = 0.9;
      for (const inset of [3, 5]) {
        g.beginPath();
        g.moveTo(left + inset, down - inset);
        g.lineTo(left + inset, up + 24);
        g.quadraticCurveTo(left + inset, up + inset + 1, mid, up + inset + 1);
        g.quadraticCurveTo(right - inset, up + inset + 1, right - inset, up + 24);
        g.lineTo(right - inset, down - inset);
        g.closePath();
        g.stroke();
      }
      for (const cx of [left + 7, right - 7]) dot(cx, up + 7, 1.6);
    } else {
      box(0, 1.6);
      box(3, 0.4);
      for (const cx of [left + 3, right - 3]) for (const cy of [up + 3, down - 3]) {
        g.save();
        g.translate(cx, cy);
        g.rotate(Math.PI / 4);
        g.fillRect(-2, -2, 4, 4);
        g.restore();
      }
    }
  });

  const caps = (px: number) => `600 ${px}px ${FACE}`;
  const { lines, px } = set(g, title.toUpperCase(), caps, wide - 19, tall * 0.35, 13.5, 0.035);
  const top = up + (frame === 2 ? 17 : 14);
  inked(() => {
    g.font = caps(px);
    g.letterSpacing = `${px * 0.035}px`;
    lines.forEach((line, i) => g.fillText(line, mid + px * 0.017, top + px * (0.68 + i * 1.06)));
  });
  const under = top + px * (lines.length * 1.06) + 2;
  const name = set(g, author, (p) => `italic 500 ${p}px ${FACE}`, wide - 20, 9, 8);
  const foot = down - 11;
  inked(() => {
    g.letterSpacing = '0px';
    g.font = `italic 500 ${name.px}px ${FACE}`;
    g.fillText(name.lines.join(' '), mid, foot + name.px * 0.2);
    rule(under, 9, 0.6);
    dot(mid, under, 1.1);
    if (author) rule(foot - 9, 9, 0.6);
  });
  const space = foot - 12 - (under + 3);
  const size = Math.min(wide * 0.6, space);
  inked(() => {
    g.save();
    g.translate(mid - size / 2, under + 3 + (space - size) / 2);
    g.scale(size / 100, size / 100);
    g.lineWidth = 3;
    g.lineJoin = g.lineCap = 'round';
    g.stroke(new Path2D(stamp));
    g.restore();
  });
}

/** A card that keeps a place free. */
function card(g: G, { title, author, stamp }: Look, tall: number): void {
  const ink = '#5b3b22';
  g.fillStyle = '#dcc89d';
  g.fillRect(0, 0, 100, tall);
  const old = g.createRadialGradient(50, tall * 0.45, 20, 50, tall * 0.45, 90);
  old.addColorStop(0, 'rgb(255 246 222 / .35)');
  old.addColorStop(1, 'rgb(120 78 34 / .3)');
  g.fillStyle = old;
  g.fillRect(0, 0, 100, tall);
  g.strokeStyle = g.fillStyle = ink;
  g.lineWidth = 0.8;
  g.setLineDash([3, 2.2]);
  g.strokeRect(6, 6, 88, tall - 12);
  g.setLineDash([]);
  const face = (p: number) => `600 ${p}px ${FACE}`;
  const { lines, px } = set(g, title, face, 74, tall * 0.26, 15);
  g.font = face(px);
  g.letterSpacing = '0px';
  lines.forEach((line, i) => g.fillText(line, 50, 17 + px * (0.7 + i * 1.02)));
  g.font = `italic 400 7.4px ${FACE}`;
  g.fillText(author, 50, 22 + px * (lines.length * 1.02) + 3);
  g.save();
  g.globalAlpha = 0.55;
  g.translate(30, tall * 0.5 - 8);
  g.scale(0.4, 0.4);
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.stroke(new Path2D(stamp));
  g.restore();
  g.font = `italic 500 8.4px ${FACE}`;
  g.fillText('Bring your own', 50, tall - 25);
  g.fillText('copy, please', 50, tall - 15.6);
}

/** Its back, for the few who look at it from the side. */
export function back(g: G, { short, cloth: colour, foil, waiting }: Look, x: number, y: number, w: number, h: number): void {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = waiting ? '#c9b386' : colour;
  g.fillRect(x, y, w, h);
  const round = g.createLinearGradient(x, 0, x + w, 0);
  for (const [at, c] of [[0, 'rgb(0 0 0 / .4)'], [0.35, 'rgb(255 236 200 / .12)'], [0.7, 'rgb(0 0 0 / 0)'], [1, 'rgb(0 0 0 / .35)']] as const) round.addColorStop(at, c);
  g.fillStyle = round;
  g.fillRect(x, y, w, h);
  if (!waiting) {
    g.fillStyle = foil;
    // Not at the very edge: everything that has no picture of its own takes its colour from there.
    for (const at of [0.05, 0.065, 0.2, 0.8, 0.935, 0.95]) g.fillRect(x + w * 0.16, y + h * at, w * 0.74, h * 0.004);
    g.translate(x + w / 2, y + h * 0.5);
    g.rotate(Math.PI / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = w * 0.56;
    g.font = `600 ${px}px ${FACE}`;
    px *= Math.min(1, (h * 0.54) / g.measureText(short).width);
    g.font = `600 ${px}px ${FACE}`;
    g.fillText(short, 0, px * 0.04);
  }
  g.restore();
}

/** Everything a cover needs has to be here before anybody can print one. */
export const ready = (): Promise<unknown> => Promise.all([`600 40px ${FACE}`, `italic 500 30px ${FACE}`].map((font) => lettersFor(font, 'Aéã')));

/** One by itself, so many pixels wide on the page. */
export function cover(look: Look, wide: number): HTMLCanvasElement {
  const it = document.createElement('canvas');
  const sharp = Math.min(3, devicePixelRatio || 1);
  it.width = Math.round(wide * sharp);
  it.height = Math.round((it.width * look.high) / look.wide);
  it.style.width = `${wide}px`;
  it.style.aspectRatio = `${look.wide} / ${look.high}`;
  it.className = 'cover';
  void ready().then(() => front(it.getContext('2d')!, look, 0, 0, it.width, it.height));
  return it;
}
