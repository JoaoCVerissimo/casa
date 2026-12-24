import { gstime, propagate } from 'satellite.js';
import type { Launch } from './launches';
import { type Path, placed } from './satellites';

/**
 * By how many degrees a path misses the place where something took off, at the moment when it did. Whatever goes up stays in
 * the plane in which it started. So that is next to nothing for what went up there, and anything at all for everything else.
 */
export function misses(path: Path, { lat, lon, net }: Pick<Launch, 'lat' | 'lon' | 'net'>): number {
  const at = new Date(net);
  const now = propagate(path.rec, at);
  if (!now?.position || !Number.isFinite(lat) || !Number.isFinite(lon)) return NaN;
  const { position: r, velocity: v } = now;
  const n = [r.y * v.z - r.z * v.y, r.z * v.x - r.x * v.z, r.x * v.y - r.y * v.x] as const;
  const [x, y, z] = placed({ lat, lon });
  const g = gstime(at);
  const [px, py] = [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g)];
  return (Math.asin(Math.min(1, Math.abs(n[0] * px + n[1] * py + n[2] * z) / Math.hypot(...n) / Math.hypot(x, y, z))) * 180) / Math.PI;
}

/** All of the paths, by the year and the number of the launch. */
export function byLaunch(all: readonly Path[]): Map<string, Path[]> {
  const by = new Map<string, Path[]>();
  for (const p of all) by.set(p.number.slice(0, 8), [...(by.get(p.number.slice(0, 8)) ?? []), p]);
  return by;
}

/**
 * Which launch has taken up what. The Launch Library knows the numbers, but it only guesses them at first, and the catalogue
 * of the satellites comes a day later. So every number has to prove that it is the right one, and whatever has no number, or a
 * wrong one, gets the only one that fits, if there is one.
 */
export function claimed(launches: readonly Launch[], by: ReadonlyMap<string, readonly Path[]>): Map<string, Launch> {
  const off = (l: Launch, number: string) => {
    const some = by.get(number)!.slice(0, 5).map((p) => misses(p, l)).sort((a, b) => a - b);
    return some[some.length >> 1]!;
  };
  // Far away from the earth, they go on to somewhere else, and nobody can tell from the path any more where it began.
  const far = (number: string) => by.get(number)!.every((p) => p.often < 6);
  const gone = launches.filter((l) => l.status !== 'failed' && l.status !== 'hold').sort((a, b) => a.net - b.net);
  const mine = new Map<string, Launch>();
  for (const l of gone) if (l.number && by.has(l.number) && (far(l.number) || !(off(l, l.number) > 8))) mine.set(l.number, l);
  const settled = [...mine];
  const found = new Map<string, Launch[]>();
  for (const l of gone) {
    if (settled.some(([, other]) => other === l)) continue;
    // The numbers follow each other in the order in which everything flies.
    const before = settled.filter(([, other]) => other.net < l.net).at(-1)?.[0] ?? '';
    const after = settled.find(([, other]) => other.net > l.net)?.[0] ?? '9999';
    if (!before && after === '9999') continue;
    const fits = [...by.keys()].filter((n) => n > before && n < after && !mine.has(n) && !far(n) && off(l, n) < 3);
    if (fits.length === 1) found.set(fits[0]!, [...(found.get(fits[0]!) ?? []), l]);
  }
  for (const [n, who] of found) if (who.length === 1) mine.set(n, who[0]!);
  return mine;
}
