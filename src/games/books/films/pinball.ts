import { board } from '../../pinball/board';
import { STEP, type Event } from '../../pinball/physics';
import { hit, Pendulum, start, tilted, type Score } from '../../pinball/rules';
import { reads, type Scene } from '../film';

/** One ball in the book about pinball. */
export interface PinballScene extends Scene {
  /** Where the ball is, and how fast. Without one, there is only the board. */
  ball?: readonly [x: number, y: number, vx: number, vy: number];
  /** Which flipper goes up, when, and when it comes down again, in seconds. */
  flips?: readonly (readonly [side: 0 | 1, up: number, down: number])[];
  /** When somebody pushes the machine, and which way. */
  pushes?: readonly (readonly [at: number, x: number, y: number])[];
  /** How long to look at it, in seconds. */
  lasts?: number;
  /** What was lit before. */
  score?: Partial<Score>;
  /** Parts of the board to look at, by their names in `board.ts`. */
  marks?: string;
  /** What the ball has to hit, in this order. The tests hold the picture to it. */
  hits?: string;
  /** Whether it has to be lost in the end, or still be on the board. */
  ends?: 'lost' | 'there' | 'held';
}
export interface PinballFilm {
  /** Which part of the board is in the picture, from the lower left corner to the upper right one. */
  shows: readonly [x0: number, y0: number, x1: number, y1: number];
  scenes: readonly PinballScene[];
}

export const RATE = 120;
export interface PinballFrame {
  say: string;
  long: number;
  /** When the ball begins to move, and when nothing happens any more. */
  goes: number;
  still: number;
  /** x and y of the ball for every moment. */
  way: Float32Array;
  /** The angle of both flippers for every moment. */
  flippers: Float32Array;
  marks: readonly string[];
  /** The score from that moment on, and what has been hit. */
  scores: readonly { at: number; score: Score; id: string; more: number }[];
  events: readonly (Event & { at: number })[];
  lost: boolean;
}

/** `off` moves every ball by that much. Browsers do not all round the same way, and the tests make sure that this makes no difference to what a page says. */
export function played({ scenes }: PinballFilm, off = 0): PinballFrame[] {
  return scenes.map(({ say, ball, flips = [], pushes = [], lasts = 3, score: was, marks }): PinballFrame => {
    const goes = ball || flips.length ? reads(say) : 0;
    const it = board();
    // A film should end the same way every time, so nobody pushes the machine in here unless it says so.
    it.free = () => false;
    if (ball) {
      it.put(ball[0] + off, ball[1] + off);
      Object.assign(it.ball!, { vx: ball[2], vy: ball[3] });
    }
    const [way, angles]: [number[], number[]] = [[], []];
    const events: (Event & { at: number })[] = [];
    let score: Score = { ...start(), ...was };
    const scores: PinballFrame['scores'][number][] = [{ at: 0, score, id: '', more: 0 }];
    const every = Math.round(1 / STEP / RATE);
    const pendulum = new Pendulum();
    let lost = false;
    const note = () => {
      const [x, y] = it.ball ? [it.ball.x, it.ball.y] : [way.at(-2) ?? -1, way.at(-1) ?? -1];
      way.push(x, y);
      angles.push(...it.flippers.map((f) => f.angle));
    };
    note();
    const steps = ball || flips.length ? Math.round(lasts / STEP) : 0;
    for (let n = 1; n <= steps && !lost; n++) {
      const at = n * STEP;
      for (const side of [0, 1] as const) it.flippers[side]!.held = !score.tilt && flips.some(([s, up, down]) => s === side && n >= Math.round(up / STEP) && n < Math.round(down / STEP));
      for (const [t, x, y] of pushes) {
        if (Math.round(t / STEP) !== n) continue;
        it.push(x, y);
        if (!pendulum.push(at)) continue;
        ({ score } = tilted(score));
        scores.push({ at, score, id: 'tilt', more: 0 });
      }
      it.step((e) => {
        events.push({ ...e, at });
        if (e.sort === 'lost') lost = true;
        if (!('id' in e) || e.sort === 'out') return;
        const { points } = score;
        ({ score } = hit(score, e.id));
        scores.push({ at, score, id: e.id, more: score.points - points });
      });
      if (n % every === 0) note();
    }
    const still = goes + (way.length / 2 - 1) / RATE;
    return { say, goes, still, long: ball || flips.length ? still + 0.9 : reads(say) + 0.4, way: Float32Array.from(way), flippers: Float32Array.from(angles), marks: (marks ?? '').split(',').map((m) => m.trim()).filter(Boolean), scores, events, lost };
  });
}
