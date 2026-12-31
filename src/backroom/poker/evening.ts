import { keep } from '../../casa/keep';
import { Evening as Any } from '../table/evening';
import type { Why } from '../table/wire';
import { LATE, type Move } from './game';
import type { State } from './wire';

/** The browser's side of one table for poker: how things are there, and whatever somebody does. */

/** What somebody wants to be called, the keys to the last few chairs they sat on, and the table they were at last. */
const kept = keep('poker', { name: '', keys: {} as Record<string, string>, table: '' }, 'backroom');
/** The name somebody had the last time. */
export const nameNow = (): string => kept.name;
/** The table somebody was at last, if it is worth going back to. */
export const last = (): string => kept.table;

export class Evening extends Any<State> {
  constructor(table: string, key?: string) {
    super('poker', kept, table, key);
  }
  static open = (name: string): Promise<Evening | Why> => Any.start<State, Evening>('poker', kept, name, (table, key) => new Evening(table, key));

  /** What they can do, if it is their turn. Nothing any more once they have done it. */
  get may(): State['may'] {
    return this.sent ? null : (this.state?.may ?? null);
  }
  buy = (): Promise<void> => this.ask('buy');
  act(move: Move, to = 0): void {
    if (this.may) this.decide('act', { step: this.state!.step, move, to });
  }
  /** Whoever thinks gets a little longer than it says. */
  protected get late(): number {
    return this.state?.phase === 'play' ? LATE / 1000 + 0.1 : 0;
  }
}
