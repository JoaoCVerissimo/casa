import { keep } from '../../casa/keep';
import type { Card } from '../../games/patience/rules';
import { Evening as Any } from '../table/evening';
import type { Why } from '../table/wire';
import { LATE } from './game';
import type { State } from './wire';

/** The browser's side of one table for Sueca: how things are there, and whatever somebody does. */

/** What somebody wants to be called, the keys to the last few chairs they sat on, and the table they were at last. */
const kept = keep('sueca', { name: '', keys: {} as Record<string, string>, table: '' }, 'backroom');
/** The name somebody had the last time. */
export const nameNow = (): string => kept.name;
/** The table somebody was at last, if it is worth going back to. */
export const last = (): string => kept.table;

export class Evening extends Any<State> {
  constructor(table: string, key?: string) {
    super('sueca', kept, table, key);
  }
  static open = (name: string): Promise<Evening | Why> => Any.start<State, Evening>('sueca', kept, name, (table, key) => new Evening(table, key));

  /** The card that is on its way to the server. For whoever has played it, it is on the table already. */
  get sending(): Card | null {
    return (this.sent as { card: Card } | null)?.card ?? null;
  }
  play(card: Card): void {
    const { round, plays } = this.state!;
    if (!this.sent) this.decide('play', { round, step: plays.length, card });
  }
  /** Whoever thinks gets a little longer than it says. */
  protected get late(): number {
    return this.state?.phase === 'play' ? LATE / 1000 + 0.1 : 0;
  }
}
