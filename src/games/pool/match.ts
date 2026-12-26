import { keep, whenever } from '../../casa/keep';
import { sound } from '../sounds';
import { Company } from '../together/company';
import { downs, many, next } from './alone';
import { fresh, hit, read, replayed, stroke, written, type Frame, type Stroke } from './eight';
import { ball, step, STEP, type Ball } from './physics';

/** How long it takes to draw the cue all the way back, in seconds, and how long until it meets the ball again. */
const [DRAWS, MEETS] = [1.5, 0.07];
/** Whoever is not at the table sees for so long where the other one aims, and how hard they are going to play. */
const WATCHES = 1.2;

/** A game on the billiard table. Alone, all fifteen have to go in as few shots as possible. For two, the rules are in `eight.ts`. */
export class Match extends Company {
  /** `strokes` is every shot since the balls were put down, so that anybody can see how it was done. */
  private kept = keep('pool', { balls: [] as [id: number, x: number, y: number][], shots: 0, best: 0, over: false, strokes: [] as string[] }, 'games');
  balls: Ball[] = [];
  /** How many there have been, as far as anybody has seen them. */
  shots = 0;
  /** What happens on the table right now. */
  stage: 'aim' | 'draw' | 'watch' | 'meet' | 'roll' = 'aim';
  /** Where the cue points, in radians, and where its tip meets the ball: to the right, and up. */
  way = 0;
  side = 0;
  high = 0;
  /** What was chosen on the sheet, and how far the cue is drawn back right now. Both from 0 to 1. */
  power = 0.5;
  drawn = 0;
  /** What there is to say. */
  news = '';
  /** Who is on their way down, into which pocket, and for how long. */
  falls: { ball: Ball; pocket: number; for: number }[] = [];
  /** For two: how things were when everybody came to rest the last time. */
  frame: Frame | null = null;
  /** The shots on that table that can be seen on this one, or are about to be. */
  private seen: readonly string[] = [];
  private shot: Stroke | null = null;
  /** Seconds until something happens, or since then. */
  private wait = 0;
  private potted: number[] = [];
  /** Where everybody is going to be once they have come to rest. */
  private after: Ball[] = [];

  constructor() {
    super('pool');
    this.alone();
    // Somebody has gone on with it in another window, or on another device. Nobody takes the balls away while they roll.
    whenever('games:pool', () => {
      if (this.with || !['aim', 'draw'].includes(this.stage)) return;
      this.calm();
      this.news = '';
      this.alone();
      this.tell();
    });
  }

  /** The table the way somebody has left it who plays without anybody else. */
  private alone(): void {
    const { balls, shots } = this.kept;
    this.shots = shots;
    if (!balls.length) return this.rack();
    this.balls = Array.from({ length: 16 }, (_, id) => {
      const was = balls.find((b) => b[0] === id);
      return was ? ball(id, was[1], was[2]) : { ...ball(id, 0, 0), gone: true };
    });
  }

  get white(): Ball {
    return this.balls.find((b) => b.id === 0)!;
  }
  /** The fewest anybody needed on this computer, or 0. */
  get best(): number {
    return this.kept.best;
  }
  /** Whether that can be seen on the table. */
  get over(): boolean {
    return this.with ? !!this.frame?.winner || !!this.stopped : this.kept.over && this.stage === 'aim';
  }
  override get finished(): boolean {
    return this.over;
  }
  get many(): number {
    return many(this.balls);
  }
  /** Whether it is time to aim. */
  get free(): boolean {
    return this.stage === 'aim' && !this.over && (!this.with || (this.mine && this.seen.length === this.with.moves.length));
  }
  /** Whether somebody holds the cue. */
  get cue(): boolean {
    return this.stage === 'aim' ? this.free : this.stage !== 'roll';
  }

