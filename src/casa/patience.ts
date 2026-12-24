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
