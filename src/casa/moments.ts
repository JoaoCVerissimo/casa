import { sunOver } from '../lib/sun.ts';
import { lightAt, type Light, type Rgb } from './light.ts';

/** How high the sun is on every postcard of a room, in degrees. */
export const MOMENTS = [-12, -6, -1, 3, 10, 40];

const lights = MOMENTS.map((degrees) => lightAt({ height: (degrees * Math.PI) / 180, from: 0 }));
const away = (a: Rgb, b: Rgb) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]!), 0);

/** The one that looks the most like it does now. */
export function closest(light: Light): number {
  const far = lights.map((l) => away(l.sky, light.sky) + away(l.above, light.above) + away(l.lamps, light.lamps) * 0.4);
  return far.indexOf(Math.min(...far));
}

/** That, for a whole year: a digit for every half hour, UTC, in the first and in the second half of every month. */
export function year(): string {
  let all = '';
  for (let half = 0; half < 24; half++) {
    for (let i = 0; i < 48; i++) all += closest(lightAt(sunOver(new Date(Date.UTC(2026, half >> 1, half % 2 ? 23 : 8, 0, i * 30 + 15)))));
  }
  return all;
}
