/**
 * Arithmetic that comes out the same to the last digit on every computer. Adding, multiplying, dividing and square roots
 * always do. Sines, cosines and powers do not: every browser has its own idea of the last digit, and after a few balls
 * have hit each other that is enough for all of them to end up somewhere else. So whatever two computers have to agree on
 * only uses what is in here.
 */

/** How long a line is that goes so far along and so far across. */
export const far = (x: number, y: number): number => Math.sqrt(x * x + y * y);

const QUARTER = Math.PI / 2;
/** What `QUARTER` is short of the real one. */
const REST = 6.123233995736766e-17;

/** The cosine and the sine of an angle, in this order. */
export function towards(angle: number): readonly [x: number, y: number] {
  const quarters = Math.round(angle / QUARTER);
  const a = angle - quarters * QUARTER - quarters * REST;
  // Within half a quarter to either side, the first few steps of the series are all that a number has room for.
  const b = a * a;
  let [cos, sin] = [1, 1];
  for (let n = 16; n > 0; n -= 2) {
    cos = 1 - (cos * b) / (n * (n - 1));
    sin = 1 - (sin * b) / (n * (n + 1));
  }
  sin *= a;
  const turned = ((quarters % 4) + 4) % 4;
  return turned === 0 ? [cos, sin] : turned === 1 ? [-sin, cos] : turned === 2 ? [-cos, -sin] : [sin, -cos];
}

/** The fifth root of something between 0 and 1. Every round gets twice as many digits right. */
export function fifth(x: number): number {
  let root = Math.sqrt(Math.sqrt(x));
  for (let i = 0; i < 8 && root; i++) root = (4 * root + x / (root * root * root * root)) / 5;
  return root;
}

/** What is left of something after so long, if a little less than two thirds of it go away every time: 1 / e to that power. */
export function fading(x: number): number {
  const y = x / 1024;
  let grown = 1 + y * (1 + (y / 2) * (1 + (y / 3) * (1 + y / 4)));
  for (let i = 0; i < 10; i++) grown *= grown;
  return 1 / grown;
}

/** A seed out of a word. */
export function seedOf(word: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
