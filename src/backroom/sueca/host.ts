import type { Card } from '../../games/patience/rules';
import { Tricks } from '../table/tricks';
import { Evening, last } from './evening';
import { BEHIND, CARD, CARDS, DEAL, legal, SEATS, standing, TRICK, who, type Standing } from './round';
import type { State } from './wire';

/** Knows at which table somebody plays Sueca, and how much of it they have seen. */
export class Host extends Tricks<State, Evening, Standing> {
  protected readonly pace = { seats: SEATS, cards: SEATS * CARDS, card: CARD, trick: TRICK, sweep: 500, deal: DEAL, behind: BEHIND };
  protected start = Evening.open;
  protected find = (table: string): Evening => new Evening(table);
  protected last = last;

  get now(): Standing {
    return standing(this.table);
  }
  get hand(): readonly Card[] {
    const { state, shown, table } = this;
    if (!state) return [];
    // If they were too slow, the house has played one of them, and that takes a moment to get here.
    return [...state.hand, ...state.plays.filter((_, k) => k >= shown && who(state, k) === state.me)].filter((c) => !table.plays.includes(c));
  }
  protected able = (led: Card | undefined): readonly Card[] => legal(this.state!.hand, led);
}

let one: Host | undefined;
export const host = (): Host => (one ??= new Host());
