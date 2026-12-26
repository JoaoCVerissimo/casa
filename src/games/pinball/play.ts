import { keep } from '../../casa/keep';
import { sound } from '../sounds';
import { Heard } from '../table';
import { board, LANE, START } from './board';
import { STEP, type Event } from './physics';
import { fresh, hit, lost, Pendulum, start, tilted, type Score, type Turn } from './rules';

/** How long it takes to pull the plunger all the way, in seconds, and how fast the ball leaves it, from a short pull to a long one. */
const [PULLS, SOFT, HARD] = [1.1, 1.25, 2.4];

/** A game on the pinball machine. The table, the sheet and the keyboard all look at this one. */
export class Play extends Heard {
  private kept = keep('pinball', { best: 0 }, 'games');
  readonly board = board();
  score: Score = fresh();
  news = '';
  /** How far the plunger is pulled, from 0 to 1, or -1 if nobody holds it. */
  pull = -1;
  /** Somebody holds it, or wants to. A ball that has just been served still bounces a little, and nobody should have to pull twice because of that. */
  private hand = false;
  /** Somebody has left in the middle of it. */
  paused = false;
  /** What has just been hit, and how long ago. Whoever draws it lets it light up for a moment. */
  readonly hits = new Map<string, number>();
  private pendulum = new Pendulum();
  private now = 0;
  private left = 0;
  /** Waits until the next ball comes up, in seconds. */
  private wait = 0;
  /** When the last game was over, in milliseconds. */
  private ended = -Infinity;

  get best(): number {
    return this.kept.best;
  }
  get on(): boolean {
    return this.score.ball > 0 && !this.score.over;
  }
  /** Whether a touch can begin a new one. Whoever has just lost the last ball is still pressing the flippers, and wants to see what they got. */
  get idle(): boolean {
    return !this.on && performance.now() - this.ended > 1500;
  }
  /** Whether the ball is down there, at the plunger. */
  get served(): boolean {
    const { ball } = this.board;
    return this.on && !!ball && ball.x > LANE && ball.y < START[1] + 0.012;
  }
  /** Whether it lies still as well, and waits for somebody to pull. */
  get waits(): boolean {
    return this.served && Math.abs(this.board.ball!.vy) < 0.05;
  }

  fresh(): void {
    this.score = start();
    this.news = 'Ball 1 of 5. Pull the plunger.';
    this.paused = this.hand = false;
    this.pull = -1;
    this.pendulum.calm();
    this.serve();
    sound('knock', 0.5);
    this.tell();
  }
  private serve(): void {
    this.board.put(START[0], START[1] + 0.004);
    this.wait = 0;
  }

  /** One of the two flippers: 0 is the left one. */
  flip(side: 0 | 1, up: boolean): void {
    if (up) this.wake();
    // There is no current any more after a tilt.
    this.board.flippers[side]!.held = up && this.on && !this.score.tilt;
  }
  /** Somebody pulls the plunger, or lets go of it. */
  plunge(on: boolean): void {
    this.hand = on;
    if (on) {
      this.wake();
      if (this.pull < 0 && this.waits) this.pull = 0;
    } else if (this.pull >= 0) {
      const { pull } = this;
      this.pull = -1;
      if (!this.waits) return;
      // No two springs are the same, not even the same one twice.
      this.board.ball!.vy = (SOFT + (HARD - SOFT) * pull) * (0.985 + Math.random() * 0.03);
      this.news = '';
      this.tell();
      sound('flip', 0.5 + pull * 0.5);
    }
  }
  /** Pushes the whole machine. */
  push(way: -1 | 0 | 1): void {
    if (!this.on || this.paused || this.score.tilt) return;
    this.board.push(way * 0.22 || (Math.random() - 0.5) * 0.16, 0.2);
    sound('knock', 0.35);
    if (!this.pendulum.push(this.now)) return;
    this.turn(tilted(this.score));
    for (const f of this.board.flippers) f.held = false;
  }

  /** Somebody goes away, or comes back. The ball stays where it is until they touch something. */
  rest(): void {
    this.hand = false;
    this.pull = -1;
    for (const f of this.board.flippers) f.held = false;
    if (!this.on || this.paused || this.waits) return;
    this.paused = true;
    this.news = 'The ball waits for you. Touch a flipper to go on.';
    this.tell();
  }
  private wake(): void {
    if (!this.paused) return;
    this.paused = false;
    this.news = '';
    this.tell();
  }

  /** Lets time go by. True as long as something moves. */
  run(dt: number): boolean {
    const swings = this.board.flippers.some((f) => f.angle !== (f.held ? f.up : f.rest));
    if (this.paused || !(this.on || swings || this.hits.size)) return false;
    this.now += dt;
    for (const [id, ago] of this.hits) if (ago > 0.4) this.hits.delete(id); else this.hits.set(id, ago + dt);
    if (this.pull >= 0) this.pull = Math.min(1, this.pull + dt / PULLS);
    else if (this.hand && this.waits) this.pull = 0;
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.serve();
    const rests = this.waits && this.pull < 0;
    this.left += dt;
    while (this.left >= STEP) {
      this.left -= STEP;
      this.board.step(this.heard);
    }
    return !rests || swings || this.hits.size > 0 || !this.waits;
  }

  private heard = (e: Event): void => {
    if (e.sort === 'flip') return sound('flip', 0.7);
    if (e.sort === 'knock') return sound('steel', Math.min(1, e.hard * 0.5));
    if (e.sort === 'lost') {
      const { over } = this.score;
      this.turn(lost(this.score));
      this.pendulum.calm();
      if (!this.score.over) this.wait = 0.7;
      else if (!over) this.ended = performance.now();
      if (this.score.over && !over && this.score.points > this.best) {
        if (this.best) this.news += ' That is more than ever before.';
        this.kept.best = this.score.points;
        this.tell();
      }
      return;
    }
    if (e.sort === 'out') return sound('flip', 0.8);
    this.hits.set(e.id, 0);
    if (e.sort === 'hit') sound(e.id.startsWith('bumper') ? 'knock' : 'steel', Math.min(1, 0.3 + e.hard * 0.3));
    this.turn(hit(this.score, e.id));
  };

  private turn({ score, bells, news }: Turn): void {
    if (score === this.score) return;
    this.score = score;
    bells.forEach((b, i) => sound(b, 0.8, i * 0.11));
    if (news) this.news = news;
    this.tell();
  }
}

let one: Play | undefined;
export const play = (): Play => (one ??= new Play());
