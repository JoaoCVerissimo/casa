import { keep } from '../../casa/keep';
import { Heard } from '../table';
import { later, pace } from './pace';
import { TABLE, type Ask, type GameName, type Reply, type Seat, type State, type Why } from './wire';

/**
 * The browser's side of a table for two. It knows what lies on the table, sends what somebody does there, and asks now and
 * then whether the other one has done something. Which game that is does not matter here.
 */

const DOOR = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}api/table/`;
/** The keys to the last few chairs somebody sat on, and the table they were at last, for each game. */
const kept = keep('together', { keys: {} as Record<string, string>, tables: {} as Partial<Record<GameName, string>> }, 'games');
const MANY = 20;
/** By these, somebody shows that they are still there. */
const STIRS = ['pointermove', 'pointerdown', 'keydown'] as const;

const fresh = () => [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('');
/** Without a key somebody can still watch. They get one of their own once they sit down. */
const keyOf = (table: string) => kept.keys[table] ?? fresh();
const remember = (game: GameName, table: string, key: string) => {
  const { [table]: _, ...others } = kept.keys;
  kept.keys = Object.fromEntries([...Object.entries(others), [table, key]].slice(-MANY));
  kept.tables = { ...kept.tables, [game]: table };
};

async function ask(it: Ask): Promise<Reply> {
  const answer = await fetch(DOOR, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(it), signal: AbortSignal.timeout(12_000) });
  if (!answer.ok) throw new Error(`The table answers ${answer.status}.`);
  return (await answer.json()) as Reply;
}

/** What comes after the `#` in a link to a table. */
export const tagOf = (table: string): string => `#with-${table}`;
/** The table such a link leads to. */
export const tableIn = (hash: string): string | null => {
  const [, table = ''] = /^#with-(.*)$/.exec(hash) ?? [];
  return TABLE.test(table) ? table : null;
};

export class Shared extends Heard {
  /** How things are, as far as anybody here knows. */
  state: State | null = null;
  /** Why there is nothing at this table. */
  why: Why | '' = '';
  /** Nobody has answered for a while. */
  lost = false;
  /** On its way to the table, and how many moves there were before. */
  private sent: { move: string; n: number } | null = null;
  private key: string;
  private here = false;
  private timer = 0;
  private tries = 0;
  /** Nobody has done anything for so long that it is not worth asking any more. */
  private asleep = false;
  /** When something has happened last, on the board or in front of it. */
  private since = performance.now();
  /** Questions that are not the latest one any more get no say. */
  private turn = 0;

  private constructor(readonly game: GameName, readonly table: string, key?: string) {
    super();
    this.key = key ?? keyOf(table);
  }

  /** A new table, with somebody on one side of it. */
  static async open(game: GameName, seat: Seat): Promise<Shared | Why> {
    const key = fresh();
    const it = await ask({ do: 'open', game, seat, key });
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
  /** Somebody comes to the table, or leaves it. Nobody asks for anybody who is not there. */
  come(on: boolean): void {
    if (on === this.here) return;
    this.here = on;
    if (on) {
      document.addEventListener('visibilitychange', this.back);
      for (const kind of STIRS) addEventListener(kind, this.stir, { passive: true });
      this.since = performance.now();
      void this.look();
    } else {
      document.removeEventListener('visibilitychange', this.back);
      for (const kind of STIRS) removeEventListener(kind, this.stir);
      clearTimeout(this.timer);
    }
  }
  private back = (): void => {
    if (document.hidden) return;
    this.since = performance.now();
    void this.look();
  };

  /** Somebody moves who has not done so for hours. */
  private stir = (): void => {
    if (this.asleep) this.back();
  };

  look = (): Promise<void> => (!this.sent ? this.say({ do: 'look', table: this.table, key: this.key }) : this.push());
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

  private async say(it: Ask): Promise<void> {
    const turn = ++this.turn;
    clearTimeout(this.timer);
    this.asleep = false;
    const all = () => JSON.stringify([this.state, this.sent, this.why, this.lost]);
    const before = all();
    let got: Reply | null = null;
    try {
      got = await ask(it);
    } catch {
      // Once can happen to anybody.
    }
    if (turn !== this.turn) return;
    this.tries = got ? 0 : this.tries + 1;
    this.lost = this.tries > 1;
    if (got && 'why' in got) this.why = got.why;
    // Somebody has put together a link of their own, out of the address of one game and the table of another.
    else if (got && got.game !== this.game) this.why = 'gone';
    else if (got) {
      // That there are no more tables today is still true a moment later.
      if (this.why !== 'full' || it.do !== 'look') this.why = '';
      this.state = got;
      // Whether it counts or not: what lies on the table now is what counts.
      if (this.sent && (it.do === 'play' || got.moves.length > this.sent.n)) this.sent = null;
    }
    if (this.why === 'gone') this.forget();
    if (all() !== before) {
      this.since = performance.now();
      this.tell();
    }
    // Where there is no table or no server, nobody asks again by themselves.
    if (this.why !== 'gone' && this.why !== 'closed') this.wait();
  }

  /** Until it is time to ask again. */
  private wait(): void {
    // Everything has been said once somebody has gone on to the next table.
    if (!this.here || this.state?.next) return;
    const waiting = !this.mine || !!this.state?.free;
    const wait = this.tries ? later(this.tries) : pace((performance.now() - this.since) / 1000, { waiting, hidden: document.hidden });
    clearTimeout(this.timer);
    if (wait === null) this.asleep = true;
    else this.timer = window.setTimeout(this.look, wait * 1000);
  }
  /** Whether it is up to somebody on this side. The game knows, and says so. */
  mine = false;
}
