import { Heard } from '../../casa/heard';
import { later, pace } from './pace';

/** By these, somebody shows that they are still there. */
const STIRS = ['pointermove', 'pointerdown', 'keydown'] as const;
/** So many times in a row the server may say that it is closed before anybody believes it who was playing there just now. That takes about two minutes. */
const STUMBLES = 7;
const closed = (it: object): boolean => 'why' in it && it.why === 'closed';

/** The address of one of the small servers. */
export const doorOf = (name: string): string => `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}api/${name}/`;
/** A key to a chair that nobody else has. */
export const fresh = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('');

export async function ask<Reply>(door: string, it: object): Promise<Reply> {
  const answer = await fetch(door, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(it), signal: AbortSignal.timeout(12_000) });
  if (!answer.ok) throw new Error(`The table answers ${answer.status}.`);
  return (await answer.json()) as Reply;
}

/**
 * The browser's side of a table that is kept on a server. It asks now and then whether somebody else has done something:
 * often while things are happening, and hardly ever when nobody is looking. What they play there does not matter here.
 */
export abstract class Asker<Ask extends object, Reply extends object> extends Heard {
  /** Nobody has answered for a while. */
  lost = false;
  private here = false;
  private timer = 0;
  private tries = 0;
  /** Nobody has done anything for so long that it is not worth asking any more. */
  private asleep = false;
  /** When something has happened last, on the table or in front of it. */
  private since = performance.now();
  /** Questions that are not the latest one any more get no say. */
  private turn = 0;

  constructor(private readonly door: string) {
    super();
  }

  /** How things are at the table, as far as anybody here knows. */
  abstract state: object | null;
  /** Asks how things are. */
  abstract look(): Promise<void>;
  /** What the server has said to that. */
  protected abstract take(got: Reply, to: Ask): void;
  /** Everything that somebody could see change. */
  protected abstract get all(): unknown;
  /** Whether there is nothing more to hear from there. */
  protected abstract get over(): boolean;
  /** Whether it is up to somebody else. */
  protected abstract get waiting(): boolean;
  /** In how many seconds something is going to happen by itself, if anybody knows. */
  protected get due(): number {
    return Infinity;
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

  protected async say(it: Ask): Promise<void> {
    const turn = ++this.turn;
    clearTimeout(this.timer);
    this.asleep = false;
    const all = () => JSON.stringify([this.all, this.lost]);
    const before = all();
    let got: Reply | null = null;
    try {
      got = await ask<Reply>(this.door, it);
    } catch {
      // Once can happen to anybody.
    }
    if (turn !== this.turn) return;
    // It also says so if nothing but this one question went wrong. In the middle of a game, that is no reason to stop asking.
    if (got && closed(got) && this.state && this.tries < STUMBLES) got = null;
    this.tries = got ? 0 : this.tries + 1;
    this.lost = this.tries > 1;
    if (got) this.take(got, it);
    if (all() !== before) {
      this.since = performance.now();
      this.tell();
    }
    this.wait();
  }

  /** Until it is time to ask again. */
  private wait(): void {
    if (!this.here || this.over) return;
    const { hidden } = document;
    const wait = this.tries ? later(this.tries) : pace((performance.now() - this.since) / 1000, { waiting: this.waiting, hidden });
    clearTimeout(this.timer);
    if (wait === null) this.asleep = true;
    else this.timer = window.setTimeout(() => void this.look(), Math.min(wait, hidden || this.tries ? Infinity : this.due) * 1000);
  }
}
