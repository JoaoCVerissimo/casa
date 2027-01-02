/**
 * Which way a phone looks, out of what it says about how it is held. It tells three angles, in the order of the W3C's
 * "Device Orientation and Motion": `alpha` around the axis that points up, then `beta` around its short side, then
 * `gamma` around its long one. Lying on a table with its top to the north, all of them are nought.
 */
export interface Angles {
  alpha: number;
  beta: number;
  gamma: number;
}
/** From the north by the east, above the horizon, and how crooked somebody holds it: in degrees, the way the room wants it. */
export interface Aim {
  az: number;
  up: number;
  roll: number;
}

const RAD = Math.PI / 180;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const mod = (v: number, n: number): number => ((v % n) + n) % n;
/** The shorter way around, in degrees. */
export const short = (v: number): number => mod(v + 180, 360) - 180;
/** There is only a room below the horizon, and nobody has come to see that. */
export const LOWEST = -6;

type Xyz = [east: number, north: number, up: number];
const heading = (x: number, y: number) => mod(Math.atan2(x, y) / RAD, 360);

/**
 * What is behind the phone. `north` is the way its top would point if `alpha` was nought, because not every phone counts from
 * the north. `screen` is how far the picture is turned, for whoever holds it on its side.
 */
export function aimed({ alpha, beta, gamma }: Angles, north = 0, screen = 0): Aim {
  const [a, b, c] = [(alpha - north) * RAD, beta * RAD, gamma * RAD];
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  // Its right side, its top, and its back.
  const x: Xyz = [ca * cc - sa * sb * sc, cc * sa + ca * sb * sc, -cb * sc];
  const y: Xyz = [-cb * sa, ca * cb, sb];
  const back: Xyz = [-(cc * sa * sb + ca * sc), -(sa * sc - ca * cc * sb), -cb * cc];
  const [s, k] = [Math.sin(screen * RAD), Math.cos(screen * RAD)];
  const right = x.map((v, i) => v * k - y[i]! * s) as Xyz;
  const top = x.map((v, i) => v * s + y[i]! * k) as Xyz;

  const up = Math.asin(clamp(back[2], -1, 1)) / RAD;
  // Right overhead, there is no such thing as north. Then the lower edge of the phone says which way somebody stands.
  if (up > 89.9) return { az: heading(-top[0], -top[1]), up, roll: 0 };
  const roll = Math.atan2(right[2], top[2]) / RAD;
  if (up >= LOWEST) return { az: heading(back[0], back[1]), up, roll };
  // Somebody has let it sink. The sky stays at the horizon, and turns with them: the flatter it lies, the more its top decides.
  const t = clamp((LOWEST - up) / (60 + LOWEST), 0, 1);
  return { az: heading(back[0] * (1 - t) + top[0] * t, back[1] * (1 - t) + top[1] * t), up: LOWEST, roll: roll * (1 - t) };
}

/**
 * Which way north is, for phones that count from wherever they were, and have a compass next to that: what `aimed` needs to
 * know. The compass says where the top of the phone points, as if it lay flat. Held upright, its top points nowhere in
 * particular, and then it says anything. `firm` asks for a phone that is flat enough to be sure.
 */
export function northOf({ alpha, beta }: Angles, compass: number, firm: boolean): number | null {
  const flat = Math.cos(beta * RAD);
  if (Math.abs(flat) < (firm ? 0.5 : 0.17)) return null;
  return mod(compass + alpha + (flat < 0 ? 180 : 0), 360);
}
