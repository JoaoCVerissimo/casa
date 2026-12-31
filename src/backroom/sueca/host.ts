import type { Card } from '../../games/patience/rules';
import { Host as Any } from '../table/host';
import { Evening, last } from './evening';
import { BEHIND, CARD, CARDS, DEAL, legal, SEATS, standing, TRICK, who, type Round, type Standing } from './round';
import type { State } from './wire';

/** How long a trick needs to go to whoever has won it, in milliseconds. That is part of the time everybody looks at it. */
const SWEEP = 500;

/**
 * Knows at which table somebody plays Sueca, and how much of it they have seen. The server is always ahead: it plays for the
 * house as soon as it can, and says so all at once. Here, one card comes after the other, as it would on a table.
 */
export class Host extends Any<State, Evening> {
  /** So many cards of this round are on the table, or have been there. */
  shown = 0;
  /** So many tricks have been taken away. */
  swept = 0;
  private round = -1;
  private timer = 0;
  /** When something has happened last, and how long everybody looks at that. */
  private since = 0;
  private long = 0;

  protected start = Evening.open;
  protected find = (table: string): Evening => new Evening(table);
  protected last = last;

  /** Every card that has been played, together with one's own that is still on its way. */
  private get plays(): readonly Card[] {
    const { state, at } = this;
    if (!state) return [];
    return at!.sending === null ? state.plays : [...state.plays, at!.sending];
  }
  /** The round, as far as somebody has seen it. */
  get table(): Round {
    const { dealer = -1, trump = -1 } = this.state ?? {};
    return { dealer, trump, plays: this.plays.slice(0, this.shown) };
  }
  get now(): Standing {
    return standing(this.table);
  }
  /** One's own cards, as far as they are not on the table yet in front of whoever has them. */
  get hand(): readonly Card[] {
    const { state, shown, table } = this;
    if (!state) return [];
    // If they were too slow, the house has played one of them, and that takes a moment to get here.
    return [...state.hand, ...state.plays.filter((_, k) => k >= shown && who(state, k) === state.me)].filter((c) => !table.plays.includes(c));
  }
  /** Four cards are on the table, and nobody has taken them yet. */
  get full(): boolean {
    return this.swept * SEATS < this.shown && this.shown % SEATS === 0;
  }
  /** There is nothing left to show. */
  get done(): boolean {
    return this.shown === this.plays.length && !this.full;
  }
  /** It is over, and everybody has seen how. */
  get over(): boolean {
    return this.state?.phase === 'over' && this.done && this.shown === SEATS * CARDS;
  }
  /** What somebody can play now. Nothing if it is not their turn. */
  get may(): readonly Card[] {
    const { state, at, shown } = this;
    if (!state || state.phase !== 'play' || state.me < 0 || at!.sending !== null || state.chairs[state.me]?.away || shown < state.plays.length) return [];
    const { turn, tricks } = this.now;
    return turn === state.me ? legal(state.hand, shown % SEATS ? tricks.at(-1)!.cards[0] : undefined) : [];
  }

  play(card: Card): void {
    if (this.may.includes(card)) this.at!.play(card);
  }

  protected settle(): void {
    clearTimeout(this.timer);
    this.round = this.state?.round ?? -1;
    this.jump();
  }
  private jump(): void {
    this.shown = this.plays.length;
    this.swept = Math.floor(this.shown / SEATS);
  }
  private happens(long: number): void {
    this.since = performance.now();
    this.long = long;
  }

  protected follow(): void {
    const { state, plays } = this;
    if (state && state.round !== this.round) {
      // Whoever has just come in sees how things are. Everybody else sees the cards being dealt.
      const come = this.round < 0;
      this.round = state.round;
      [this.shown, this.swept] = [0, 0];
      if (come) this.jump();
      else this.happens(DEAL);
    }
    // The server may not have taken a card, because it was too late.
    this.shown = Math.min(this.shown, plays.length);
    this.swept = Math.min(this.swept, Math.floor(this.shown / SEATS));
    // One's own card is there at once.
    if (this.at?.sending != null && this.shown === plays.length - 1) this.show();
    else if (plays.length - this.shown > BEHIND) this.jump();
    this.go();
    this.tell();
  }
  private show(): void {
    this.swept = Math.floor(this.shown / SEATS);
    this.shown++;
    this.happens(CARD + (this.full ? TRICK - SWEEP : 0));
  }
  /** Whatever comes next, when it is time for it. */
  private go(): void {
    clearTimeout(this.timer);
    if (this.done) return;
    this.timer = window.setTimeout(() => {
      if (this.full) {
        this.swept++;
        this.happens(SWEEP);
      } else this.show();
      this.go();
      this.tell();
    }, Math.max(0, this.since + this.long - performance.now()));
  }
}

let one: Host | undefined;
export const host = (): Host => (one ??= new Host());
