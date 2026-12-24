/** Small sums that everything alive needs. */

export const TURN = Math.PI * 2;
/** Slowly out of one thing, and slowly into the next. */
export const ease = (t: number): number => t * t * (3 - 2 * t);
export const clamp = (v: number, low = 0, high = 1): number => Math.min(high, Math.max(low, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The same angle, by the shorter way around. */
export const around = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** How far `v` is on the way from `a` to `b`, from 0 to 1, with soft ends. */
export const between = (a: number, b: number, v: number): number => ease(clamp((v - a) / (b - a)));
