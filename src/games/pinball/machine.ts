import { board, LANE, START } from './board.ts';
import { STEP, type Event } from './physics.ts';
import { fresh, hit, lost, Pendulum, start, tilted, type Score, type Turn } from './rules.ts';

/**
 * The machine itself, without anybody who looks at it or listens. What happens on it follows from nothing but what
 * somebody did, and in which step. So it writes that down, and whoever has the list can play the same game again.
 */

/** How fast the plunger can send off a ball, from a short pull to a long one, in ten-thousandths of a metre a second. No two springs are the same, so there is a little to either side. */
export const [SOFT, HARD] = [12_500, 24_000];
const [WEAKEST, STRONGEST] = [SOFT * 0.98, HARD * 1.02];
/** How hard somebody can push the machine to the side, in the same. */
export const PUSH = 2200;
/** How many steps go by until the next ball comes up. */
const COMES = 0.7 / STEP;
/** And how many until one that lies at the plunger does not bounce any more. */
const SETTLED = 0.4 / STEP;
/** Nobody keeps five balls on the board for half an hour. */
export const MOST = 1800 / STEP;

/** What somebody can do: raise and lower either flipper, pull the plunger, and push. The last two have a number that says how hard. */
const DEEDS = { A: [0, true], B: [0, false], C: [1, true], D: [1, false] } as const;

export class Machine {
  readonly board = board();
  score: Score = fresh();
  /** Everything somebody has done in this game: how many steps after the one before, what, and how hard. */
  log: string[] = [];
  private pendulum = new Pendulum();
  private steps = 0;
  /** The step of the last thing in the log. */
  private last = 0;
  /** For how many steps the ball has been lying at the plunger. */
  private quiet = 0;
  /** So many steps until the next ball comes up. */
  private wait = 0;
  private tell: (e: Event, turn: Turn | null) => void;

  constructor(tell: (e: Event, turn: Turn | null) => void = () => {}) {
    this.tell = tell;
  }

  get on(): boolean {
    return this.score.ball > 0 && !this.score.over;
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

  begin(): void {
    this.score = start();
    this.log = [];
    this.steps = this.last = this.quiet = 0;
    this.pendulum.calm();
    this.board.calm();
    this.serve();
  }
  private serve(): void {
    this.board.put(START[0], START[1] + 0.004);
    this.wait = 0;
  }
  private note(what: string): void {
    this.log.push((this.steps - this.last).toString(36) + what);
    this.last = this.steps;
  }

  /** One of the two flippers: 0 is the left one. */
  flip(side: 0 | 1, up: boolean): void {
    // There is no current any more after a tilt.
    const held = up && this.on && !this.score.tilt;
    const it = this.board.flippers[side]!;
    if (it.held === held) return;
    it.held = held;
    if (this.on) this.note('ABCD'[side * 2 + (held ? 0 : 1)]!);
  }
  /** Lets go of the plunger. Whether there was a ball. */
  plunge(speed: number): boolean {
    if (!this.waits || !(speed >= WEAKEST && speed <= STRONGEST)) return false;
    this.board.ball!.vy = speed / 1e4;
    this.note(`P${speed.toString(36)}`);
    return true;
  }
  /** Pushes the whole machine. What comes of it, if anything has. */
  push(way: number): Turn | null {
    if (!this.on || this.score.tilt || !(Math.abs(way) <= PUSH)) return null;
    this.board.push(way / 1e4, 0.2);
    this.note(`K${way.toString(36)}`);
    if (!this.pendulum.push(this.steps * STEP)) return null;
    const turn = tilted(this.score);
    this.score = turn.score;
    for (const f of this.board.flippers) f.held = false;
    return turn;
  }

  step(): void {
    // Whoever takes their time before they pull does not make the game any longer.
    this.quiet = this.waits ? this.quiet + 1 : 0;
    if (this.quiet > SETTLED && this.board.flippers.every((f) => f.angle === (f.held ? f.up : f.rest))) return;
    this.steps++;
    if (this.wait > 0 && --this.wait <= 0) this.serve();
    this.board.step(this.heard);
  }
  private heard = (e: Event): void => {
    const turn = e.sort === 'lost' ? lost(this.score) : e.sort === 'flip' || e.sort === 'knock' || e.sort === 'out' ? null : hit(this.score, e.id);
    if (turn) this.score = turn.score;
    if (e.sort === 'lost') {
      this.pendulum.calm();
      if (!this.score.over) this.wait = COMES;
    }
    this.tell(e, turn);
  };

  /** How many points somebody has made, if that is what these have done. Or null, because anybody can claim anything. */
  static replayed(log: readonly string[]): number | null {
    const it = new Machine();
    it.begin();
    for (const text of log) {
      const [, wait, what, much] = /^([0-9a-z]{1,6})([ABCDPK])(-?[0-9a-z]{1,5})?$/.exec(text) ?? [];
      if (!wait || !what) return null;
      const until = it.steps + parseInt(wait, 36);
      // Nobody plays for that long.
      if (until > MOST) return null;
      while (it.steps < until) {
        const before = it.steps;
        it.step();
        // It is over, or the ball lies still and time does not go on. In a real game nothing is written down after that.
        if (!it.on || it.steps === before) return null;
      }
      if (!it.on) return null;
      const hard = parseInt(much ?? '', 36);
      if (what === 'P') {
        if (!it.plunge(hard)) return null;
      } else if (what === 'K') {
        it.push(hard);
      } else {
        const [side, up] = DEEDS[what as keyof typeof DEEDS];
        it.flip(side, up);
      }
    }
    // The last ball rolls down by itself.
    while (it.on && it.steps < MOST && !it.waits) it.step();
    return it.score.over && it.log.join() === log.join() ? it.score.points : null;
  }
}
