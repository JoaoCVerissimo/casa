import type { Card } from '../../games/patience/rules';
import { Tricks } from '../table/tricks';
import { Evening, last } from './evening';
import { BEHIND, CARD, CARDS, DEAL, DRAWS, HAND, SEATS, standing, TRICK, type Standing } from './round';
import type { State } from './wire';

/** Knows at which table somebody plays Bisca, and how much of it they have seen. */
export class Host extends Tricks<State, Evening, Standing> {
  /** After a trick, both of them draw. So it takes a little longer until the next card. */
  protected readonly pace = { seats: SEATS, cards: CARDS, card: CARD, trick: TRICK, sweep: 900, deal: DEAL, behind: BEHIND };
  protected start = Evening.open;
  protected find = (table: string): Evening => new Evening(table);
  protected last = last;

  get now(): Standing {
    return standing(this.table);
  }
  /** What somebody has got so far. They draw once the trick before that is gone, and the server has known for a while what it will be. */
  get got(): readonly Card[] {
    return this.state?.got.slice(0, HAND + Math.min(this.swept, DRAWS)) ?? [];
  }
  get hand(): readonly Card[] {
    const { plays } = this.table;
    return this.got.filter((c) => !plays.includes(c));
  }
  /** Nobody ever has to follow. But whoever has won a trick draws before they lead the next one. */
  protected able = (): readonly Card[] => (this.full ? [] : this.hand);
}

let one: Host | undefined;
export const host = (): Host => (one ??= new Host());
