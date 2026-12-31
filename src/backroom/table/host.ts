import { Heard } from '../../casa/heard';
import { tableIn, tagOf, type Evening } from './evening';
import type { Common, Why } from './wire';

/** What to say when there is no table. */
const SORRY: Record<Why | 'silent' | 'lost' | 'code', string> = {
  closed: 'Nobody can play in here at the moment.',
  full: 'There are no tables left for today. Tomorrow there will be.',
  gone: 'There is no such table. Is the code right? They get cleared away a day after the last card.',
  silent: 'Nobody answers. Are you online?',
  lost: 'Nobody answers at the moment. I keep trying.',
  code: 'A code has six letters and numbers, like k7m-p2x.',
};

/** Knows which table somebody is at. The table and the sheet next to it both listen to it. */
export abstract class Host<State extends Common, At extends Evening<State>> extends Heard {
  at: At | null = null;
  /** Somebody is standing in front of it. */
  here = false;
  /** Somebody is getting a new table. */
  opening = false;
  private wrong = '';
  private heard = false;

  /** A new table for somebody, one that exists already, and the one they were at last. */
  protected abstract start(name: string): Promise<At | Why>;
  protected abstract find(table: string): At;
  protected abstract last(): string;
  /** Somebody has come to another table, and does not have to be told how it has got there. */
  protected abstract settle(): void;
  /** Something has happened at this one. */
  protected abstract follow(): void;

  get state(): State | null {
    return this.at?.state ?? null;
  }
  get problem(): string {
    const { why = '', lost = false } = this.at ?? {};
    return this.wrong || (why && SORRY[why]) || (lost ? SORRY.lost : '');
  }
  /** A table to go back to. */
  get left(): string {
    return this.at?.state ? '' : this.last();
  }

  /** Somebody comes in. Whoever has come by a link goes to that table, and everybody else to where they sat before. */
  arrive(): void {
    if (!this.heard) addEventListener('hashchange', () => this.here && this.arrive());
    this.heard = this.here = true;
    const table = tableIn(location.hash);
    if (table && table !== this.at?.table) this.join(this.find(table));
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
  join(table: At | null): void {
    this.at?.come(false);
    this.at = table;
    this.wrong = '';
    this.settle();
    table?.hear(() => this.at === table && this.follow());
    this.address();
    if (this.here) table?.come(true);
    this.tell();
  }

  /** Opens a new table, with whoever wants it already sitting there. */
  async open(name: string): Promise<void> {
    if (this.opening) return;
    this.opening = true;
    this.wrong = '';
    this.tell();
    const it = await this.start(name).catch(() => 'silent' as const);
    this.opening = false;
    if (typeof it !== 'string') return this.join(it);
    this.wrong = SORRY[it];
    this.tell();
  }
  /** Goes to the table with that code, however it has been written down, or by its whole link. */
  enter(code: string): void {
    const table = tableIn(`#${code.slice(code.lastIndexOf('#') + 1).trim()}`);
    if (table) return this.join(this.find(table));
    this.wrong = SORRY.code;
    this.tell();
  }
}
