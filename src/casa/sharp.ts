/** Whoever waits longer than this for the next picture sees that it does not run smoothly, in milliseconds. */
const LATE = 22;
/** Fewer than 22 pictures a second are no walk any more, but a pile of photographs. */
const SLOW = 45;
/** Half the dots, which take half as long. With any fewer, letters fall apart, and on the small screen of a phone everything does. */
const LESS = Math.SQRT1_2;
/** Three late ones out of so many are too many. One or two happen, when somebody comes into a room for the first time. */
const [MANY, OUT_OF] = [3, 8];

/**
 * How sharp the picture is: as sharp as the screen, as long as nobody goes anywhere. But there are screens with fifteen
 * million dots, and there are graphics cards from ten years ago. When pictures of the whole window keep coming late,
 * they get half as many dots, but only on the way from one place to another. That is one step, and not one after the other:
 * whoever sees the house fall apart and come together again on their way gets dizzy.
 */
export class Sharp {
  private share = 1;
  private last: number[] = [];
  /** How long it took when everything was as sharp as it gets. */
  private once = 0;
  private settled = false;
  /** The most dots there were in a picture while it was finding out. */
  private most = 0;
  private full = 1;
  /** The screen itself takes this long from one picture to the next. A phone that saves its battery only shows 30 a second. */
  beat = 0;
  /** Even with half the dots, nobody can call this moving. */
  slow = false;

  /** The window has another size. `full` is how many dots the screen has to every pixel of the page, and `all` how many there are in it. */
  fit(full: number, all: number): void {
    this.full = full;
    // What somebody has found out about a small window does not have to be true for a large one. A phone that gets turned stays the same.
    if (all <= this.most * 1.3) return;
    this.most = all;
    this.share = 1;
    this.last = [];
    this.once = 0;
    this.settled = this.slow = false;
  }

  dots(moving: boolean): number {
    return this.full * (moving ? this.share : 1);
  }

  /** Another picture on the way, so many milliseconds after the one before. */
  took(long: number): void {
    if (this.settled || this.last.push(long) < OUT_OF) return;
    const { last } = this;
    this.last = [];
    // The one in the middle. A single one that takes very long, because something is new, says nothing about the others.
    const middle = last.sort((a, b) => a - b)[OUT_OF / 2]!;
    if (this.share < 1) {
      // If that was no help at all, something else is in the way, and then it may as well be sharp.
      if (middle > SLOW) this.slow = true;
      else if (middle > this.once * 0.8) this.share = 1;
      this.settled = true;
    } else if (last.filter((ms) => ms > Math.max(LATE, this.beat * 1.4)).length >= MANY) {
      this.once = middle;
      this.share = LESS;
    }
  }
}
