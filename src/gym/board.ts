import * as THREE from 'three';
import { decal, lettering } from '../casa/shell';
import type { News } from './desk';
import { plan } from './plan';
import { made } from './stuff';
import { entries, listen, thisWeek } from './training/diary';

const [COLUMNS, ROWS] = [14, 2];
/** Pixels: a flap with the gap next to it, and the edge around all of them. */
const [WIDE, HIGH, EDGE] = [72, 130, 12];
/** The order they are in. Whoever wants a K has to go through some of the letters before it. */
const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ-/:0123456789';
const FLIP = 0.075;

interface Cell {
  now: string;
  /** What is still to come, and how much of the first one has fallen. */
  next: string[];
  fallen: number;
}

/** Two lines of letters on flaps. They know how many workouts there were, and count along while somebody trains. */
export class Board {
  readonly mesh: THREE.Mesh;
  private cells: Cell[] = Array.from({ length: COLUMNS * ROWS }, () => ({ now: ' ', next: [], fallen: 0 }));
  private map: THREE.CanvasTexture;
  private pen!: CanvasRenderingContext2D;
  private training = false;
  /** It waits until somebody can see it. */
  private wait = 1.5;
  still = false;

  constructor(private wake: () => void) {
    this.map = lettering(COLUMNS * WIDE + EDGE * 2, ROWS * HIGH + EDGE * 2, (g) => {
      this.pen = g;
      g.fillStyle = '#140d08';
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    });
    this.cells.forEach((_, i) => this.draw(i));
    this.mesh = new THREE.Mesh(decal(plan, plan.boxes.findIndex((b) => b.tag === 'score'), 'Z', [0, 0, 1, 1], 0.001), made({ map: this.map }));
    this.mesh.receiveShadow = true;
    this.count();
    listen(() => this.count());
  }

  /** How many there were. */
  private count(): void {
    if (this.training) return;
    const all = entries();
    this.say(line('WORKOUTS', String(all.length)), line('THIS WEEK', String(thisWeek(all).length)));
  }

  /** While somebody trains it shows the same as the sheet, so it can be seen from everywhere. */
  time(time: Extract<News, { time: unknown }>['time']): void {
    this.training = !!time;
    if (!time) return this.count();
    const { phase, left, round, paused } = time;
    const name = paused ? 'PAUSED' : { ready: 'GET READY', warm: 'WARM-UP', work: 'WORK', rest: 'REST', cool: 'COOL-DOWN' }[phase];
    this.say(line(name, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`), round ? line('ROUND', round) : '');
  }

  private say(...lines: string[]): void {
    const text = lines.map((l) => l.padEnd(COLUMNS)).join('');
    this.cells.forEach((cell, i) => {
      const to = text[i]!;
      const last = cell.next.at(-1) ?? cell.now;
      if (last === to) return;
      const at = LETTERS.indexOf(to);
      // Numbers that only move on by one do so directly. Everything else has to look for its place.
      const long = this.still || /\d/.test(last + to) ? 1 : 3 + ((i * 7) % 5);
      cell.next = Array.from({ length: long }, (_, k) => LETTERS[(at - long + 1 + k + LETTERS.length) % LETTERS.length]!);
    });
    this.wake();
  }

  /** True while some of them are still falling. */
  update(dt: number): boolean {
    if (this.cells.every((c) => !c.next.length)) return false;
    if (this.wait > 0 && !this.training && !this.still) {
      this.wait -= dt;
      return true;
    }
    this.cells.forEach((cell, i) => {
      if (!cell.next.length) return;
      cell.fallen += this.still ? 1 : dt / FLIP;
      if (cell.fallen >= 1) {
        cell.now = cell.next.shift()!;
        cell.fallen = cell.next.length ? cell.fallen % 1 : 0;
      }
      this.draw(i);
    });
    this.map.needsUpdate = true;
    return true;
  }

  private draw(i: number): void {
    const { pen: g } = this;
    const { now, next: [next = now], fallen } = this.cells[i]!;
    const [x, y, w, h] = [EDGE + (i % COLUMNS) * WIDE + 3, EDGE + Math.floor(i / COLUMNS) * HIGH + 4, WIDE - 6, HIGH - 8];
    /** Half of a flap: which letter, the upper or the lower half, and how much of it is left. */
    const half = (letter: string, low: boolean, open = 1) => {
      if (open <= 0) return;
      g.save();
      g.translate(x, y + h / 2);
      g.scale(1, open);
      g.beginPath();
      g.rect(0, low ? 0 : -h / 2, w, h / 2);
      g.clip();
      const shade = g.createLinearGradient(0, -h / 2, 0, h / 2);
      for (const [at, c] of [[0, '#33241a'], [0.5, '#241810'], [0.5, '#1a110a'], [1, '#2a1c12']] as const) shade.addColorStop(at, c);
      g.fillStyle = shade;
      g.fillRect(0, -h / 2, w, h);
      g.fillStyle = `rgb(247 233 203 / ${0.5 + open * 0.5})`;
      g.font = '560 92px "Besley Variable", serif';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      const wide = g.measureText(letter).width;
      g.scale(Math.min(1, (w - 8) / Math.max(1, wide)), 1);
      g.fillText(letter, w / 2 / Math.min(1, (w - 8) / Math.max(1, wide)), 32);
      g.restore();
    };
    half(next, false);
    half(now, true);
    if (fallen < 0.5) half(now, false, 1 - fallen * 2);
    else half(next, true, fallen * 2 - 1);
    g.fillStyle = '#0a0503';
    g.fillRect(x, y + h / 2 - 1.5, w, 3);
  }
}

const line = (left: string, right: string): string => left.padEnd(COLUMNS - right.length) + right;
