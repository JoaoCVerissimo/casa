import type { Card } from '../../games/patience/rules';
import type { Evening } from './evening';
import { Host } from './host';
import type { Common } from './wire';

/** How many sit at a table and how many cards there are, and how long it takes to look at them. All times are in milliseconds. */
export interface Pace {
  seats: number;
  cards: number;
  /** One card, how much longer everybody looks at a trick, and how much of that it needs to go to whoever has won it. */
  card: number;
  trick: number;
  sweep: number;
  deal: number;
  /** Whoever is that many cards behind has been away, and does not want to see all of them one by one. */
  behind: number;
}
/** What a game with tricks says about a round, whichever one it is. */
interface Dealt extends Common {
  phase: 'before' | 'play' | 'over';
  round: number;
  chairs: readonly ({ name: string; away: boolean } | null)[];
  dealer: number;
  trump: Card;
  plays: readonly Card[];
}
interface Plays<State extends Common> extends Evening<State> {
  /** The card that is on its way to the server. For whoever has played it, it is on the table already. */
  readonly sending: Card | null;
  play(card: Card): void;
}
interface Stands {
  tricks: readonly { cards: readonly Card[] }[];
  turn: number;
}

/**
 * Knows at which table somebody plays for tricks, and how much of it they have seen. The server is always ahead: it plays for
 * the house as soon as it can, and says so all at once. Here, one card comes after the other, as it would on a table.
 */
export abstract class Tricks<State extends Dealt, At extends Plays<State>, Now extends Stands> extends Host<State, At> {
  /** So many cards of this round are on the table, or have been there. */
  shown = 0;
  /** So many tricks have been taken away. */
  swept = 0;
  private round = -1;
  private timer = 0;
  /** When something has happened last, and how long everybody looks at that. */
  private since = 0;
  private long = 0;

  protected abstract readonly pace: Pace;
  /** How the round stands, as far as somebody has seen it. */
  abstract get now(): Now;
  /** One's own cards, as far as they are not on the table yet in front of whoever has them. */
  abstract get hand(): readonly Card[];
  /** What somebody could play if it was their turn, once that card was led. */
  protected abstract able(led: Card | undefined): readonly Card[];

  /** Every card that has been played, together with one's own that is still on its way. */
  private get plays(): readonly Card[] {
    const { state, at } = this;
    if (!state) return [];
    return at!.sending === null ? state.plays : [...state.plays, at!.sending];
  }
  /** The round, as far as somebody has seen it. */
  get table(): { dealer: number; trump: Card; plays: readonly Card[] } {
    const { dealer = -1, trump = -1 } = this.state ?? {};
    return { dealer, trump, plays: this.plays.slice(0, this.shown) };
  }
  /** All the cards of a trick are on the table, and nobody has taken them yet. */
  get full(): boolean {
    const { seats } = this.pace;
    return this.swept * seats < this.shown && this.shown % seats === 0;
  }
  /** There is nothing left to show. */
  get done(): boolean {
    return this.shown === this.plays.length && !this.full;
  }
  /** It is over, and everybody has seen how. */
  get over(): boolean {
    return this.state?.phase === 'over' && this.done && this.shown === this.pace.cards;
  }
  /** What somebody can play now. Nothing if it is not their turn. */
  get may(): readonly Card[] {
    const { state, at, shown } = this;
    if (!state || state.phase !== 'play' || state.me < 0 || at!.sending !== null || state.chairs[state.me]?.away || shown < state.plays.length) return [];
    const { turn, tricks } = this.now;
    return turn === state.me ? this.able(shown % this.pace.seats ? tricks.at(-1)!.cards[0] : undefined) : [];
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
    this.swept = Math.floor(this.shown / this.pace.seats);
  }
  private happens(long: number): void {
    this.since = performance.now();
    this.long = long;
  }

  protected follow(): void {
    const { state, plays, pace } = this;
    if (state && state.round !== this.round) {
      // Whoever has just come in sees how things are. Everybody else sees the cards being dealt.
      const come = this.round < 0;
      this.round = state.round;
      [this.shown, this.swept] = [0, 0];
      if (come) this.jump();
      else this.happens(pace.deal);
    }
    // The server may not have taken a card, because it was too late.
    this.shown = Math.min(this.shown, plays.length);
    this.swept = Math.min(this.swept, Math.floor(this.shown / pace.seats));
    // One's own card is there at once.
    if (this.at?.sending != null && this.shown === plays.length - 1) this.show();
    else if (plays.length - this.shown > pace.behind) this.jump();
    this.go();
    this.tell();
  }
  private show(): void {
    const { seats, card, trick, sweep } = this.pace;
    this.swept = Math.floor(this.shown / seats);
    this.shown++;
    this.happens(card + (this.full ? trick - sweep : 0));
  }
  /** Whatever comes next, when it is time for it. */
  private go(): void {
    clearTimeout(this.timer);
    if (this.done) return;
    this.timer = window.setTimeout(() => {
      if (this.full) {
        this.swept++;
        this.happens(this.pace.sweep);
      } else this.show();
      this.go();
      this.tell();
    }, Math.max(0, this.since + this.long - performance.now()));
  }
}
