import { tidy } from '../../lib/numbers';

/** A whole number from 0 up to, but not including, `n`. Each of them is exactly as likely as any other. */
export function below(n: bigint): bigint {
  if (n <= 1n) return 0n;
  const bits = (n - 1n).toString(2).length;
  const dice = new Uint8Array(Math.ceil(bits / 8));
  for (;;) {
    crypto.getRandomValues(dice);
    dice[0]! &= 0xff >> (dice.length * 8 - bits);
    let v = 0n;
    for (const d of dice) v = (v << 8n) | BigInt(d);
    // Folding numbers that are too large back in would favour the small ones. Rolling again does not.
    if (v < n) return v;
  }
}

/** A number without any rounding: 12.50 is 1250 with 2 decimals. */
export function exact(text: string): { units: bigint; decimals: number } | null {
  const t = tidy(text);
  if (t === null) return null;
  const [whole, part = ''] = t.split('.');
  return { units: BigInt(`${whole}${part}`.replace(/^-(0*)$/, '$1') || '0'), decimals: part.length };
}

const write = (units: bigint, decimals: number): string => {
  const [sign, digits] = units < 0n ? ['−', (-units).toString()] : ['', units.toString()];
  const all = digits.padStart(decimals + 1, '0');
  return sign + all.slice(0, all.length - decimals) + (decimals ? `.${all.slice(-decimals)}` : '');
};

export interface Draw {
  from: string;
  to: string;
  many: number;
  /** No number twice. */
  once: boolean;
  sorted: boolean;
}

/** Draws numbers between two others, both included. A sentence when that is impossible. */
export function draw({ from, to, many, once, sorted }: Draw): string[] | string {
  const [a, b] = [exact(from), exact(to)];
  if (!a || !b) return 'One of them is not a number.';
  if (!Number.isInteger(many) || many < 1) return 'How many numbers do you need?';
  if (many > 10_000) return 'Ten thousand numbers at once are enough.';
  // As many decimals as the finer of the two.
  const decimals = Math.max(a.decimals, b.decimals);
  const [x, y] = [a, b].map((n) => n.units * 10n ** BigInt(decimals - n.decimals)) as [bigint, bigint];
  const [low, high] = x < y ? [x, y] : [y, x];
  const count = high - low + 1n;
  if (once && BigInt(many) > count) return `There are only ${count} numbers to choose from.`;
  const out: bigint[] = [];
  // Like a deck of cards that is shuffled only as far as needed.
  const moved = new Map<bigint, bigint>();
  for (let i = 0n; i < BigInt(many); i++) {
    if (!once) {
      out.push(below(count));
      continue;
    }
    const k = i + below(count - i);
    out.push(moved.get(k) ?? k);
    moved.set(k, moved.get(i) ?? i);
  }
  if (sorted) out.sort((p, q) => (p < q ? -1 : p > q ? 1 : 0));
  return out.map((v) => write(low + v, decimals));
}
