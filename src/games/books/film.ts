/**
 * What the books in the games room are made of. A page has words on one side and a picture on the other, and the picture
 * is a film in a few scenes. Nothing in here is drawn: a film only says what is on the board, and what happens to it.
 * The rules and the physics of the game itself work out the rest, so no book can ever show what the game would not allow.
 *
 * Nothing in here may need a browser, because the pages for whoever has no JavaScript are made from it, and the tests
 * go through all of them.
 */

export interface Scene {
  /** What to look at. It is written under the picture. */
  say: string;
}
export interface Page<F = unknown> {
  title: string;
  /** Paragraphs, and lists of short lines. Words between two * are printed in italics. */
  text: readonly (string | readonly string[])[];
  /** What the picture is of, for whoever does not see it. */
  about: string;
  film: F;
}

/** Takes a paragraph apart: what is printed in italics, and what is not. */
export const printed = (text: string): { text: string; leans: boolean }[] => text.split('*').map((it, i) => ({ text: it, leans: i % 2 === 1 })).filter((it) => it.text);

/** How long somebody takes to read it, in seconds. */
export const reads = (text: string): number => 0.7 + text.split(/\s+/).length * 0.27;

/** Slow at both ends. */
export const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
