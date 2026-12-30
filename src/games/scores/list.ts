import { keep } from '../../casa/keep';
import { Heard } from '../../casa/heard';
import { better, MANY, type Best, type BoardName, type Claim, type Reply, type Why } from './wire';

const DOOR = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}api/scores/`;
/** The three letters somebody has used the last time. */
const kept = keep('best', { name: '' }, 'games');
/** So long nobody asks again, in milliseconds. */
const FRESH = 60_000;

async function ask(url: string, init?: RequestInit): Promise<Reply> {
  const answer = await fetch(url, { signal: AbortSignal.timeout(20_000), ...init });
  if (!answer.ok) throw new Error(`The list answers ${answer.status}.`);
  return (await answer.json()) as Reply;
}

/** One list of the best, the way it is seen from here. */
export class List extends Heard {
  /** Null as long as nobody knows. */
  best: Best[] | null = null;
  /** Why nobody has got any further. */
  why: Why | 'silent' | '' = '';
  /** Somebody waits for the server to play everything again. */
  sending = false;
  private board: BoardName | null = null;
  private asked = -Infinity;

  /** What somebody was called the last time. */
  get name(): string {
    return kept.name;
  }

  /** Somebody wants to see this one. */
  async look(board: BoardName): Promise<void> {
    if (board !== this.board) {
      this.board = board;
      this.best = null;
      this.why = '';
      this.asked = -Infinity;
      this.tell();
    }
    if (performance.now() - this.asked < FRESH) return;
    this.asked = performance.now();
    await this.say(`${DOOR}?board=${encodeURIComponent(board)}`);
  }

  /** Which place that would be, or 0 if there is none for it. */
  place(value: number): number {
    const { best, board, name } = this;
    if (!best || !board) return 0;
    // Whoever has done as well before is on it already.
    if (best.some((b) => b.name === name && !better(board, value, b.value))) return 0;
    const at = best.filter((b) => !better(board, value, b.value)).length;
    return at < MANY ? at + 1 : 0;
  }

  async claim(name: string, value: number, proof: string[]): Promise<void> {
    if (this.sending || !this.board) return;
    this.sending = true;
    this.why = '';
    this.tell();
    const it: Claim = { board: this.board, name, value, proof };
    await this.say(DOOR, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(it) });
    this.sending = false;
    if (!this.why) kept.name = name;
    this.tell();
  }

  private async say(url: string, init?: RequestInit): Promise<void> {
    const { board } = this;
    const got = await ask(url, init).catch(() => ({ why: 'silent' }) as const);
    if (board !== this.board) return;
    if ('best' in got) this.best = got.best;
    else this.why = got.why;
    this.tell();
  }
}