  /** How somebody has cleared the table, for the list of the best. Whoever has begun before there was one has not kept all of it. */
  get proof(): { value: number; proof: () => string[] } | null {
    const { over, shots, strokes } = this.kept;
    return over && strokes.length ? { value: shots, proof: () => [...strokes] } : null;
  }

  /* For two. */
  private get now(): Frame {
    return replayed(this.with!.moves);
  }
  get done(): boolean {
    return this.with ? !!this.now.winner || !!this.stopped : this.kept.over;
  }
  get mine(): boolean {
    return !this.done && (!this.with || (!!this.with.seat && this.now.turn === this.with.seat));
  }
  protected override change(): void {
    this.calm();
    this.frame = null;
    this.seen = [];
  }
  private calm(): void {
    this.stage = 'aim';
    this.falls = [];
    this.drawn = this.side = this.high = 0;
  }

  /**
   * Shows what has happened on the table for two. One shot more is played for everybody to see. Whoever has been away for
   * longer than that finds the balls where they are now.
   */
  protected look(): void {
    if (!this.with) {
      this.news = '';
      return this.alone();
    }
    const { moves } = this.with;
    const { seen } = this;
    const more = moves.length - seen.length;
    const same = !!this.frame && more >= 0 && seen.every((m, i) => m === moves[i]);
    if (same && !more) return;
    if (same && more === 1 && this.here && !document.hidden) {
      // The one before that is still going on.
      if (this.stage !== 'aim' && this.stage !== 'draw') return;
      return this.show(moves);
    }
    this.calm();
    this.seen = moves;
    this.lay(this.now);
  }
  private lay(frame: Frame): void {
    this.frame = frame;
    this.balls = frame.balls.map((b) => ({ ...b }));
  }
  private show(moves: readonly string[]): void {
    const last = moves.at(-1)!;
    this.lay(moves.length > 1 ? replayed(moves.slice(0, -1)) : fresh(last));
    this.seen = moves;
    this.shot = read(last)!;
    [this.way, this.side, this.high] = [this.shot.way / 1e5, this.shot.side / 100, this.shot.high / 100];
    // Whoever has just played it does not have to be shown how.
    const own = this.frame!.turn === this.with!.seat;
    this.stage = own ? 'meet' : 'watch';
    this.wait = own ? MEETS : WATCHES;
    this.drawn = own ? this.shot.power / 1000 : 0;
  }

  private rack(): void {
    this.balls = fresh().balls;
    this.way = 0;
  }
  fresh(): void {
    this.rack();
    Object.assign(this.kept, { shots: 0, over: false, balls: [], strokes: [] });
    this.shots = 0;
    this.calm();
    this.news = '';
    this.tell();
  }

  aim(way: number): void {
    if (!this.free && this.stage !== 'draw') return;
    this.way = way;
    this.tell();
  }
  /** Where the tip goes. Any further out, and it slips off. */
  spin(side: number, high: number): void {
    const far = Math.max(1, Math.hypot(side, high));
    [this.side, this.high] = [side / far, high / far];
    this.tell();
  }

  /** Somebody begins to draw the cue back. */
  draw(): void {
    if (!this.free) return;
    this.stage = 'draw';
    this.drawn = 0;
    this.tell();
  }
  /** They have changed their mind. */
  rest(): void {
    if (this.stage !== 'draw') return;
    this.stage = 'aim';
    this.drawn = 0;
    this.tell();
  }
  /** They let go of it. */
  shoot(power = this.drawn): void {
    if (this.stage !== 'draw' && !this.free) return;
    this.power = Math.min(1, Math.max(0.02, power));
    const shot = stroke(this.way, this.power, this.side, this.high);
    if (this.with) {
      this.stage = 'aim';
      this.drawn = 0;
      // From here on it is a shot like any other, and `look` shows it.
      return this.with.play(written(shot));
    }
    this.shot = shot;
    this.drawn = this.power;
    this.stage = 'meet';
    this.wait = MEETS;
    this.tell();
  }

