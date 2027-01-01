/**
 * Breaks a paragraph into lines. Whoever fills one line after the other ends up with holes in some of them. So this
 * looks at the whole paragraph, and takes the breaks that are the best for all of its lines together, the way Donald
 * Knuth and Michael Plass wrote it down in 1981.
 */

/** A piece of a line that stays in one piece. */
export interface Bit {
  wide: number;
  /**
   * What comes after it. A line may end at a space, which is gone then, at a hyphen that is only there if it does, or
   * simply here. A tie is a space that holds both sides together. Without any of them, the next one sticks to it.
   */
  after?: 'space' | 'tie' | 'hyphen' | 'here' | 'held';
}

export interface Measure {
  /** How wide a line can be, and how much less the first one has. */
  wide: number;
  first?: number;
  /** How wide a space is, and a hyphen. */
  space: number;
  hyphen: number;
  /** Lines that end wherever they end, instead of all at the same place. */
  loose?: boolean;
}

export interface Line {
  from: number;
  /** The first one that is not in it any more. */
  to: number;
  /** How wide each of its spaces gets. */
  space: number;
  hyphen: boolean;
  /** How wide it is in the end. */
  wide: number;
}

/** What a space can give and take, as a part of itself. Beyond that it only gets worse. */
const [GIVES, TAKES] = [0.55, 0.15];
/** What a hyphen costs, two of them below each other, and a word that is cut off right at the end. */
const [HYPHEN, LADDER, TAIL] = [60, 4_000, 3_000];

/** Where the lines end. `bits` have to be one paragraph, and nobody asks for a break in it. */
export function broken(bits: readonly Bit[], { wide, first = 0, space, hyphen, loose }: Measure): Line[] {
  const many = bits.length;
  if (!many) return [];
  /** How wide everything is up to here, and how many spaces there are. */
  const sums = new Float64Array(many + 1);
  const gaps = new Uint32Array(many + 1);
  bits.forEach((b, i) => {
    sums[i + 1] = sums[i]! + b.wide;
    gaps[i + 1] = gaps[i]! + (b.after === 'space' || b.after === 'tie' ? 1 : 0);
  });
  /** The best way to get to a line that begins here. */
  const best: ({ cost: number; from: number; line: Line } | undefined)[] = Array.from({ length: many + 1 });
  const starts = [0];

  for (let to = 1; to <= many; to++) {
    const { after } = bits[to - 1]!;
    const last = to === many;
    if (!last && (!after || after === 'tie' || after === 'held')) continue;
    for (let k = starts.length - 1; k >= 0; k--) {
      const from = starts[k]!;
      const room = wide - (from ? 0 : first);
      const cut = !last && after === 'hyphen';
      const inked = sums[to]! - sums[from]! + (cut ? hyphen : 0);
      // The space at its end does not count.
      const spaces = gaps[to]! - gaps[from]! - (after === 'space' || after === 'tie' ? 1 : 0);
      const free = room - inked - spaces * space;
      const give = loose ? room * 0.12 : spaces * space * GIVES;
      const less = -free / (spaces * space * TAKES || 1e-9);
      const tight = free < -1e-6;
      // Too much for one line. Everything that begins further ahead is even longer. But a piece on its own has no choice.
      if (tight && (loose || less > 1) && from < to - 1) break;
      const ratio = tight ? Math.min(less, 1) : last ? 0 : free / (give || room * 0.02);
      const before = best[from];
      let cost = (1 + 100 * ratio ** 3) ** 2;
      if (cut) cost += HYPHEN ** 2 + (before?.line.hyphen ? LADDER * 10 : 0);
      if (last && before?.line.hyphen) cost += TAIL;
      cost += before?.cost ?? 0;
      const known = best[to];
      if (known && known.cost <= cost) continue;
      const filled = !loose && spaces && (tight || !last) ? space + free / spaces : space;
      best[to] = { cost, from, line: { from, to, space: filled, hyphen: cut, wide: inked + spaces * filled } };
    }
    if (best[to]) starts.push(to);
  }

  const out: Line[] = [];
  for (let at = many; at > 0; at = best[at]!.from) out.push(best[at]!.line);
  return out.reverse();
}
