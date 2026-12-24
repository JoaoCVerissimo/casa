import type * as THREE from 'three';
import { Flaps } from '../../casa/flaps';
import type { Stage } from '../../casa/stage';
import { BOARD, FACE, GLIMPSES, X } from '../plan';
import { made } from '../stuff';

/** What is on the drums for words, and on the ones for the countdown. Those go backwards, so that a second is only one flap. */
export const WORDS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.&/-';
export const TIMES = ' 9876543210:DT+−-';
export const GLYPHS = [...new Set(WORDS + TIMES)].join('');
const { rows, across, step, pitch } = BOARD;

/** How long until it flies, or since when it has been flying. Always as long as there is room for. */
export function countdown(seconds: number): string {
  const s = Math.floor(Math.abs(seconds));
  const two = (v: number) => String(v).padStart(2, '0');
  const days = Math.floor(s / 86400);
  const clock = `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
  const text = `T${seconds > 0 ? '−' : '+'}${days ? `${String(days).padStart(2, ' ')}D` : '   '} ${clock}`;
  return text.length > across ? `T${seconds > 0 ? '−' : '+'}${days}D`.padEnd(across) : text.padEnd(across);
}

/** A name in capital letters, as much of it as there is room for. */
export function short(name: string): string {
  const bare = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\(.*?\)/g, '').replace(/[^A-Z0-9.&/ -]/g, ' ').replace(/\s+/g, ' ').trim();
  if (bare.length <= across) return bare;
  const words = bare.split(' ');
  while (words.length > 1 && words.join(' ').length > across) words.pop();
  return words.join(' ').slice(0, across);
}
/** In the middle of the line. */
const centred = (text: string): string => text.padStart(Math.floor((across + text.length) / 2)).padEnd(across);

/** The board above the rockets: who flies next, with what, and in how long. */
export class Countdown {
  private flaps: Flaps;

  constructor(stage: Stage) {
    const cells = Array.from({ length: rows * across }, (_, cell) => {
      const [row, col] = [Math.floor(cell / across), cell % across];
      const x = X + (col - (across - 1) / 2) * step;
      const lights = GLIMPSES[row]!;
      const k = Math.floor(((x - X) / (FACE.half * 2) + 0.5) * lights.length);
      return { at: [x, BOARD.top - (row + 0.5) * pitch, BOARD.z] as [number, number, number], spot: lights[k]!, drum: row < 2 ? WORDS : TIMES };
    });
    this.flaps = new Flaps(stage.scene, made, cells, across, BOARD.wide, BOARD.high, GLYPHS);
  }

  show(who: string, what: string): void {
    this.flaps.drums.write(0, centred(short(who)));
    this.flaps.drums.write(1, centred(short(what)), 0.12);
  }
  count(seconds: number | null): void {
    this.flaps.drums.write(2, seconds === null ? ' '.repeat(across) : countdown(seconds), 0);
  }

  update(dt: number, still: boolean): THREE.Box3 | false {
    return this.flaps.update(dt, still);
  }
}
