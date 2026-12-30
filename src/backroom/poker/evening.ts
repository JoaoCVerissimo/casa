import { keep } from '../../casa/keep';
import { ask, Asker, doorOf, fresh } from '../../games/together/asker';
import type { Move } from './game';
import { CODE, coded, spelled, type Ask, type Chair, type Reply, type State, type Why } from './wire';

/** The browser's side of one table for poker: how things are there, and whatever somebody does. */

const DOOR = doorOf('poker');
/** What somebody wants to be called, the keys to the last few chairs they sat on, and the table they were at last. */
const kept = keep('poker', { name: '', keys: {} as Record<string, string>, table: '' }, 'backroom');
const MANY = 6;
/** The server waits a little longer than it says, and a little is enough for everybody not to ask in the same moment. In seconds. */
const [LATE, APART] = [2.6, 0.5];

/** What comes after the `#` in a link to a table. */
export const tagOf = (table: string): string => `#${spelled(table)}`;
/** The table such a link leads to. */
export const tableIn = (hash: string): string | null => {
  const table = coded(hash.slice(1));
  return CODE.test(table) ? table : null;
};
/** The name somebody had the last time. */
export const nameNow = (): string => kept.name;
/** The table somebody was at last, if it is worth going back to. */
export const last = (): string => kept.table;

const remember = (table: string, key: string, name: string) => {
  const { [table]: _, ...others } = kept.keys;
  kept.keys = Object.fromEntries([...Object.entries(others), [table, key]].slice(-MANY));
  kept.name = name;
};

export class Evening extends Asker<Ask, Reply> {
  /** How things are, as far as anybody here knows. */
  state: State | null = null;
  /** Why there is nothing at this table. */
  why: Why | '' = '';
  /** Somebody has decided something, and nobody has heard it yet. */
  private sent: Extract<Ask, { do: 'act' }> | null = null;
  /** When whatever is going on now ends, on the clock of this page. In milliseconds, or 0. */
  until = 0;
  /** Without a key somebody can still watch. They get one of their own once they sit down. */
  private key: string;

  constructor(readonly table: string, key?: string) {
    super(DOOR);
    this.key = key ?? kept.keys[table] ?? fresh();
  }

  /** A new table, with somebody at it. */
  static async open(name: string): Promise<Evening | Why> {
    const key = fresh();
    const it = await ask<Reply>(DOOR, { do: 'open', key, name } satisfies Ask);
    if ('why' in it) return it.why;
    remember(it.table, key, name);
    const evening = new Evening(it.table, key);
    evening.hold(it);
    return evening;
  }

  get link(): string {
    return `${location.origin}${location.pathname}${tagOf(this.table)}`;
  }
  /** The chair of whoever is looking, if they have one. */
  get chair(): Chair | null {
    return this.state?.chairs[this.state.me] ?? null;
  }
  /** What they can do, if it is their turn. Nothing any more once they have done it. */
  get may(): State['may'] {
    return this.sent ? null : (this.state?.may ?? null);
  }

  private ask(what: Exclude<Ask['do'], 'open' | 'sit' | 'act'>): Promise<void> {
    return this.say({ do: what, table: this.table, key: this.key });
  }
  look(): Promise<void> {
    return this.sent ? this.say(this.sent) : this.ask('look');
  }
  async sit(name: string): Promise<void> {
    // Even if the answer gets lost, the chair may be theirs. Then they need the key to it after loading the page again.
    remember(this.table, this.key, name);
    await this.say({ do: 'sit', table: this.table, key: this.key, name });
  }
  begin = (): Promise<void> => this.ask('begin');
  rest = (on: boolean): Promise<void> => this.ask(on ? 'rest' : 'back');
  buy = (): Promise<void> => this.ask('buy');
  async leave(): Promise<void> {
    await this.ask('leave');
    if (!this.chair) this.forget();
  }
  /** Tells everybody what somebody has decided. If that gets lost on the way, it goes out once more: the server knows what it was about, and only counts it once. */
  act(move: Move, to = 0): void {
    if (!this.may) return;
    this.sent = { do: 'act', table: this.table, key: this.key, step: this.state!.step, move, to };
    this.tell();
    void this.look();
  }

  /** Nobody has to come back to this one. */
  forget(): void {
    if (kept.table === this.table) kept.table = '';
  }

  private hold(it: State): void {
    this.state = it;
    this.until = it.left ? performance.now() + it.left : 0;
    if (this.chair && kept.table !== this.table) kept.table = this.table;
  }
  /** How many seconds are left. */
  get left(): number {
    return this.until ? Math.max(0, (this.until - performance.now()) / 1000) : 0;
  }

  protected get all(): unknown {
    return [this.state?.version, this.state?.me, this.sent, this.why];
  }
  protected take(got: Reply, to: Ask): void {
    // Whatever the server says now is how it is, and what somebody wanted is in there or came too late.
    if (to === this.sent) this.sent = null;
    if ('why' in got) this.why = got.why;
    else {
      this.why = '';
      this.hold(got);
    }
    if (this.why !== 'gone') return;
    // Nobody can get up from a table that has been cleared away.
    this.state = null;
    this.until = 0;
    this.forget();
  }
  protected get over(): boolean {
    return this.why === 'gone' || this.why === 'closed';
  }
  protected get waiting(): boolean {
    // Even while somebody thinks about what to do, the others may get up and leave.
    return true;
  }
  protected override get due(): number {
    const { state, left } = this;
    // Nothing goes on over there by itself. Somebody has to ask.
    return state && this.until ? left + (state.phase === 'play' ? LATE : 0) + Math.random() * APART : Infinity;
  }
}
