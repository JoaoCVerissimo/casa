import { degreesLat, degreesLong, eciToGeodetic, gstime, json2satrec, type OMMJsonObject, propagate, type SatRec, twoline2satrec } from 'satellite.js';
import { ask, type Kept, read, sparing } from '../../lib/ask';
import type { Ground, Xyz } from '../sky/heaven';

/**
 * What goes around the earth, and where it is right now. CelesTrak knows the paths. It works them out every two hours,
 * and wants to be asked only once in that time.
 */
const HOST = 'https://celestrak.org/NORAD/elements/gp.php';

export interface Path {
  name: string;
  /** The year and the number of the launch, and a letter: "1998-067A". */
  number: string;
  /** Its number in the catalogue. */
  id: number;
  /** When this was true, in milliseconds. */
  epoch: number;
  /** How often it goes around in a day. */
  often: number;
  rec: SatRec;
}

/** A table with commas in it. None of the names has one, but some of them have quotation marks around them. */
export function rows(csv: string): Record<string, string>[] {
  const [head, ...lines] = csv.trim().split(/\r?\n/).map((l) => l.split(',').map((v) => v.trim().replace(/^"|"$/g, '')));
  return lines.filter((l) => l.length === head!.length).map((l) => Object.fromEntries(l.map((v, i) => [head![i]!, v])));
}

export function pathOf(row: Record<string, string>): Path | null {
  const rec = json2satrec(row as unknown as OMMJsonObject);
  const epoch = Date.parse(`${row.EPOCH}Z`);
  if (rec.error || !Number.isFinite(epoch)) return null;
  return { name: row.OBJECT_NAME!, number: row.OBJECT_ID!, id: Number(row.NORAD_CAT_ID), epoch, often: Number(row.MEAN_MOTION), rec };
}

const GROUPS = { stations: 'GROUP=stations', new: 'GROUP=last-30-days', hubble: 'CATNR=20580' } as const;
export type Group = keyof typeof GROUPS;

const known = (csv: string): string => {
  // They say so in words when something is wrong, and then it is no table.
  if (!csv.startsWith('OBJECT_NAME')) throw new Error(`CelesTrak said: ${csv.slice(0, 80)}`);
  return csv;
};
const got = new Map<string, Path[]>();
/** The paths of a group. Kept for two hours, even when somebody comes back later. */
export async function paths(group: Group): Promise<Kept<Path[]>> {
  const { it, ...rest } = await sparing(`satellites ${group} 1`, 121, async () => known(await read(`${HOST}?${GROUPS[group]}&FORMAT=csv`, 20)));
  let all = got.get(it);
  if (!all) got.set(it, (all = rows(it).map(pathOf).filter((p) => !!p)));
  return { it: all, ...rest };
}
/** Only the space station, from somebody else, in case CelesTrak does not answer. */
export async function station(): Promise<Kept<Path[]>> {
  const { it, ...rest } = await sparing('satellites iss 1', 121, () => ask<{ line1: string; line2: string; tle_timestamp: number }>('https://api.wheretheiss.at/v1/satellites/25544/tles'));
  const rec = twoline2satrec(it.line1, it.line2);
  return { it: [{ name: 'ISS (ZARYA)', number: '1998-067A', id: 25544, epoch: it.tle_timestamp * 1000, often: (rec.no * 1440) / (Math.PI * 2), rec }], ...rest };
}

export interface Place extends Ground {
  /** Above the ground, in kilometres, and how fast it is, in kilometres an hour. */
  high: number;
  fast: number;
}
/** What it is above at that moment. Nothing if it cannot be up there any more. */
export function above({ rec }: Path, ms: number): Place | null {
  const at = new Date(ms);
  const now = propagate(rec, at);
  if (!now || !now.position) return null;
  const { longitude, latitude, height } = eciToGeodetic(now.position, gstime(at));
  const v = now.velocity;
  if (!Number.isFinite(height) || height < 80) return null;
  return { lat: degreesLat(latitude), lon: degreesLong(longitude), high: height, fast: Math.hypot(v.x, v.y, v.z) * 3600 };
}

const RAD = Math.PI / 180;
/** The middle of the earth to its equator and to its poles, in kilometres. */
const [EQUATOR, FLAT] = [6378.137, 1 / 298.257223563];
const SUN = 696_000;
const AU = 149_597_870.7;

/** Where a place on the ground is from the middle of the earth, in kilometres: x towards Greenwich, z towards the north. */
export function placed({ lat, lon }: Ground, high = 0): Xyz {
  const e = FLAT * (2 - FLAT);
  const n = EQUATOR / Math.sqrt(1 - e * Math.sin(lat * RAD) ** 2);
  const out = (n + high) * Math.cos(lat * RAD);
  return [out * Math.cos(lon * RAD), out * Math.sin(lon * RAD), (n * (1 - e) + high) * Math.sin(lat * RAD)];
}

