/** Whoever waits longer than this for the next picture sees that it does not run smoothly, in milliseconds. */
const LATE = 22;
/** How long a picture may take, and how few dots there may be to every pixel of the page. */
const [GOAL, LEAST] = [15, 0.64];
/** Three late ones out of so many are too many. One or two happen, when somebody comes into a room for the first time. */
const [MANY, OUT_OF] = [3, 8];

/**
 * How sharp the picture is: as sharp as the screen, as long as nobody goes anywhere. But there are screens with fifteen
 * million dots, and there are graphics cards from ten years ago. When pictures of the whole window keep coming late,
 * they get coarser, but only on the way from one place to another, when nobody can tell.
 */
export class Sharp {
  private share = 1;
  private last: number[] = [];
  /** How long it took when everything was as sharp as it gets. */
  private once = 0;
  private settled = false;

  /** `full` is how many dots the screen has to every pixel of the page. */
  constructor(private full: number) {}

  dots(moving: boolean): number {
    return this.full * (moving ? this.share : 1);
  }

  /** Another picture on the way, so many milliseconds after the one before. */
  took(long: number): void {
    if (this.settled || this.last.push(long) < OUT_OF) return;
    const { last } = this;
    this.last = [];
    if (last.filter((ms) => ms > LATE).length < MANY) return;
    const middle = last.reduce((a, b) => a + b) / OUT_OF;
    this.once ||= middle;
    const least = LEAST / this.full;
    // Half the dots take half as long.
    if (this.share > least) this.share = Math.max(least, this.share * Math.min(0.85, Math.sqrt(GOAL / middle)));
    else {
      // As coarse as it may be, and still late. If that was no help at all, something else is in the way: a phone that
      // saves its battery only shows 30 pictures a second, no matter what is on them.
      if (middle > this.once * 0.8) this.share = 1;
      this.settled = true;
    }
  }
}
