import type { Around } from '../casa/probe';
import { GROUND } from './plan';
import { probe } from './stuff';

let spots: Around[] | undefined;
/** Between the first place and the last one but a little. */
const within = (v: number, many: number) => Math.min(many - 1.001, Math.max(0, v));

/** The light low above the floor, where it has been measured in many places: the four around a spot, and how much of each. For `Probe.set`. */
export function floorAt(x: number, z: number): [at: Around, share: number][] {
  spots ??= Array.from({ length: GROUND.columns * GROUND.rows }, (_, i) => probe(`ground ${i}` as 'ground 0'));
  const [a, b] = [within((x - GROUND.x) / GROUND.across, GROUND.columns), within((z - GROUND.z) / GROUND.down, GROUND.rows)];
  const [i, j] = [Math.floor(a), Math.floor(b)];
  const [s, t] = [a - i, b - j];
  const at = (di: number, dj: number) => spots![(j + dj) * GROUND.columns + i + di]!;
  return [[at(0, 0), (1 - s) * (1 - t)], [at(1, 0), s * (1 - t)], [at(0, 1), (1 - s) * t], [at(1, 1), s * t]];
}
