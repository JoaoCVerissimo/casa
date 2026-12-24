/**
 * What is behind a board with letters that flip. For every letter there is a drum of flaps, which can only turn one
 * way. To get from B to A it has to go past everything else, and that is the whole charm of it.
 */

/** How long a flap takes to fall, in seconds. */
export const FALL = 0.055;

/** All the drums behind the board, row by row. */
export class Drums {
  /** What each of them shows, and what it should show: how far around its drum that is. */
  readonly shown: Uint8Array;
  private goal: Uint8Array;
  /** How far the flap in front has fallen, from 0 to 1. */
  readonly fallen: Float32Array;
  /** How many seconds it still waits for its turn. */
  private wait: Float32Array;
  /** The ones that are not where they should be. */
  readonly moving = new Set<number>();

  /** `kinds` is what is on every drum. If there are only enough of them for one row, all the others look the same. */
  constructor(rows: number, readonly across: number, private kinds: readonly string[]) {
    const all = rows * across;
    [this.shown, this.goal, this.fallen, this.wait] = [new Uint8Array(all), new Uint8Array(all), new Float32Array(all), new Float32Array(all)];
  }

  private drum(cell: number): string {
    return this.kinds[cell % this.kinds.length]!;
  }

  /** The letter that hangs there, or one of those behind it. */
  letter(cell: number, ahead = 0): string {
    const drum = this.drum(cell);
    return drum[(this.shown[cell]! + ahead) % drum.length]!;
  }

  /** Its flap is falling at this moment. */
  falls(cell: number): boolean {
    return this.moving.has(cell) && this.wait[cell]! <= 0;
  }

  /** Says what a row should show, after waiting for a moment. */
  write(row: number, text: string, wait = 0): void {
    for (let i = 0; i < this.across; i++) {
      const cell = row * this.across + i;
      this.goal[cell] = Math.max(0, this.drum(cell).indexOf(text[i] ?? ' '));
      if (this.goal[cell] === this.shown[cell] || this.moving.has(cell)) continue;
      this.moving.add(cell);
      this.wait[cell] = wait;
    }
  }

  /** What a row says once all of it has come to rest. */
  says(row: number): string {
    return Array.from({ length: this.across }, (_, i) => this.drum(row * this.across + i)[this.goal[row * this.across + i]!]).join('');
  }

  /** Lets some time go by. Gives back which ones have come to rest. */
  step(dt: number): number[] {
    const done: number[] = [];
    for (const cell of this.moving) {
      if (this.wait[cell]! > 0) {
        this.wait[cell]! -= dt;
        continue;
      }
      const size = this.drum(cell).length;
      let fallen = this.fallen[cell]! + dt / FALL;
      // A flap that has begun to fall falls all the way, even if somebody has changed their mind.
      while (fallen >= 1 && this.moving.has(cell)) {
        fallen -= 1;
        this.shown[cell] = (this.shown[cell]! + 1) % size;
        if (this.shown[cell] !== this.goal[cell]) continue;
        this.moving.delete(cell);
        done.push(cell);
        fallen = 0;
      }
      this.fallen[cell] = fallen;
    }
    return done;
  }

  /** For whoever does not want to see any of that. */
  finish(): void {
    this.shown.set(this.goal);
    this.fallen.fill(0);
    this.wait.fill(0);
    this.moving.clear();
  }
}

/** How the letters of a board are laid out on one picture: so many across and down, and how large each is in pixels. */
export const TYPE = { across: 8, down: 6, wide: 96, high: 144 } as const;