  /** Lets time go by. True as long as something moves. */
  run(dt: number): boolean {
    let moves = false;
    if (this.stage === 'draw') {
      if (this.drawn < 1) {
        this.drawn = Math.min(1, this.drawn + dt / DRAWS);
        this.tell();
      }
      moves = true;
    } else if (this.stage === 'watch') {
      moves = true;
      this.wait -= dt;
      this.drawn = (this.shot!.power / 1000) * Math.min(1, 1.25 * (1 - this.wait / WATCHES));
      if (this.wait <= 0) {
        this.stage = 'meet';
        this.wait = MEETS;
      }
    } else if (this.stage === 'meet') {
      moves = true;
      if ((this.wait -= dt) <= 0) this.meet();
    } else if (this.stage === 'roll') {
      moves = true;
      this.wait += dt;
      let rolls = true;
      while (this.wait >= STEP && rolls) {
        this.wait -= STEP;
        rolls = step(this.balls, (e) => {
          if (e.sort === 'ball') {
            if (e.hard > 0.02) sound('ivory', Math.min(1, e.hard * 0.42));
          } else if (e.sort === 'cushion') sound('cushion', Math.min(1, e.hard * 0.22));
          else {
            sound('pocket', 0.45 + Math.min(0.5, e.hard * 0.15));
            this.falls.push({ ball: this.balls.find((b) => b.id === e.a)!, pocket: e.pocket, for: 0 });
            this.potted.push(e.a);
          }
        });
      }
      if (!rolls) this.still();
    }
    if (this.falls.length) {
      moves = true;
      for (const f of this.falls) f.for += dt;
      this.falls = this.falls.filter((f) => f.for < 0.3);
    }
    return moves;
  }

  /** The tip meets the white one. */
  private meet(): void {
    const { kept } = this;
    const shot = this.shot!;
    if (!this.with) {
      const text = written(shot);
      // It is the first shot that decides by how much the balls are off their places.
      if (!kept.shots && this.many === 15) this.balls = fresh(text).balls;
      // What comes of it is known already. Whoever goes away before everybody has come to rest finds it like that.
      const after = next({ balls: this.balls, shots: kept.shots }, shot);
      Object.assign(kept, { shots: after.shots, balls: after.balls.filter((b) => !b.gone).map((b) => [b.id, b.x, b.y]), strokes: kept.shots && !kept.strokes.length ? [] : [...kept.strokes, text], over: !many(after.balls) });
      this.shots++;
      this.after = after.balls;
    }
    hit(this.balls, shot);
    sound('cue', 0.3 + (shot.power / 1000) * 0.7);
    this.potted = [];
    this.news = '';
    this.wait = 0;
    this.stage = 'roll';
    this.tell();
  }

  /** Everybody has stopped. */
  private still(): void {
    this.stage = 'aim';
    this.drawn = 0;
    // The next shot begins in the middle again, or somebody forgets about it.
    this.side = this.high = 0;
    if (this.with) {
      this.lay(replayed(this.seen));
      // The other one may have played again meanwhile.
      this.look();
      return this.tell();
    }
    const { kept } = this;
    [this.balls, this.shots] = [this.after, kept.shots];
    const balls = this.potted.filter(Boolean);
    const said: string[] = [];
    if (balls.length) said.push(downs(balls));
    if (this.potted.includes(0)) said.push('The white one went down too. That costs you a shot.');
    if (!this.many) {
      const first = !kept.best || kept.shots < kept.best;
      said.push(`The table is empty after ${kept.shots} shots.${first && kept.best ? ` That is ${kept.best - kept.shots} fewer than ever before.` : ''}`);
      if (first) kept.best = kept.shots;
    } else if (!balls.length && !said.length) said.push('Nothing went in.');
    this.news = said.join(' ');
    this.tell();
  }
}

let one: Match | undefined;
export const match = (): Match => (one ??= new Match());
