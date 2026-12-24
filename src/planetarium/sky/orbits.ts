import { Body, GeoMoon, HelioVector, MakeTime, PlanetOrbitalPeriod, Rotation_EQJ_ECL, RotateVector } from 'astronomy-engine';
import { BODY, type Wanderer, type Xyz } from './heaven';

/** Where the planets are, seen from outside. The plane of the earth's orbit lies flat: x towards where the sun is in March, z towards the north, all in astronomical units. */

const DAY = 86_400_000;
const FLAT = Rotation_EQJ_ECL();

export const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const;
export type Planet = (typeof PLANETS)[number];
const body = (id: Planet): Body => (id === 'earth' ? Body.Earth : BODY[id as Wanderer]);

export function planetAt(id: Planet, ms: number): Xyz {
  const { x, y, z } = RotateVector(FLAT, HelioVector(body(id), MakeTime(new Date(ms))));
  return [x, y, z];
}

/** Once around the sun, as so many points in between, beginning where the planet is at that moment. The last one is the first one again. */
export function orbitOf(id: Planet, ms: number, many = 160): Xyz[] {
  const days = PlanetOrbitalPeriod(body(id));
  const round = Array.from({ length: many }, (_, i) => planetAt(id, ms - ((i * days) / many) * DAY));
  // After one time around, nothing is exactly where it was. Nobody has to see that.
  return [...round, round[0]!];
}

/** How large they are, in kilometres across. */
export const ACROSS: Record<Planet | 'sun' | 'moon', number> = { sun: 1_391_400, mercury: 4_879, venus: 12_104, earth: 12_756, moon: 3_475, mars: 6_792, jupiter: 142_984, saturn: 120_536, uranus: 51_118, neptune: 49_528 };
/** Kilometres to the astronomical unit, and how long light takes for one, in seconds. */
export const AU = 149_597_870.7;
export const LIGHT = 499.004784;

/** Where the moon is, seen from the earth, in thousands of kilometres. */
export function moonFrom(ms: number): Xyz {
  const { x, y, z } = RotateVector(FLAT, GeoMoon(MakeTime(new Date(ms))));
  const k = AU / 1000;
  return [x * k, y * k, z * k];
}
