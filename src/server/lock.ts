import { bytes, hashed } from '../mine/secret.ts';
import type { Lock } from '../mine/wire.ts';

/**
 * The one lock of this house, for what only whoever lives here may do. There are no accounts. The password never comes
 * here: a browser makes two things out of it, a key it keeps to itself, and a proof that it shows. All this side has is
 * the fingerprint of that proof, in `HOUSE_LOCK`, and nobody can make the proof out of it, let alone the password.
 *
 * `HOUSE_LOCK` is `1.<rounds>.<salt>.<fingerprint>`. The trunk in the workshop makes one out of a password.
 */
export interface House extends Lock {
  print: string;
}

export function houseOf({ HOUSE_LOCK: text = '' }: Record<string, string | undefined>): House | null {
  const [, rounds, salt, print] = /^1\.(\d{1,8})\.([\w-]{22})\.([\w-]{43})$/.exec(text.trim()) ?? [];
  return rounds && salt && print ? { rounds: Number(rounds), salt, print } : null;
}

const PROOF = /^[\w-]{43}$/;
export const isProof = (it: unknown): it is string => typeof it === 'string' && PROOF.test(it);
/** How often somebody may be wrong, and how long they have to wait after that, in milliseconds. */
export const TRIES = 12;
const WAIT = 3600_000;

/**
 * Remembers who has been wrong how often, by the address they come from. It is only in this computer's memory, and never
 * written down anywhere. After an hour it is of no use any more, and goes with the next one who tries a password or a
 * code. It keeps the curious from costing anything. What really keeps them out is that a good password can't be guessed
 * in a thousand years.
 */
export class Wrong {
  private all = new Map<string, { many: number; until: number }>();
  private now: () => number;
  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  /** How many addresses are in here. */
  get size(): number {
    return this.all.size;
  }
  /** Whether somebody has to wait. Everybody gets asked about here first, so this is also where the old ones go. */
  slow(who: string): boolean {
    for (const [old, { until }] of this.all) {
      // Whoever was wrong last is at the end.
      if (until > this.now()) break;
      this.all.delete(old);
    }
    return (this.all.get(who)?.many ?? 0) >= TRIES;
  }
  add(who: string): void {
    const many = (this.all.get(who)?.many ?? 0) + 1;
    this.all.delete(who);
    this.all.set(who, { many, until: this.now() + WAIT });
    // Whoever has a thousand addresses is not going to be stopped by this, but they should not fill the memory either.
    if (this.all.size > 1000) this.all.delete(this.all.keys().next().value!);
  }
}

/** Vercel says so itself, and nobody can make it say anything else. */
export const addressOf = (request: Request): string => request.headers.get('x-real-ip') ?? '';

export type Let = 'in' | 'no' | 'slow';
/** Whether this is whoever lives here. Without a lock, nobody does. */
export async function fits(house: House | null, proof: string, wrong: Wrong, who: string): Promise<Let> {
  if (wrong.slow(who)) return 'slow';
  if (house && (await hashed(bytes(proof))) === house.print) return 'in';
  wrong.add(who);
  return 'no';
}
