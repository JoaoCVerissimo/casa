import type { Sun } from '../lib/sun';

export type Rgb = [r: number, g: number, b: number];

/** Everything the time of day decides. Colours are light, not paint: linear, and 1 is not a limit. */
export interface Light {
  sky: Rgb;
  /** What you see when you look up through the roof. */
  above: Rgb;
  sun: Rgb;
  /** The strips under the galleries, and the lamp on the table. */
  lamps: Rgb;
  desk: Rgb;
  /** 0 by day, 1 by night. */
  night: number;
}

/** Degrees of sun above the horizon, and how things look then. In between, they mix. */
const HOURS: [height: number, look: Omit<Light, 'night'>][] = [
  [-12, { sky: [0.032, 0.064, 0.18], above: [0.006, 0.014, 0.055], sun: [0, 0, 0], lamps: [2.6, 1.7, 0.9], desk: [3, 2, 1] }],
  [-5, { sky: [0.13, 0.17, 0.38], above: [0.04, 0.08, 0.28], sun: [0, 0, 0], lamps: [2.4, 1.58, 0.84], desk: [2.6, 1.75, 0.9] }],
  [0, { sky: [0.5, 0.49, 0.66], above: [0.42, 0.4, 0.62], sun: [0, 0, 0], lamps: [1.5, 1, 0.54], desk: [1.3, 0.88, 0.48] }],
  [5, { sky: [0.98, 0.93, 0.96], above: [0.72, 0.74, 0.95], sun: [3.3, 1.5, 0.62], lamps: [0.25, 0.17, 0.09], desk: [0.3, 0.2, 0.1] }],
  [14, { sky: [1.2, 1.2, 1.23], above: [0.66, 0.85, 1.12], sun: [3.7, 2.7, 1.7], lamps: [0, 0, 0], desk: [0, 0, 0] }],
  [35, { sky: [1.26, 1.29, 1.34], above: [0.5, 0.78, 1.18], sun: [3.7, 3.2, 2.45], lamps: [0, 0, 0], desk: [0, 0, 0] }],
  [75, { sky: [1.28, 1.32, 1.38], above: [0.42, 0.72, 1.2], sun: [3.7, 3.4, 2.9], lamps: [0, 0, 0], desk: [0, 0, 0] }],
];

const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as Rgb;

export function lightAt({ height }: Sun): Light {
  const degrees = (height * 180) / Math.PI;
  const above = HOURS.findIndex(([h]) => h > degrees);
  const next = above < 0 ? HOURS.length - 1 : Math.max(1, above);
  const [low, a] = HOURS[next - 1]!;
  const [high, b] = HOURS[next]!;
  const t = Math.min(1, Math.max(0, (degrees - low) / (high - low)));
  const night = Math.min(1, Math.max(0, (2 - degrees) / 6));
  return {
    sky: mix(a.sky, b.sky, t), above: mix(a.above, b.above, t), sun: mix(a.sun, b.sun, t),
    lamps: mix(a.lamps, b.lamps, t), desk: mix(a.desk, b.desk, t), night,
  };
}
