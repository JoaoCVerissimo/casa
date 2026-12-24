/**
 * A ruler for a long time in which not much happens, and then a lot. Between two moments that matter there is as much
 * room as the root of how long that takes. So on a trip of forty years, the few weeks at a planet can still be found.
 */
export class Ruler {
  /** Where on the ruler each of those moments is, from 0 to 1. */
  readonly marks: number[];
  /** How fast the time goes there. */
  private slopes: number[];

  /** At least two moments, one after the other. */
  constructor(private times: readonly number[]) {
    const gaps = times.slice(1).map((t, i) => Math.sqrt(t - times[i]!));
    const all = gaps.reduce((a, b) => a + b, 0);
    let x = 0;
    const marks = (this.marks = [0, ...gaps.map((g) => (x += g / all))]);
    marks[marks.length - 1] = 1;
    // Nobody wants to feel a bump when one of them goes by. So it changes its pace slowly, but never goes back.
    const d = gaps.map((_, i) => (times[i + 1]! - times[i]!) / (marks[i + 1]! - marks[i]!));
    this.slopes = marks.map((_, i) => {
      if (i === 0) return d[0]!;
      if (i === d.length) return d[i - 1]!;
      const [h, k] = [marks[i]! - marks[i - 1]!, marks[i + 1]! - marks[i]!];
      return (3 * (h + k)) / ((2 * k + h) / d[i - 1]! + (h + 2 * k) / d[i]!);
    });
  }

  /** What time it is there. */
  at(share: number): number {
    const { marks, times, slopes } = this;
    const x = Math.min(1, Math.max(0, share));
    let i = marks.length - 2;
    while (i > 0 && marks[i]! > x) i--;
    const h = marks[i + 1]! - marks[i]!;
    const s = (x - marks[i]!) / h;
    const [s2, s3] = [s * s, s * s * s];
    return (2 * s3 - 3 * s2 + 1) * times[i]! + (s3 - 2 * s2 + s) * h * slopes[i]! + (3 * s2 - 2 * s3) * times[i + 1]! + (s3 - s2) * h * slopes[i + 1]!;
  }

  /** Where on the ruler that moment is. */
  of(ms: number): number {
    const { times } = this;
    if (ms <= times[0]!) return 0;
    if (ms >= times.at(-1)!) return 1;
    let [low, high] = [0, 1];
    for (let i = 0; i < 44; i++) {
      const mid = (low + high) / 2;
      if (this.at(mid) < ms) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }
}
