/**
 * Nothing in the library says what can be touched. But whoever stands around for a while without touching
 * anything gets to see it: one thing after the other moves a little, all by itself. Where there is no mouse
 * to point with, it also says what it is.
 */

/** In seconds: how long nothing happens at first, how long something moves, and how long until the next one does. */
const FIRST = 9;
const LONG = 2.6;
const PAUSE = 6;

export class Hints {
  private on: string | null = null;
  private left: string[];
  private due = FIRST;
  /** Every thing has had its turn, or somebody has found out by themselves. */
  over = false;

  /** `ids` is whose turn it is, in order. `seen` says whether something can be seen, and `reach` is what happens when somebody reaches for it. */
  constructor(ids: Iterable<string>, private seen: (id: string) => boolean, private reach: (id: string, on: boolean) => void) {
    this.left = [...ids];
  }

  /** To be called every now and then. `quiet` is for how many seconds nobody has touched anything. */
  tick(quiet: number): void {
    if (this.over) return;
    if (quiet < FIRST) {
      this.stop();
      this.due = FIRST;
      return;
    }
    if (quiet < this.due) return;
    if (this.on !== null) {
      this.stop();
      this.due = quiet + PAUSE;
      return;
    }
    const next = this.left.findIndex(this.seen);
    this.over = !this.left.length;
    if (next < 0) return;
    this.on = this.left.splice(next, 1)[0]!;
    this.due = quiet + LONG;
    this.reach(this.on, true);
  }

  stop(): void {
    if (this.on !== null) this.reach(this.on, false);
    this.on = null;
  }

  /** Somebody has found out. */
  enough(): void {
    this.stop();
    this.over = true;
  }
}
