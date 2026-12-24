import { Vector3 } from 'three';
import { CM, HOLDS, type Body } from './cat-moves';
import type { Spot, Way } from './ground';
import { clamp, ease } from './sums';

/**
 * A cat that walks: left behind, left in front, right behind, right in front. A paw that is on the floor
 * stays where it is until it is its turn again.
 */

const { stand } = HOLDS;
/** From one step of a paw to its next one, in metres. */
const STRIDE = 46 * CM;
/** The share of it that a paw is in the air. */
const AIR = 0.36;
/** When it is whose turn. The same order as `Body.paws`. */
const TURNS = [0.25, 0.75, 0, 0.5] as const;
const LIFT = [3.6, 3.6, 2.7, 2.7] as const;

interface Paw {
  at: Vector3;
  from: Vector3;
  /** How much of the way through the air it has done. Null while it stands. */
  air: number | null;
}

export class Walk {
  /** How far along the way the middle of the cat is, and how fast it goes. */
  gone = 0;
  speed = 0;
  private beat = -0.02;
  /** How far its head is turned to where the way goes next. */
  private round = 0;
  private paws: Paw[];
  /** Where it stops, if it does so before the end. */
  private end: number;

  constructor(private way: Way, paws: Body['paws'], private floor: (at: Spot) => number) {
    this.paws = paws.map((at) => ({ at: at.clone(), from: at.clone(), air: null }));
    this.end = way.long;
  }

  /** Has it stop soon, within a step. */
  halt(): void {
    this.end = Math.min(this.end, this.gone + 0.12 + this.speed * 0.3);
  }

  /** Where paw `i` belongs when the middle of the cat is at `s`. */
  private rest(i: number, s: number): Vector3 {
    const [x, , z] = stand.paws[i]!;
    const [px, pz] = this.way.at(s + z * CM);
    const turn = this.way.turn(s + z * CM, 0.1);
    const at: Spot = [px + Math.cos(turn) * x * CM, pz - Math.sin(turn) * x * CM];
    return new Vector3(at[0], this.floor(at), at[1]);
  }

  /** True once it stands still on all four paws. */
  get done(): boolean {
    return this.gone >= this.end && this.paws.every((p, i) => p.air === null && p.at.distanceTo(this.rest(i, this.end)) < 1.2 * CM);
  }

  /** The heading it has at the moment. */
  get turn(): number {
    return this.way.turn(this.gone, 0.12);
  }
  get at(): Spot {
    return this.way.at(this.gone);
  }

  /** Walks on for a moment. */
  step(dt: number, pace: number): Body {
    const left = Math.max(0, this.end - this.gone);
    // It gets going, and slows down before it is there.
    const goal = Math.min(pace, 0.1 + left * 1.7);
    this.speed += clamp(goal - this.speed, -2.4 * dt, 1.1 * dt);
    const ds = Math.min(left, this.speed * dt);
    this.gone += ds;
    // The first and the last steps are short ones.
    const stride = STRIDE * (0.42 + 0.58 * ease(clamp(Math.min(this.gone, left + 0.1) / 0.5)) * clamp(0.4 + this.speed));
    const before = this.beat;
    this.beat += ds / stride;
    const standing = this.gone >= this.end;

    let moving = this.paws.filter((p) => p.air !== null).length;
    this.paws.forEach((paw, i) => {
      if (paw.air === null) {
        const turned = Math.floor(this.beat - TURNS[i]!) > Math.floor(before - TURNS[i]!);
        const lost = standing && moving === 0 && paw.at.distanceTo(this.rest(i, this.end)) > 1.2 * CM;
        if (!turned && !lost) return;
        paw.air = 0;
        paw.from.copy(paw.at);
        moving++;
      }
      // At a standstill, time carries it on.
      paw.air = Math.min(1, paw.air + Math.max(ds / (stride * AIR), dt * (standing ? 4.4 : 1.2)));
      // It lands as far ahead as it is going to be left behind.
      const lands = Math.min(this.end, this.gone + stride * ((1 - paw.air) * AIR + (1 - AIR) / 2));
      const to = this.rest(i, lands);
      const t = ease(paw.air);
      paw.at.lerpVectors(paw.from, to, t);
      paw.at.y += Math.sin(Math.PI * paw.air ** 0.85) * LIFT[i]! * CM * clamp(0.35 + this.speed * 1.4);
      if (paw.air === 1) {
        paw.at.copy(to);
        paw.air = null;
      }
    });
    return this.body(dt);
  }

  /** The rest of the cat follows from where its paws are. */
  private body(dt: number): Body {
    const { way, gone, beat } = this;
    const swing = clamp(this.speed * 1.8);
    const wave = (times: number, shift = 0) => Math.sin((beat * times + shift) * Math.PI * 2) * swing;
    const on = (z: number, y: number, x = 0): Vector3 => {
      const [px, pz] = way.at(gone + z * CM);
      const turn = way.turn(gone + z * CM);
      return new Vector3(px + Math.cos(turn) * x * CM, this.floor([px, pz]) + y * CM, pz - Math.sin(turn) * x * CM);
    };
    const hip = on(stand.hip[2], stand.hip[1] - 0.5 * swing + 0.35 * wave(2, 0.1), 0.45 * wave(1));
    const chest = on(stand.chest[2], stand.chest[1] - 0.4 * swing + 0.35 * wave(2, 0.35), -0.3 * wave(1));
    // In a bend the back follows the way, and not the straight line.
    const middle = on(0, 20);
    const across = chest.clone().sub(hip);
    const bow = middle.sub(hip.clone().add(chest).multiplyScalar(0.5));
    const side = (bow.x * across.z - bow.z * across.x) / Math.max(1e-4, Math.hypot(across.x, across.z)) / CM;
    const turn = way.turn(gone + stand.head[2] * CM + 0.1, 0.12);
    const from = Math.atan2(across.x, across.z);
    const ahead = clamp(Math.atan2(Math.sin(turn - from), Math.cos(turn - from)), -0.9, 0.9);
    const round = (this.round += clamp(ahead - this.round, -dt * 4, dt * 4));
    const head = chest.clone().add(new Vector3(Math.sin(from + round * 0.6) * 9.4 * CM, (stand.head[1] - stand.chest[1] + 0.4 * wave(2, 0.6)) * CM, Math.cos(from + round * 0.6) * 9.4 * CM));
    return {
      hip, chest, head,
      arch: stand.arch,
      side,
      look: [from + round, -0.06, 0],
      paws: this.paws.map((p) => p.at.clone()) as Body['paws'],
      bent: this.paws.map((p, i) => (p.air === null || i > 1 ? 0 : Math.sin(Math.PI * p.air) * 0.95)) as Body['bent'],
      tail: { rise: [1.22, 0.55, -1.7], turn: [0.1 * wave(0.5), 0.25 * wave(0.5, -0.12), 0.7 * wave(0.5, -0.25)] },
      eyes: 1,
    };
  }
}
