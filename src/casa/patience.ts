/**
 * Whether a picture comes too soon after the last one to be worth drawing, in milliseconds. `pace` is the least time that somebody
 * has asked for. And when only something small moves, every other picture of a screen that shows 120 will do. On one that shows
 * 90 it would not, because 45 are too few. So the line is between the 8.3 milliseconds of 120 and the 10 of 100.
 */
export const early = (since: number, pace: number, calm: boolean): boolean => since < Math.max(pace - 4, calm ? 9.7 : 0);

/**
 * How much time goes by from one picture to the next. When a single one takes long, everything waits for it, so that nobody
 * misses anything. But without a graphics card all of them do, and then a walk to the next room would take half a minute.
 * So only the first one gets waited for.
 */
export class Patience {
  private last = 0;

  /** `most` is how long a picture may take before somebody would miss something, in seconds. */
  constructor(private most: number) {}

  /** The next picture came after so many seconds. This is how many of them count. */
  counts(took: number): number {
    const some = Math.min(took, Math.max(this.most, this.last));
    this.last = Math.min(1, took);
    return some;
  }
}