/** Where somebody on the ground has to look: how far above the horizon, from the north by the east, both in degrees, and how far it is, in kilometres. */
export function lookAt(from: Ground, it: Place): { up: number; from: number; far: number } {
  const [a, b] = [placed(from), placed(it, it.high)];
  const d = b.map((v, i) => v - a[i]!) as Xyz;
  const [sl, cl, so, co] = [Math.sin(from.lat * RAD), Math.cos(from.lat * RAD), Math.sin(from.lon * RAD), Math.cos(from.lon * RAD)];
  const east = -so * d[0] + co * d[1];
  const north = -sl * co * d[0] - sl * so * d[1] + cl * d[2];
  const up = cl * co * d[0] + cl * so * d[1] + sl * d[2];
  const far = Math.hypot(...d);
  return { up: Math.asin(up / far) / RAD, from: (Math.atan2(east, north) / RAD + 360) % 360, far };
}

/** Whether the sun shines on it. `sun` is the place on earth that has the sun right above it. */
export function sunny(it: Place, sun: Ground): boolean {
  const p = placed(it, it.high);
  const s = [Math.cos(sun.lat * RAD) * Math.cos(sun.lon * RAD), Math.cos(sun.lat * RAD) * Math.sin(sun.lon * RAD), Math.sin(sun.lat * RAD)];
  const along = p[0] * s[0]! + p[1] * s[1]! + p[2] * s[2]!;
  if (along > 0) return true;
  const off = Math.hypot(...p.map((v, i) => v - along * s[i]!));
  // The shadow of the earth gets narrower, because the sun is larger than the earth.
  return off > EQUATOR + (along * (SUN - EQUATOR)) / AU;
}
/** How high the sun is over a place, in degrees. */
export function sunOver(from: Ground, sun: Ground): number {
  const h = (from.lon - sun.lon) * RAD;
  return Math.asin(Math.sin(from.lat * RAD) * Math.sin(sun.lat * RAD) + Math.cos(from.lat * RAD) * Math.cos(sun.lat * RAD) * Math.cos(h)) / RAD;
}

/** One time that it comes by: when it rises over the horizon, is at its highest, and goes down again. */
export interface Pass {
  rise: number;
  top: number;
  set: number;
  /** How high it gets, in degrees, and where it comes from, gets to and goes, all from the north by the east. */
  up: number;
  ways: [from: number, highest: number, to: number];
  /** From when until when somebody can see it, because it is dark here and the sun shines up there. */
  seen?: [from: number, to: number];
}

/** All the times it comes by within so many hours, as long as it gets that high. */
export function passes(path: Path, from: Ground, begin: number, hours: number, sunAt: (ms: number) => Ground, least = 10): Pass[] {
  const look = (ms: number) => {
    const it = above(path, ms);
    return it ? lookAt(from, it) : null;
  };
  const all: Pass[] = [];
  const end = begin + hours * 3_600_000;
  const STEP = 60_000;
  let before = look(begin)?.up ?? -90;
  /** The moment it crosses the horizon, to half a second. */
  const cross = (a: number, b: number, rising: boolean) => {
    while (b - a > 500) {
      const m = (a + b) / 2;
      if ((look(m)?.up ?? -90) > 0 === rising) b = m;
      else a = m;
    }
    return (a + b) / 2;
  };
  for (let t = begin + STEP; t < end; t += STEP) {
    const up = look(t)?.up;
    if (up === undefined) break;
    if (before <= 0 && up > 0) {
      const rise = cross(t - STEP, t, true);
      let last = t;
      while ((look(last)?.up ?? -90) > 0 && last - rise < 40 * 60_000) last += STEP;
      const set = cross(last - STEP, last, false);
      let [lo, hi] = [rise, set];
      while (hi - lo > 1000) {
        const [a, b] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3];
        if (look(a)!.up < look(b)!.up) lo = a;
        else hi = b;
      }
      const top = (lo + hi) / 2;
      const high = look(top)!;
      if (high.up >= least) {
        const pass: Pass = { rise, top, set, up: high.up, ways: [look(rise)!.from, high.from, look(set)!.from] };
        const shines: number[] = [];
        for (let k = rise; k <= set; k += 5000) {
          const it = above(path, k)!;
          const sun = sunAt(k);
          if (lookAt(from, it).up >= 10 && sunOver(from, sun) < -4 && sunny(it, sun)) shines.push(k);
        }
        if (shines.length > 6) pass.seen = [shines[0]!, shines.at(-1)!];
        all.push(pass);
      }
      t = last;
      before = -1;
      continue;
    }
    before = up;
  }
  return all;
}

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Where that is, in a word. */
export const wayTo = (from: number): string => WAYS[Math.round((((from % 360) + 360) % 360) / 45) % 8]!;
