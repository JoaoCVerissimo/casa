import { fading } from '../exact.ts';
import { WORD } from './board.ts';

/**
 * How the pinball machine counts. It is one of those from the fifties: five balls, bells instead of a screen, and a light
 * that says TILT to whoever pushes too hard.
 */

export const BALLS = 5;
/** What the bells can play: one for ten points, one for a hundred, one for a thousand, and the knock for a free ball. */
export type Bell = 'ten' | 'hundred' | 'thousand' | 'knock' | 'buzz';

export interface Score {
  points: number;
  /** The first ball is 1. Zero before anybody has played. */
  ball: number;
  /** Which letters of the word are lit. */
  letters: readonly boolean[];
  /** Which of the lanes at the top. */
  lanes: readonly boolean[];
  /** How often everything counts, up to five times. */
  times: number;
  /** The hills are lit, and count ten times as much. */
  lit: boolean;
  /** Whoever finishes the word plays the same ball again. */
  again: boolean;
  tilt: boolean;
  over: boolean;
}
export const fresh = (): Score => ({ points: 0, ball: 0, letters: [...WORD].map(() => false), lanes: [false, false, false], times: 1, lit: false, again: false, tilt: false, over: false });
export const start = (): Score => ({ ...fresh(), ball: 1 });

export interface Turn {
  score: Score;
  bells: Bell[];
  /** What to say about it, if there is something to say. */
  news?: string;
}

const add = (score: Score, points: number): Turn => {
  const all = points * score.times;
  const bell: Bell = points >= 1000 ? 'thousand' : points >= 100 ? 'hundred' : 'ten';
  // The bell rings once for each time it counts, as if a wheel had to turn that often.
  return { score: { ...score, points: score.points + all }, bells: Array.from({ length: Math.min(5, score.times) }, () => bell) };
};

/** The ball has touched something with that name. */
export function hit(score: Score, id: string): Turn {
  if (score.tilt || score.over || !score.ball) return { score, bells: [] };
  const [what, n] = id.split(' ');
  const i = Number(n);
  if (what === 'bumper') return add(score, score.lit ? 100 : 10);
  if (what === 'sling') return add(score, 10);
  if (what === 'spinner') return add(score, 100);
  if (what === 'star') {
    // It turns the light of the hills on and off.
    const turn = add(score, 100);
    return { ...turn, score: { ...turn.score, lit: !score.lit } };
  }
  if (what === 'view') {
    const turn = add(score, 1000);
    return { ...turn, news: 'The viewpoint. A thousand points.' };
  }
  if (what === 'lane') {
    if (score.lanes[i]) return add(score, 100);
    const lanes = score.lanes.map((on, j) => on || j === i);
    const turn = add(score, 500);
    if (!lanes.every(Boolean)) return { ...turn, score: { ...turn.score, lanes } };
    const times = Math.min(5, score.times + 1);
    return { score: { ...turn.score, lanes: [false, false, false], times }, bells: turn.bells, news: times > score.times ? `Everything counts ${times} times now.` : 'All three lanes.' };
  }
  if (what === 'letter') {
    if (score.letters[i]) return add(score, 100);
    const letters = score.letters.map((on, j) => on || j === i);
    const turn = add(score, 500);
    if (!letters.every(Boolean)) return { ...turn, score: { ...turn.score, letters } };
    const all = add(turn.score, 5000);
    return { score: { ...all.score, letters: letters.map(() => false), again: true }, bells: [...turn.bells, ...all.bells, 'knock'], news: 'LISBOA. You play this ball again.' };
  }
  return { score, bells: [] };
}

/** The ball is gone. */
export function lost(score: Score): Turn {
  if (score.over || !score.ball) return { score, bells: [] };
  const next = { ...score, tilt: false, lanes: [false, false, false], times: 1, lit: false };
  if (score.again && !score.tilt) return { score: { ...next, again: false }, bells: [], news: 'The same ball again.' };
  if (score.ball === BALLS) return { score: { ...next, again: false, over: true }, bells: ['buzz'], news: `That was the last ball. ${score.points.toLocaleString('en-GB')} points.` };
  return { score: { ...next, again: false, ball: score.ball + 1 }, bells: [], news: `Ball ${score.ball + 1} of ${BALLS}.` };
}

/** Somebody has pushed the machine too hard, or too often. The ball does not count any more, and neither do the flippers. */
export const tilted = (score: Score): Turn => (score.tilt || score.over || !score.ball ? { score, bells: [] } : { score: { ...score, tilt: true }, bells: ['buzz'], news: 'Tilt. This ball is over.' });

/** How far the pendulum inside swings: every push adds to it, and it calms down by itself. */
export class Pendulum {
  private swing = 0;
  private at = 0;
  /** `now` in seconds. True if that was too much. */
  push(now: number): boolean {
    this.swing = this.swing * fading((now - this.at) / 1.6) + 1;
    this.at = now;
    return this.swing > 2.35;
  }
  calm(): void {
    this.swing = this.at = 0;
  }
}
