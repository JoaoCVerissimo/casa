/** What everybody who reads aloud tells the house, whether it is a person or the computer. Letters are counted from the beginning of the book. */
export interface Says {
  /** This line is being said from now on. `at` is where somebody goes on who has been in the middle of it. */
  line(from: number, to: number, at?: number): void;
  /** And this word of it, if the voice knows. */
  word(from: number, to: number): void;
  /** It is about here. Nobody has written down where exactly. */
  near(letter: number): void;
  /** Something has to arrive first. */
  waiting(on: boolean): void;
  /** That was the last of it. */
  done(): void;
  /** It does not work, and this is why. */
  stuck(why: string): void;
}

/** Somebody who reads aloud. */
export interface Reads {
  /** From this letter on. */
  play(letter: number): void;
  stop(): void;
  /** How fast, where 1 is the way it was meant. */
  speed: number;
  /** How loud, from 0 to 1. */
  volume: number;
  /** The letter to stop at, for whoever wants to fall asleep. */
  until: number | null;
  /** How long it takes from one letter to another, in seconds, at that speed. */
  long(from: number, to: number): number;
  /** The letter that comes that many seconds later, or earlier. */
  leap(letter: number, seconds: number): number;
}
