import * as THREE from 'three';
import { solid } from '../../casa/shadow';
import { lettering } from '../../casa/shell';
import { dated } from '../../lib/written';
import type { Story } from '../live/news';
import { LINE, LINES, onPaper, PAPER } from '../plan';
import { made } from '../stuff';

const [W, H] = [1024, Math.round((1024 * PAPER.high) / PAPER.wide)];
const FONT = '"EB Garamond Variable", Garamond, serif';

/** Breaks a text into lines, and leaves out what there is no room for. */
function lines(g: CanvasRenderingContext2D, text: string, wide: number, most: number): string[] {
  const all: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (g.measureText(longer).width <= wide) line = longer;
    else {
      if (line) all.push(line);
      line = word;
    }
  }
  all.push(line);
  if (all.length <= most) return all;
  let last = all[most - 1]!;
  while (g.measureText(`${last}…`).width > wide) last = last.replace(/\s*\S+$/, '');
  return [...all.slice(0, most - 1), `${last.replace(/[,.;:]$/, '')}…`];
}

/** The paper on its stand, with what people really write today. It imitates no paper there is. */
export class Paper {
  readonly mesh: THREE.Mesh;
  private pen: CanvasRenderingContext2D;
  private map: THREE.CanvasTexture;
  /** What is on it. Before anything has been printed, that is not even an empty page. */
  private said: string | null = null;

  constructor() {
    const { wide, high } = PAPER;
    // It is a bit too thick to lie flat, and folded in the middle.
    const [p, uv, normal, point, index]: number[][] = [[], [], [], [], []];
    const { across, up } = LINES;
    for (let j = 0; j <= up; j++)
      for (let i = 0; i <= across; i++) {
        const [s, t] = [i / across, j / up];
        const off = 0.004 + 0.007 * Math.sin(Math.PI * s) ** 2 + 0.002 * Math.sin(t * Math.PI);
        p!.push(...onPaper((s - 0.5) * wide, (t - 0.5) * high, off));
        uv!.push(s, t);
        const [a, b] = [onPaper(0, 0, 0), onPaper(0, 0, 1)];
        normal!.push(...b.map((v, k) => v - a[k]!));
        const k = j * (across + 1) + i;
        point!.push(LINE[k]!);
        if (i < across && j < up) index!.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p!, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal!, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2));
    g.setAttribute('point', new THREE.Float32BufferAttribute(point!, 1));
    g.setIndex(index!);
    this.map = lettering(W, H, () => undefined);
    this.map.anisotropy = 8;
    this.pen = (this.map.image as HTMLCanvasElement).getContext('2d')!;
    this.mesh = solid(new THREE.Mesh(g, made({ map: this.map, lit: 'copy', colour: '#ece7dd', skin: { colour: '#ffffff', grain: 'mottled', depth: 0.04, gloss: 0.02 } })));
    this.print([], 0);
  }

  /** Prints a front page. True if there is something new on it. */
  print(stories: readonly Story[], now: number): boolean {
    const day = now ? dated(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const says = day + stories.map((s) => s.title).join();
    if (says === this.said) return false;
    this.said = says;
    const { pen: g } = this;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const sheet = g.createLinearGradient(0, 0, W, 0);
    for (const [at, c] of [[0, '#e9dfc6'], [0.46, '#efe6cf'], [0.5, '#d9cfb4'], [0.54, '#efe6cf'], [1, '#e6dcc2']] as const) sheet.addColorStop(at, c);
    g.fillStyle = sheet;
    g.fillRect(0, 0, W, H);
    g.fillStyle = g.strokeStyle = '#120e0a';
    const M = 46;
    const rule = (y: number, wide = 2, from = M, to = W - M) => g.fillRect(from, y, to - from, wide);
    g.textAlign = 'center';
    g.font = `600 104px "Besley Variable", ${FONT}`;
    g.fillText('News from Space', W / 2, 128);
    rule(162, 5);
    rule(171, 1.5);
    g.font = `italic 400 30px ${FONT}`;
    g.fillText(day ? `Lisbon, ${day}` : 'Lisbon', W / 2, 207);
    rule(222, 1.5);
    g.textAlign = 'left';
    const [first, ...others] = stories;
    if (!first) {
      g.textAlign = 'center';
      g.font = `italic 400 40px ${FONT}`;
      g.fillText('Today’s paper is on its way.', W / 2, 330);
      this.map.needsUpdate = true;
      return true;
    }
    const block = (s: Story, x: number, y: number, wide: number, size: number, most: number, text: number, low: number): number => {
      g.font = `600 ${size}px ${FONT}`;
      for (const l of lines(g, s.title, wide, most)) g.fillText(l, x, (y += size * 1.03));
      g.font = `700 23px ${FONT}`;
      g.save();
      g.globalAlpha = 0.8;
      g.letterSpacing = '1px';
      g.fillText(s.site.toUpperCase(), x, (y += 32));
      g.restore();
      y += 8;
      if (s.text) {
        // Thin letters would get lost in the light.
        g.font = `500 ${text}px ${FONT}`;
        const room = Math.max(0, Math.floor((low - y) / (text * 1.16)));
        if (room > 1) for (const l of lines(g, s.text, wide, room)) g.fillText(l, x, (y += text * 1.16));
      }
      return y;
    };
    // One across the whole page, and the others in two columns below it.
    let y = block(first, M, 240, W - M * 2, 70, 3, 35, 640);
    const top = (y += 26);
    rule(top, 1.5);
    const wide = (W - M * 2 - 44) / 2;
    g.fillRect(W / 2 - 0.75, top + 14, 1.5, H - top - 50);
    const foot = H - 34;
    const each = (foot - top) / 3;
    others.slice(0, 6).forEach((s, i) => {
      const x = i % 2 ? W / 2 + 22 : M;
      const from = top + Math.floor(i / 2) * each;
      if (i > 1) rule(from, 1, x, x + wide);
      block(s, x, from + 10, wide, 39, 3, 30, from + each - 12);
    });
    this.map.needsUpdate = true;
    return true;
  }
}
