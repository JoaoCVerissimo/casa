import { ask, Asker, doorOf, fresh } from '../../games/together/asker';
import { CODE, coded, spelled, type Common, type Why } from './wire';

/** The browser's side of one table in the back room: how things are there, and whatever somebody does. */

/** What this browser remembers: what somebody wants to be called, the keys to the last few chairs they sat on, and the table they were at last. */
export interface Kept {
  name: string;
  keys: Record<string, string>;
  table: string;
}
const MANY = 6;
/** Everybody asks at a slightly different moment, in seconds. */
const APART = 0.5;

/** What comes after the `#` in a link to a table. */
export const tagOf = (table: string): string => `#${spelled(table)}`;
/** The table such a link leads to. */
export const tableIn = (hash: string): string | null => {
  const table = coded(hash.slice(1));
  return CODE.test(table) ? table : null;
};
const remember = (kept: Kept, table: string, key: string, name: string) => {
  const { [table]: _, ...others } = kept.keys;
  kept.keys = Object.fromEntries([...Object.entries(others), [table, key]].slice(-MANY));
  kept.name = name;
};

type Chair<State extends Common> = NonNullable<State['chairs'][number]>;

export abstract class Evening<State extends Common> extends Asker<object, State | { why: Why }> {
  /** How things are, as far as anybody here knows. */
  state: State | null = null;
  /** Why there is nothing at this table. */
  why: Why | '' = '';
  /** Somebody has decided something, and nobody has heard it yet. */
  protected sent: object | null = null;
  /** When whatever is going on now ends, on the clock of this page. In milliseconds, or 0. */
  private until = 0;
  /** Without a key somebody can still watch. They get one of their own once they sit down. */
  private readonly key: string;

  constructor(name: string, private readonly kept: Kept, readonly table: string, key?: string) {
    super(doorOf(name));
    this.key = key ?? kept.keys[table] ?? fresh();
  }

  /** A new table, with somebody at it. */
  protected static async start<State extends Common, It extends Evening<State>>(name: string, kept: Kept, called: string, at: (table: string, key: string) => It): Promise<It | Why> {
    const key = fresh();
    const got = await ask<State | { why: Why }>(doorOf(name), { do: 'open', key, name: called });
    if ('why' in got) return got.why;
    remember(kept, got.table, key, called);
    const evening = at(got.table, key);
    evening.hold(got);
    return evening;
  }

  get link(): string {
    return `${location.origin}${location.pathname}${tagOf(this.table)}`;
  }
  /** The chair of whoever is looking, if they have one. */
  get chair(): Chair<State> | null {
    return (this.state?.chairs[this.state.me] ?? null) as Chair<State> | null;
  }

  protected ask(what: string, more: object = {}): Promise<void> {
    return this.say(this.asks(what, more));
  }
  private asks = (what: string, more: object) => ({ do: what, table: this.table, key: this.key, ...more });
  look(): Promise<void> {
    return this.sent ? this.say(this.sent) : this.ask('look');
  }
  async sit(name: string, more: object = {}): Promise<void> {
    // Even if the answer gets lost, the chair may be theirs. Then they need the key to it after loading the page again.
    remember(this.kept, this.table, this.key, name);
    await this.ask('sit', { name, ...more });
  }
  begin = (): Promise<void> => this.ask('begin');
  rest = (on: boolean): Promise<void> => this.ask(on ? 'rest' : 'back');
  async leave(): Promise<void> {
    await this.ask('leave');
    if (!this.chair) this.forget();
  }
  /** Tells everybody what somebody has decided. If that gets lost on the way, it goes out once more: the server knows what it was about, and only counts it once. */
  protected decide(what: string, more: object): void {
    this.sent = this.asks(what, more);
    this.tell();
    void this.look();
  }

  /** Nobody has to come back to this one. */
  forget(): void {
    if (this.kept.table === this.table) this.kept.table = '';
  }

  private hold(it: State): void {
    this.state = it;
    this.until = it.left ? performance.now() + it.left : 0;
    if (this.chair && this.kept.table !== this.table) this.kept.table = this.table;
  }
  /** How many seconds are left. */
  get left(): number {
    return this.until ? Math.max(0, (this.until - performance.now()) / 1000) : 0;
  }

  protected get all(): unknown {
    return [this.state?.version, this.state?.me, this.sent, this.why];
  }
  protected take(got: State | { why: Why }, to: object): void {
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
  /** How much longer than it says the server waits right now, in seconds. */
  protected abstract get late(): number;
  protected override get due(): number {
    // Nothing goes on over there by itself. Somebody has to ask.
    return this.state && this.until ? this.left + this.late + Math.random() * APART : Infinity;
  }
}
