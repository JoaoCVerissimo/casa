import { Vector3 } from 'three';
import { CHANDELIERS, GLOBE, plan, REACH } from '../plan';

/**
 * The way through the air. It leaves the shortest one as soon as something stands on it, which is most of the
 * time in here: from one gallery up to the next, there is no way but out into the room and back in again.
 */

const UP = new Vector3(0, 1, 0);
/** Towards the visitor, where the room is empty. */
const FRONT = new Vector3(0, 0, 1);
/** How far it swings out, and how much higher it goes, in metres. The first one without anything in the way will do. */
const SWINGS = [[0, 0], [0, 0.35], [0.6, 0], [0.6, 0.4], [1.2, 0], [1.2, 0.5], [2, 0], [2, 0.6], [2.8, 0.3]] as const;
/** So much room it needs around its middle. */
const ROOM = 0.27;
const POINTS = 48;

const boxes = plan.boxes.filter(({ tag }) => tag !== 'floor' && tag !== 'roof').map(({ at, size, turn }) => ({ at, half: size.map((v) => v / 2) as [number, number, number], s: Math.sin(turn), c: Math.cos(turn) }));
const balls = [...CHANDELIERS.map(({ x, y, z }) => ({ at: new Vector3(x, y, z), r: REACH + 0.1 })), { at: new Vector3(GLOBE.x, GLOBE.y, GLOBE.z), r: GLOBE.r }];

/** Whether there is nothing within `room` metres. */
export function clear(p: Vector3, room = ROOM): boolean {
  if (balls.some(({ at, r }) => at.distanceTo(p) < r + room)) return false;
  return !boxes.some(({ at, half, s, c }) => {
    const dy = Math.abs(p.y - at[1]) - half[1];
    if (dy > room) return false;
    const [x, z] = [p.x - at[0], p.z - at[2]];
    const [dx, dz] = [Math.abs(x * c - z * s) - half[0], Math.abs(x * s + z * c) - half[2]];
    return dx < room && dz < room && Math.hypot(Math.max(0, dx), Math.max(0, dy), Math.max(0, dz)) < room;
  });
}

export class Flight {
  /** In metres. */
  readonly long: number;
  private far: number[] = [0];

  constructor(private points: Vector3[]) {
    for (let i = 1; i < points.length; i++) this.far.push(this.far[i - 1]! + points[i]!.distanceTo(points[i - 1]!));
    this.long = this.far.at(-1)!;
  }

  /** Where it is after a share of the way, from 0 to 1. */
  at(share: number): Vector3 {
    const { far, points } = this;
    const s = Math.min(1, Math.max(0, share)) * this.long;
    let i = 0;
    while (i < far.length - 2 && far[i + 1]! < s) i++;
    return points[i]!.clone().lerp(points[i + 1]!, (s - far[i]!) / (far[i + 1]! - far[i]!));
  }
}

/** How to fly from one place to another, or null when there is no way without bumping into something. */
export function flight(a: Vector3, b: Vector3): Flight | null {
  const way = b.clone().sub(a);
  const far = way.length();
  const level = new Vector3(way.x, 0, way.z).normalize();
  for (const [out, up] of SWINGS) {
    // Off and down, and in the end up to where it wants to sit. That takes the speed away.
    const swing = FRONT.clone().multiplyScalar(out * 4).addScaledVector(UP, up * 4);
    const from = level.clone().multiplyScalar(far * 0.95).addScaledVector(UP, -Math.min(0.9, far * 0.16)).add(swing);
    const into = level.clone().multiplyScalar(far * 0.8).addScaledVector(UP, Math.min(1.5, far * 0.3)).sub(swing);
    const points = Array.from({ length: POINTS + 1 }, (_, i) => {
      const p = i / POINTS;
      const [q, r] = [p * p, p * p * p];
      return a.clone().multiplyScalar(2 * r - 3 * q + 1).addScaledVector(from, r - 2 * q + p).addScaledVector(b, 3 * q - 2 * r).addScaledVector(into, r - q);
    });
    // Where it sits there is always something close by.
    if (points.every((p) => p.distanceTo(a) < 0.42 || p.distanceTo(b) < 0.42 || clear(p))) return new Flight(points);
  }
  return null;
}
