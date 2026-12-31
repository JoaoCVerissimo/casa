import { calmly } from '../../casa/dom';
import { Host as Any } from '../table/host';
import { Evening, last } from './evening';
import { TURN } from './game';
import type { State } from './wire';

/** So many times cards were turned at once, because nobody had anything left to decide. */
export const turned = (before: number, now: number): number => [3, 4, 5].filter((n) => n > before && n <= now).length;

/** Knows at which table somebody plays poker. */
export class Host extends Any<State, Evening> {
  /** The hand they have seen last, and how many cards there were in the middle. */
  private hand = 0;
  private many = 0;
  private timer = 0;
  /** The last cards are being turned, one after the other. Until that is over, nobody says who has won. */
  turning = 0;

  protected start = Evening.open;
  protected find = (table: string): Evening => new Evening(table);
  protected last = last;

  protected settle(): void {
    clearTimeout(this.timer);
    this.turning = 0;
    const { state } = this;
    this.hand = state?.hand ?? 0;
    this.many = state?.board.length ?? 0;
  }
  protected follow(): void {
    const { state } = this;
    const times = state?.phase === 'over' && state.hand === this.hand && !calmly() ? turned(this.many, state.board.length) : 0;
    this.many = state?.board.length ?? 0;
    this.hand = state?.hand ?? 0;
    if (state?.phase !== 'over') this.settle();
    else if (times) {
      this.turning = times;
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => {
        this.turning = 0;
        this.tell();
      }, times * TURN);
    }
    this.tell();
  }
}

let one: Host | undefined;
export const host = (): Host => (one ??= new Host());
