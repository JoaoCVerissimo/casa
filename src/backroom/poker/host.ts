import { calmly } from '../../casa/dom';
import { Heard } from '../../casa/heard';
import { Evening, last, tableIn, tagOf } from './evening';
import { TURN } from './game';
import type { State, Why } from './wire';

/** What to say when there is no table. */
const SORRY: Record<Why | 'silent' | 'lost' | 'code', string> = {
  closed: 'Nobody can play in here at the moment.',
  full: 'There are no tables left for today. Tomorrow there will be.',
  gone: 'There is no such table. Is the code right? They get cleared away a day after the last card.',
  silent: 'Nobody answers. Are you online?',
  lost: 'Nobody answers at the moment. I keep trying.',
  code: 'A code has six letters and numbers, like k7m-p2x.',
};

/** So many times cards were turned at once, because nobody had anything left to decide. */
export const turned = (before: number, now: number): number => [3, 4, 5].filter((n) => n > before && n <= now).length;

/** Knows which table somebody is at. The table and the sheet next to it both listen to it. */
export class Host extends Heard {
  at: Evening | null = null;
  /** Somebody is standing in front of it. */
  here = false;
  /** Somebody is getting a new table. */
  opening = false;
  private wrong = '';
  private heard = false;
  /** The hand they have seen last, and how many cards there were in the middle. */
  private hand = 0;
  private many = 0;
  private timer = 0;
  /** The last cards are being turned, one after the other. Until that is over, nobody says who has won. */
  turning = 0;

  get state(): State | null {
    return this.at?.state ?? null;
  }
  get problem(): string {
    const { why = '', lost = false } = this.at ?? {};
    return this.wrong || (why && SORRY[why]) || (lost ? SORRY.lost : '');
  }
  /** A table to go back to. */
  get left(): string {
    return this.at?.state ? '' : last();
  }

  /** Somebody comes in. Whoever has come by a link goes to that table, and everybody else to where they sat before. */
  arrive(): void {
    if (!this.heard) addEventListener('hashchange', () => this.here && this.arrive());
    this.heard = this.here = true;
    const table = tableIn(location.hash);
    if (table && table !== this.at?.table) this.join(new Evening(table));
    this.address();
    this.at?.come(true);
    this.tell();
  }
  depart(): void {
    this.here = false;
    this.at?.come(false);
  }
  /** The address says which table this is, so whoever loads the page again is still there. */
  private address(): void {
    const hash = this.at ? tagOf(this.at.table) : '';
    if (this.here && location.hash !== hash) history.replaceState(history.state, '', location.pathname + location.search + hash);
  }

  /** Goes to a table, or away from all of them. */
  join(table: Evening | null): void {
    this.at?.come(false);
    this.at = table;
    this.wrong = '';
    this.settle();
    table?.hear(() => this.at === table && this.follow());
    this.address();
    if (this.here) table?.come(true);
    this.tell();
  }
  private settle(): void {
    clearTimeout(this.timer);
    this.turning = 0;
    const { state } = this;
    this.hand = state?.hand ?? 0;
    this.many = state?.board.length ?? 0;
  }
  private follow(): void {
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

  /** Opens a new table, with whoever wants it already sitting there. */
  async open(name: string): Promise<void> {
    if (this.opening) return;
    this.opening = true;
    this.wrong = '';
    this.tell();
    const it = await Evening.open(name).catch(() => 'silent' as const);
    this.opening = false;
    if (typeof it !== 'string') return this.join(it);
    this.wrong = SORRY[it];
    this.tell();
  }
  /** Goes to the table with that code, however it has been written down, or by its whole link. */
  enter(code: string): void {
    const table = tableIn(`#${code.slice(code.lastIndexOf('#') + 1).trim()}`);
    if (table) return this.join(new Evening(table));
    this.wrong = SORRY.code;
    this.tell();
  }
}

let one: Host | undefined;
export const host = (): Host => (one ??= new Host());
