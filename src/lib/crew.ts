import { Plainly } from './plainly';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Jobs = Record<string, (...args: any[]) => unknown>;

interface Waiting {
  done(value: unknown): void;
  failed(e: Error): void;
  report?: (share: number) => void;
}

/** Somebody in the back room who does the heavy work, so that the room up front keeps moving. */
export class Crew<J extends Jobs> {
  private worker: Worker | null = null;
  private waiting = new Map<number, Waiting>();
  private next = 0;
  private home = 0;

  /** They go home after a while without work, and take their memory with them. */
  constructor(private hire: () => Worker, private patience = 60_000) {}

  /** Asks them to come in, because there will be work soon. */
  warm(): void {
    this.worker ??= this.start();
    this.rest();
  }

  /** Nobody goes home in the middle of something, and nobody forgets when they wanted to. */
  private rest(): void {
    clearTimeout(this.home);
    if (!this.waiting.size) this.home = window.setTimeout(() => this.stop(), this.patience);
  }

  do<K extends keyof J & string>(job: K, args: Parameters<J[K]>, report?: (share: number) => void): Promise<Awaited<ReturnType<J[K]>>> {
    clearTimeout(this.home);
    this.worker ??= this.start();
    const id = ++this.next;
    return new Promise((done, failed) => {
      this.waiting.set(id, { done: done as Waiting['done'], failed, report });
      this.worker!.postMessage({ id, job, args });
    });
  }

  /** Drops everything right away. */
  stop(why = new Plainly('Stopped.')): void {
    this.worker?.terminate();
    this.worker = null;
    for (const { failed } of this.waiting.values()) failed(why);
    this.waiting.clear();
  }

  private start(): Worker {
    const it = this.hire();
    it.onmessage = ({ data }: MessageEvent<{ id: number; value?: unknown; error?: string; plainly?: boolean; done?: number }>) => {
      const asked = this.waiting.get(data.id);
      if (!asked) return;
      if (data.done !== undefined) return asked.report?.(data.done);
      this.waiting.delete(data.id);
      if (data.error === undefined) asked.done(data.value);
      else asked.failed(data.plainly ? new Plainly(data.error) : new Error(data.error));
      this.rest();
    };
    it.onerror = (e) => {
      e.preventDefault();
      this.stop(new Error(e.message || 'The part that does the work did not arrive. Are you online? If you are, reload the page.'));
    };
    return it;
  }
}
