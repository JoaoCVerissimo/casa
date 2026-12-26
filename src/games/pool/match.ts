import { keep } from '../../casa/keep';
import { sound } from '../sounds';
import { Heard } from '../table';
import { ball, rack, returned, step, STEP, strike, type Ball } from './physics';

/** How long it takes to draw the cue all the way back, in seconds, and how long until it meets the ball again. */
const [DRAWS, MEETS] = [1.5, 0.07];

/** A game on the billiard table: all fifteen have to go, in as few shots as possible. */
export class Match extends Heard {
  private kept = keep('pool', { balls: [] as [id: number, x: number, y: number][], shots: 0, best: 0, over: false }, 'games');
  balls: Ball[] = [];
  /** What happens on the table right now. */
  stage: 'aim' | 'draw' | 'meet' | 'roll' = 'aim';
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
  private left = 0;
  private potted: number[] = [];

  constructor(private random: () => number = Math.random) {
    super();
    const { balls, over } = this.kept;
    if (!balls.length || over) this.rack();
    else {
      this.balls = Array.from({ length: 16 }, (_, id) => {
        const was = balls.find((b) => b[0] === id);
        return was ? ball(id, was[1], was[2]) : { ...ball(id, 0, 0), gone: true };
      });
      if (this.white.gone) returned(this.balls);
    }
  }

  get white(): Ball {
    return this.balls.find((b) => b.id === 0)!;
  }
  get shots(): number {
    return this.kept.shots;
  }
  /** The fewest anybody needed on this computer, or 0. */
  get best(): number {
    return this.kept.best;
  }
  get over(): boolean {
    return this.kept.over;
  }
  get many(): number {
    return this.balls.filter((b) => b.id && !b.gone).length;
  }
  /** Whether it is time to aim. */
  get free(): boolean {
    return this.stage === 'aim' && !this.over;
  }

  private rack(): void {
    // `rack` puts them down in the order they lie in. Here everybody has a place of their own.
    this.balls = rack(this.random).sort((a, b) => a.id - b.id);
    this.way = 0;
  }
  fresh(): void {
    this.rack();
    Object.assign(this.kept, { shots: 0, over: false, balls: [] });
    this.stage = 'aim';
    this.falls = [];
    this.news = '';
    this.tell();
  }

  aim(way: number): void {
    if (this.stage !== 'aim' && this.stage !== 'draw') return;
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
    if (this.over || (this.stage !== 'draw' && this.stage !== 'aim')) return;
    this.drawn = this.power = Math.min(1, Math.max(0.02, power));
    this.stage = 'meet';
    this.left = MEETS;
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
    } else if (this.stage === 'meet') {
      moves = true;
      if ((this.left -= dt) <= 0) {
        strike(this.white, { way: this.way, power: this.drawn, side: this.side, high: this.high });
        sound('cue', 0.3 + this.drawn * 0.7);
        this.kept.shots++;
        this.potted = [];
        this.news = '';
        this.left = 0;
        this.stage = 'roll';
        this.tell();
      }
    } else if (this.stage === 'roll') {
      moves = true;
      this.left += dt;
      let rolls = true;
      while (this.left >= STEP && rolls) {
        this.left -= STEP;
        rolls = step(this.balls, (e) => {
          if (e.sort === 'ball') sound('ivory', Math.min(1, e.hard * 0.42));
          else if (e.sort === 'cushion') sound('cushion', Math.min(1, e.hard * 0.22));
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

  /** Everybody has stopped. */
  private still(): void {
    const { kept } = this;
    const balls = this.potted.filter(Boolean).sort((a, b) => a - b);
    const said: string[] = [];
    if (balls.length) said.push(`${balls.length > 1 ? `${balls.slice(0, -1).join(', ')} and ${balls.at(-1)} are` : `The ${balls[0]} is`} down.`);
    if (this.white.gone) {
      kept.shots++;
      returned(this.balls);
      said.push('The white one went down too. That costs you a shot.');
    }
    this.stage = 'aim';
    this.drawn = 0;
    // The next shot begins in the middle again, or somebody forgets about it.
    this.side = this.high = 0;
    kept.balls = this.balls.filter((b) => !b.gone).map((b) => [b.id, b.x, b.y]);
    if (!this.many) {
      kept.over = true;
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
