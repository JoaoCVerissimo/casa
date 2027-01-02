import { Heard } from '../../casa/heard';
import { Crew } from '../../lib/crew';
import type { Hindsight, Moment } from './hindsight';
import { named, replayed } from './names';
import type { Game, Move } from './rules';
import type { ThinkJobs } from './think.worker';

/**
 * Somebody looks back at a game that is over. It has a copy of the moves and puts them on a board of its own, so nothing
 * in here can touch the game itself. Whoever wants to step through it can begin at once, and what the house thinks of it
 * comes along a little later.
 */
export class Lookback extends Heard {
  /** So many moves have been made on the board. */
  step: number;
  /** The moment whose better move is on the board, instead of the one that was played. */
  instead: Moment | null = null;
  /** What lies on the board, and how it got there. */
  game!: Game;
  last: Move | null = null;
  /** How far the house is, from 0 to 1, or null if it is not at it. */
  share: number | null = null;
  found: Hindsight | null = null;
  wrong = '';
  /** Nobody else waits for this one, so it can be sent home in the middle of it. */
  private crew = new Crew<ThinkJobs>(() => new Worker(new URL('./think.worker.ts', import.meta.url), { type: 'module' }));

  /** `turned` is for whoever draws the board. How far the house is does not matter to them. */
  constructor(readonly moves: readonly string[], private turned: () => void) {
    super();
    this.step = moves.length;
    this.lay();
  }

  private lay(): void {
    const { at, better } = this.instead ?? {};
    const game = replayed(this.moves.slice(0, at ?? Math.max(0, this.step - 1)));
    const text = better ?? this.moves[this.step - 1];
    this.last = text !== undefined ? named(game, text) : null;
    if (this.last !== null) game.play(this.last);
    this.game = game;
  }
  private show(): void {
    this.lay();
    this.tell();
    this.turned();
  }

  /** To how things were after so many moves. */
  go(step: number): void {
    const to = Math.min(this.moves.length, Math.max(0, step));
    if (to === this.step && !this.instead) return;
    this.step = to;
    this.instead = null;
    this.show();
  }
  /** What would have been better there, on the board. */
  better(moment: Moment): void {
    this.step = moment.at + 1;
    this.instead = moment;
    this.show();
  }

  /** The house goes through the whole game. */
  async think(): Promise<void> {
    if (this.found || this.share !== null) return;
    this.share = 0;
    this.wrong = '';
    this.tell();
    try {
      this.found = await this.crew.do('lookBack', [[...this.moves]], (share) => {
        this.share = share;
        this.tell();
      });
    } catch (e) {
      // Whoever has stopped it knows that already.
      if (this.share !== null) this.wrong = e instanceof Error ? e.message : String(e);
    }
    this.share = null;
    this.crew.stop();
    this.tell();
  }
  /** That is enough. */
  stop(): void {
    if (this.share === null) return;
    this.share = null;
    this.crew.stop();
  }
}
