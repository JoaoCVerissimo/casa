import { now } from '../lib/now';

/** The time around the globe. It can run faster than ours, so that somebody can see how things go around. */
class Flow {
  /** How many seconds go by in one. */
  private speed = 1;
  private from = 0;
  private since = 0;

  get pace(): number {
    return this.speed;
  }
  set pace(to: number) {
    // Nobody jumps. It goes on from where it is, and only whoever wants our own pace gets our own time.
    this.from = to === 1 ? 0 : this.at();
    this.since = performance.now();
    this.speed = to;
  }
  /** What time it is there. */
  at(): number {
    return this.speed === 1 ? now() : this.from + (performance.now() - this.since) * this.speed;
  }
}
export const flow = new Flow();
