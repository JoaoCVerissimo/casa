import { many, plain } from '../lib/numbers';

/** How far, how bright, which way: numbers nobody can picture, in words that somebody can. */

/** How far that is, with as many digits as anybody can be sure of. */
export function far(km: number): string {
  const [n, word] = km >= 1e9 ? [km / 1e9, ' billion'] : km >= 1e6 ? [km / 1e6, ' million'] : [Math.round(km / 1000) * 1000, ''];
  return `${plain(n, word ? (n < 10 ? 2 : n < 100 ? 1 : 0) : 0)}${word} km`;
}
/** How long somebody there waits for a word from here, in seconds. */
export function delay(seconds: number): string {
  if (seconds < 1.95) return `${plain(seconds, 1)} seconds`;
  if (seconds < 90) return many(Math.round(seconds), 'second');
  if (seconds < 5400) return many(Math.round(seconds / 60), 'minute');
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Which way that is: from the north by the east, in degrees. */
export const compass = (from: number): string => WAYS[Math.round((((from % 360) + 360) % 360) / 45) % 8]!;

/** How bright something is. Astronomers count that backwards: the less, the brighter. */
export function bright(mag: number): string {
  if (mag < -1.5) return 'Brighter than any star';
  if (mag < 0.5) return 'One of the brightest';
  if (mag < 1.5) return 'Bright, even in the middle of a town';
  if (mag < 2.5) return 'Easy to see, even in a town';
  if (mag < 3.5) return 'Can be seen from the edge of a town';
  if (mag < 4.7) return 'Takes a dark night';
  if (mag < 6.2) return 'Only far away from any town';
  return 'Only with a telescope';
}

/** The colour of a star. Blue ones are the hottest. */
export function tint(hue: number): string {
  if (hue < -0.1) return 'Blue';
  if (hue < 0.12) return 'White, and a bit blue';
  if (hue < 0.4) return 'White';
  if (hue < 0.58) return 'White, and a bit yellow';
  if (hue < 0.9) return 'Yellow, like the sun';
  if (hue < 1.3) return 'Orange';
  return hue < 1.75 ? 'Red, or a deep orange' : 'Red';
}

const rounded = (v: number, to: number): number => Math.round(v / to) * to;
/** How far away a star is. Less than zero is for those that nobody has measured any better than that. */
export const lightYears = (light: number): string => (light < 0 ? `Roughly ${plain(-light, 0)} light years` : `${plain(light, 1)} light years`);
/** When the light that gets here in that year has set out, with as much care as the distance deserves. */
export function setOut(light: number, year: number): string {
  const long = Math.abs(light);
  const then = year - long;
  if (light > 0 && long < 40) return `in ${Math.floor(then)}`;
  if (light < 0 || long >= 1000 || then < 1000) return `about ${plain(long < 1000 ? rounded(long, 10) : rounded(long, 100), 0)} years ago`;
  return `around ${long < 130 ? Math.round(then) : rounded(then, 10)}`;
}

/** How far away one has to hold a euro so that it looks as large as something of so many arcseconds. */
export function coin(seconds: number): string {
  const metres = 0.02325 / ((seconds / 3600) * (Math.PI / 180));
  const [n, word] = metres < 10 ? [plain(metres, 1), 'metres'] : metres < 1000 ? [plain(rounded(metres, metres < 100 ? 1 : 10), 0), 'metres'] : [plain(metres / 1000, 1), 'kilometres'];
  return `as large as a one euro coin ${n} ${word} away`;
}
