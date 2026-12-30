import { Heard } from '../../casa/heard';
import { Shared, tableIn, tagOf } from './shared';
import type { GameName, Seat, Why } from './wire';

/** What to say when there is no table. */
const SORRY: Record<Why | 'silent' | 'lost', string> = {
  closed: 'Nobody can play through a link at the moment.',
  full: 'There are no tables left for today. Tomorrow there will be.',
  gone: 'This table is not there any more. They get cleared away when nobody has touched them for a week.',
  silent: 'Nobody answers. Are you online?',
  lost: 'Nobody answers at the moment. I keep trying.',
};

/** A game that somebody can play alone, or with somebody who has a link. */
export abstract class Company extends Heard {
  /** Whoever sits on the other side, if there is somebody. Whatever was going on without them waits for as long as they play. */
  with: Shared | null = null;
  /** Something went wrong, and this is what to say about it. */
  protected wrong = '';
  /** Somebody is at the table. */
  protected here = false;
  /** Somebody is getting a table for two. */
  private laying = false;
  private heard = false;

  constructor(private readonly name: GameName) {
    super();
  }

  /** Whether it is the visitor's turn. */
  abstract get mine(): boolean;
  /** Whether nobody can do anything any more. */
  abstract get done(): boolean;
  /** The same, for whoever looks at the table. It may take a moment until they can see it. */
  get finished(): boolean {
    return this.done;
  }
  /** Works out how things are, because something has happened on the table. */
  protected abstract look(): void;
  /** Somebody is about to sit at another table, or alone. */
  protected change(): void {}

  /** Who has given up. */
  get stopped(): Seat | 0 {
    return this.with?.state?.stopped ?? 0;
  }
  get problem(): string {
    const { why = '', lost = false } = this.with ?? {};
    return this.wrong || (why && SORRY[why]) || (lost ? SORRY.lost : '');
  }

  /** Somebody comes to the table. Whoever has come by a link sits down at that one, and everybody else where they sat before. */
  arrive(): void {
    if (!this.heard) addEventListener('hashchange', () => this.here && this.arrive());
    this.heard = this.here = true;
    const table = tableIn(location.hash);
    if (table && table !== this.with?.table) this.join(Shared.at(this.name, table));
    this.address();
    this.with?.come(true);
  }
  depart(): void {
    this.here = false;
    this.with?.come(false);
  }
  /** The address says which table this is, so whoever loads the page again is still there. */
  private address(): void {
    const hash = this.with ? tagOf(this.with.table) : '';
    if (this.here && location.hash !== hash) history.replaceState(history.state, '', location.pathname + location.search + hash);
  }

  /** Has somebody else on the other side from now on, or nobody. */
  join(table: Shared | null): void {
    this.change();
    this.with?.come(false);
    this.with = table;
    this.wrong = '';
    table?.hear(() => this.with === table && this.follow());
    this.address();
    this.follow();
    if (this.here) table?.come(true);
  }
  /** Something has happened at the table for two. */
  protected follow(): void {
    this.look();
    if (this.with) {
      this.with.mine = this.mine;
      if (this.done) this.with.forget();
    }
    this.tell();
  }

  /** Lays a table for somebody else, with the visitor on this side of it. */
  async invite(seat: Seat): Promise<void> {
    if (this.laying) return;
    this.laying = true;
    this.wrong = '';
    this.tell();
    const it = await Shared.open(this.name, seat).catch(() => 'silent' as const);
    this.laying = false;
    if (typeof it !== 'string') return this.join(it);
    this.wrong = SORRY[it];
    this.tell();
  }
  /** Once more with the same person. */
  async again(): Promise<void> {
    const next = await this.with?.again();
    if (next) this.join(next);
  }
  /** Whether there is a table with somebody else to go back to. */
  get left(): boolean {
    return !this.with && !!Shared.last(this.name);
  }
  goOn(): void {
    if (this.left) this.join(Shared.at(this.name, Shared.last(this.name)));
  }
}
