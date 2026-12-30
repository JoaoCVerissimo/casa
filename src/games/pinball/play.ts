import { keep, whenever } from '../../casa/keep';
import { sound } from '../sounds';
import { Heard } from '../../casa/heard';
import { HARD, Machine, PUSH, SOFT } from './machine';
import { STEP, type Event } from './physics';
import type { Score, Turn } from './rules';

/** How long it takes to pull the plunger all the way, in seconds. */
const PULLS = 1.1;

/** A game on the pinball machine, for somebody who looks at it and listens. The table, the sheet and the keyboard all look at this one. */
export class Play extends Heard {
  private kept = keep('pinball', { best: 0 }, 'games');
  private machine = new Machine((e, turn) => this.heard(e, turn));
  readonly board = this.machine.board;
  news = '';
  /** How far the plunger is pulled, from 0 to 1, or -1 if nobody holds it. */
  pull = -1;
  /** Somebody holds it, or wants to. A ball that has just been served still bounces a little, and nobody should have to pull twice because of that. */
  private hand = false;
  /** Somebody has left in the middle of it. */
  paused = false;
  /** What has just been hit, and how long ago. Whoever draws it lets it light up for a moment. */
  readonly hits = new Map<string, number>();
  private left = 0;
  /** When the last game was over, in milliseconds. */
  private ended = -Infinity;

  constructor() {
    super();
    whenever('games:pinball', () => this.tell());
  }

  get score(): Score {
    return this.machine.score;
  }
  /** Everything that has been done in this game, for whoever wants to play it again. */
  get log(): readonly string[] {
    return this.machine.log;
  }
  get best(): number {
    return this.kept.best;
  }
  get on(): boolean {
    return this.machine.on;
  }
  /** Whether a touch can begin a new one. Whoever has just lost the last ball is still pressing the flippers, and wants to see what they got. */
  get idle(): boolean {
    return !this.on && performance.now() - this.ended > 1500;
  }
  get served(): boolean {
    return this.machine.served;
  }
  get waits(): boolean {
    return this.machine.waits;
  }

  fresh(): void {
    this.machine.begin();
    this.news = 'Ball 1 of 5. Pull the plunger.';
    this.paused = this.hand = false;
    this.pull = -1;
    this.left = 0;
    sound('knock', 0.5);
    this.tell();
  }

  /** One of the two flippers: 0 is the left one. */
  flip(side: 0 | 1, up: boolean): void {
    if (up) this.wake();
    this.machine.flip(side, up);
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
      // No two springs are the same, not even the same one twice.
      if (!this.machine.plunge(Math.round((SOFT + (HARD - SOFT) * pull) * (0.985 + Math.random() * 0.03)))) return;
      this.news = '';
      this.tell();
      sound('flip', 0.5 + pull * 0.5);
    }
  }
  /** Pushes the whole machine. */
  push(way: -1 | 0 | 1): void {
    if (!this.on || this.paused || this.score.tilt) return;
    const turn = this.machine.push(way * PUSH || Math.round((Math.random() - 0.5) * 1600));
    sound('knock', 0.35);
    if (turn) this.turn(turn);
  }

  /** Somebody goes away, or comes back. The ball stays where it is until they touch something. */
  rest(): void {
    this.hand = false;
    this.pull = -1;
    for (const side of [0, 1] as const) this.machine.flip(side, false);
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
    for (const [id, ago] of this.hits) if (ago > 0.4) this.hits.delete(id); else this.hits.set(id, ago + dt);
    if (this.pull >= 0) this.pull = Math.min(1, this.pull + dt / PULLS);
    else if (this.hand && this.waits) this.pull = 0;
    const rests = this.waits && this.pull < 0;
    this.left += dt;
    while (this.left >= STEP) {
      this.left -= STEP;
      this.machine.step();
    }
    return !rests || swings || this.hits.size > 0 || !this.waits;
  }

  private heard(e: Event, turn: Turn | null): void {
    if (e.sort === 'flip') return sound('flip', 0.7);
    if (e.sort === 'knock') return sound('steel', Math.min(1, e.hard * 0.5));
    if (e.sort === 'out') return sound('flip', 0.8);
    if (e.sort !== 'lost') {
      this.hits.set(e.id, 0);
      if (e.sort === 'hit') sound(e.id.startsWith('bumper') ? 'knock' : 'steel', Math.min(1, 0.3 + e.hard * 0.3));
    }
    this.turn(turn!);
    // There is a sound or some news only if something has come of it.
    if (e.sort !== 'lost' || !this.score.over || !turn!.bells.length) return;
    this.ended = performance.now();
    if (this.score.points > this.best) {
      if (this.best) this.news += ' That is more than ever before.';
      this.kept.best = this.score.points;
      this.tell();
    }
  }

  private turn({ bells, news }: Turn): void {
    if (!bells.length && !news) return;
    bells.forEach((b, i) => sound(b, 0.8, i * 0.11));
    if (news) this.news = news;
    this.tell();
  }
}

let one: Play | undefined;
export const play = (): Play => (one ??= new Play());
