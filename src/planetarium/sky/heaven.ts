import { Body, Equator, Illumination, Libration, MakeTime, Observer, Rotation_EQJ_HOR, RotationAxis, SiderealTime } from 'astronomy-engine';

/**
 * Where everything in the sky is, worked out on this computer. Ways to look are given the way astronomers do it, with
 * the equator and the spring of the year 2000: x towards the point where the sun crosses the equator in March, z
 * towards the pole star.
 */

export type Xyz = [x: number, y: number, z: number];

/** Somewhere on earth, in degrees. */
export interface Ground {
  lat: number;
  lon: number;
}
export const LISBON: Ground = { lat: 38.7223, lon: -9.1393 };
export const observer = ({ lat, lon }: Ground): Observer => new Observer(lat, lon, 80);

const RAD = Math.PI / 180;
/** From right ascension and declination, both in degrees. */
export const wayTo = (ra: number, dec: number): Xyz => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];

/**
 * Turns the sky into the room: x is east, y is up, and z is south, because whoever comes in looks north. Nine numbers,
 * column by column, the way graphics cards like it.
 */
export function skyIn(ms: number, ground: Ground): number[] {
  // Theirs has north, west and up.
  const { rot } = Rotation_EQJ_HOR(MakeTime(new Date(ms)), observer(ground));
  return rot.flatMap(([north, west, up]) => [-west!, up!, -north!]);
}
/** Does what those nine numbers say. */
export const turnedBy = (m: readonly number[], [x, y, z]: readonly number[]): Xyz =>
  [0, 1, 2].map((i) => m[i]! * x! + m[3 + i]! * y! + m[6 + i]! * z!) as Xyz;
/** And the other way around. */
export const turnedBack = (m: readonly number[], [x, y, z]: readonly number[]): Xyz =>
  [0, 1, 2].map((i) => m[i * 3]! * x! + m[i * 3 + 1]! * y! + m[i * 3 + 2]! * z!) as Xyz;

export const WANDERERS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const;
export type Wanderer = (typeof WANDERERS)[number];
export const BODY: Record<Wanderer, Body> = {
  sun: Body.Sun, moon: Body.Moon, mercury: Body.Mercury, venus: Body.Venus, mars: Body.Mars,
  jupiter: Body.Jupiter, saturn: Body.Saturn, uranus: Body.Uranus, neptune: Body.Neptune,
};
export const nameOf = (id: Wanderer): string => (id === 'sun' || id === 'moon' ? `The ${id}` : id[0]!.toUpperCase() + id.slice(1));

/** One of those that wander: the way to it, how far it is in astronomical units, and how bright. */
export interface Seen {
  id: Wanderer;
  way: Xyz;
  far: number;
  mag: number;
}

export function wanderers(ms: number, ground: Ground): Seen[] {
  const time = MakeTime(new Date(ms));
  const eye = observer(ground);
  return WANDERERS.map((id) => {
    const { vec, dist } = Equator(BODY[id], time, eye, false, true);
    return { id, way: [vec.x / dist, vec.y / dist, vec.z / dist], far: dist, mag: Illumination(BODY[id], time).mag };
  });
}

/** What the moon looks like: how much of it is lit, whether there is more of it every night, how large it is, which way its north is, and which way the sun is from there. */
export interface Moon {
  lit: number;
  waxing: boolean;
  /** Across, in degrees. */
  wide: number;
  north: Xyz;
  sun: Xyz;
}
export function moonAt(ms: number): Moon {
  const time = MakeTime(new Date(ms));
  const { phase_fraction: lit, hc, gc } = Illumination(Body.Moon, time);
  const { north } = RotationAxis(Body.Moon, time);
  const far = Math.hypot(hc.x, hc.y, hc.z);
  // The moon goes around the sky to the left, away from the sun and then back to it.
  const flat = (v: { x: number; y: number }) => Math.atan2(v.y, v.x);
  const sun = flat({ x: gc.x - hc.x, y: gc.y - hc.y });
  const ahead = (((flat(gc) - sun) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return { lit, waxing: ahead < Math.PI, wide: Libration(time).diam_deg, north: [north.x, north.y, north.z], sun: [-hc.x / far, -hc.y / far, -hc.z / far] };
}

/** The place on earth that has the sun right above it. */
export function under(ms: number): Ground {
  const time = MakeTime(new Date(ms));
  const { ra, dec } = Equator(Body.Sun, time, new Observer(0, 0, 0), true, true);
  const lon = (ra - SiderealTime(time)) * 15;
  return { lat: dec, lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
}
