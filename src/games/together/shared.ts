import { keep } from '../../casa/keep';
import { ask, Asker, doorOf, fresh } from './asker';
import { TABLE, type Ask, type GameName, type Reply, type Seat, type State, type Why } from './wire';

/**
 * The browser's side of a table for two. It knows what lies on the table, sends what somebody does there, and hears whether
 * the other one has done something. Which game that is does not matter here.
 */

const DOOR = doorOf('table');
/** The keys to the last few chairs somebody sat on, and the table they were at last, for each game. */
const kept = keep('together', { keys: {} as Record<string, string>, tables: {} as Partial<Record<GameName, string>> }, 'games');
const MANY = 20;

/** Without a key somebody can still watch. They get one of their own once they sit down. */
const keyOf = (table: string) => kept.keys[table] ?? fresh();
const remember = (game: GameName, table: string, key: string) => {
  const { [table]: _, ...others } = kept.keys;
  kept.keys = Object.fromEntries([...Object.entries(others), [table, key]].slice(-MANY));
  kept.tables = { ...kept.tables, [game]: table };
};

/** What comes after the `#` in a link to a table. */
export const tagOf = (table: string): string => `#with-${table}`;
/** The table such a link leads to. */
export const tableIn = (hash: string): string | null => {
  const [, table = ''] = /^#with-(.*)$/.exec(hash) ?? [];
  return TABLE.test(table) ? table : null;
};

export class Shared extends Asker<Ask, Reply> {
  /** How things are, as far as anybody here knows. */
  state: State | null = null;
  /** Why there is nothing at this table. */
  why: Why | '' = '';
  /** On its way to the table, and how many moves there were before. */
  private sent: { move: string; n: number } | null = null;
  private key: string;

  private constructor(readonly game: GameName, readonly table: string, key?: string) {
    super(DOOR);
    this.key = key ?? keyOf(table);
  }

  /** A new table, with somebody on one side of it. */
  static async open(game: GameName, seat: Seat): Promise<Shared | Why> {
    const key = fresh();
    const it = await ask<Reply>(DOOR, { do: 'open', game, seat, key } satisfies Ask);
    if ('why' in it) return it.why;
    remember(game, it.table, key);
    const shared = new Shared(game, it.table, key);
    shared.state = it;
    return shared;
  }
  /** One that is there already. */
  static at(game: GameName, table: string): Shared {
    return new Shared(game, table);
  }
  /** The one somebody was at last, if it is worth going back to. */
  static last(game: GameName): string {
    return kept.tables[game] ?? '';
  }

  get link(): string {
    return `${location.origin}${location.pathname}${tagOf(this.table)}`;
  }
  get seat(): Seat | 0 {
    return this.state?.seat ?? 0;
  }
  get moves(): readonly string[] {
    const { moves = [] } = this.state ?? {};
    return this.sent ? [...moves, this.sent.move] : moves;
  }

  look(): Promise<void> {
    return this.sent ? this.push() : this.say({ do: 'look', table: this.table, key: this.key });
  }
  async sit(): Promise<void> {
    await this.say({ do: 'sit', table: this.table, key: this.key });
    if (this.seat) remember(this.game, this.table, this.key);
  }
  stop = (): Promise<void> => this.say({ do: 'stop', table: this.table, key: this.key });
  /** The next table, for whoever wants to play once more. Somebody who sat at this one has a chair there already. */
  async again(): Promise<Shared | null> {
    if (!this.state?.next) await this.say({ do: 'again', table: this.table, key: this.key });
    const { next = '', seat = 0 } = this.state ?? {};
    if (!next) return null;
    if (seat) remember(this.game, next, this.key);
    return new Shared(this.game, next, this.key);
  }

  /** It lies on this side of the table right away, and on the other one as soon as it has arrived. */
  play(move: string): void {
    this.sent = { move, n: this.state!.moves.length };
    this.tell();
    void this.push();
  }
  private push(): Promise<void> {
    return this.say({ do: 'play', table: this.table, key: this.key, ...this.sent! });
  }

  /** Nobody has to come back to this one. */
  forget(): void {
    if (kept.tables[this.game] === this.table) kept.tables = { ...kept.tables, [this.game]: '' };
  }

  protected get all(): unknown {
    return [this.state, this.sent, this.why];
  }
  protected take(got: Reply, to: Ask): void {
    if ('why' in got) this.why = got.why;
    // Somebody has put together a link of their own, out of the address of one game and the table of another.
    else if (got.game !== this.game) this.why = 'gone';
    else {
      // That there are no more tables today is still true a moment later.
      if (this.why !== 'full' || to.do !== 'look') this.why = '';
      this.state = got;
      // Whether it counts or not: what lies on the table now is what counts.
      if (this.sent && (to.do === 'play' || got.moves.length > this.sent.n)) this.sent = null;
    }
    if (this.why === 'gone') this.forget();
  }
  /** Where there is no table or no server, nobody asks again by themselves. And everything has been said once somebody has gone on to the next table. */
  protected get over(): boolean {
    return this.why === 'gone' || this.why === 'closed' || !!this.state?.next;
  }
  /** Whether it is up to somebody on this side. The game knows, and says so. */
  mine = false;
  protected get waiting(): boolean {
    return !this.mine || !!this.state?.free;
  }
}
