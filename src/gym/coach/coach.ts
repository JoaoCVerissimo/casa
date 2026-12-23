import * as THREE from 'three';
import type { Make } from '../../casa/material';
import type { Vec } from '../../casa/plan';
import { BULK, mix, mirrored, moved, PARTS, pointOn, solve, type Body, type Muscle } from './body';
import { Figure } from './figure';
import { extentOf, lengthOf, poseAt, type Extent, type Move } from './move';
import { Things } from './things';

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** What the coach is asked to do. */
export interface Task {
  move: Move;
  /** The muscles that turn red. */
  work?: Partial<Record<Muscle, number>>;
  /** The other way round. */
  mirrored?: boolean;
}

/** Whoever stands on the mat: knows what to do, and gets from one exercise to the next. */
export class Coach {
  readonly figure: Figure;
  private things: Things;
  private task!: Task;
  /** How far into the exercise it is, in seconds. */
  private time = 0;
  /** Where it came from, and how much of the way from there is done. */
  private from: Body | null = null;
  private share = 1;
  private long = 0.8;
  playing = false;
  /** Slower or faster than usual. */
  speed = 1;

  constructor(made: Make, lit: number[][], where: Vec) {
    this.figure = new Figure(made, lit, new THREE.Vector3(...where));
    this.things = new Things(made, lit, this.figure.shade, this.figure.group);
  }

  /** Does something else from now on. `at` is where in the exercise it begins. */
  give(task: Task, at = 0): void {
    const first = !this.task;
    const lies = (body: Body) => new THREE.Vector3(0, 1, 0).applyQuaternion(body.belly.turn).y;
    this.from = first ? null : this.figure.body;
    this.task = task;
    this.time = at;
    this.share = first ? 1 : 0;
    // Getting up from the floor takes longer than lifting an arm.
    if (this.from) this.long = 0.55 + 0.6 * Math.min(1, Math.abs(lies(this.from) - lies(this.now())));
    this.things.show(task.move.props);
    this.figure.paint(task.work ?? {});
    if (first) this.put();
  }

  get doing(): Move {
    return this.task.move;
  }

  get mirrored(): boolean {
    return !!this.task.mirrored;
  }

  private now(): Body {
    const { move, mirrored: other } = this.task;
    const pose = poseAt(move, this.time);
    return solve(other ? mirrored(pose) : pose);
  }

  private put(): void {
    let body = this.now();
    if (this.from && this.share < 1) {
      body = mix(this.from, body, ease(this.share));
      // On the way from one to the other nobody sinks into the floor.
      let low = 0;
      for (const part of PARTS) for (const [x, y, z, r] of BULK[part]) low = Math.min(low, pointOn(body[part], x, y, z).y - r);
      if (low < -0.004) body = moved(body, 0, [0, -low - 0.004, 0]);
    }
    this.figure.put(body);
    this.things.put(body, !!this.task.mirrored);
    this.figure.spare(this.things.rods());
  }

  /** True while it moves, and `still` when all that changes is a colour. */
  update(dt: number): { busy: boolean; moved: boolean } {
    const painted = this.figure.update(dt);
    const things = this.things.update(dt);
    const going = this.share < 1;
    if (going) this.share = Math.min(1, this.share + dt / this.long);
    // The exercise begins once it is there.
    const plays = this.playing && this.task.move.steps.length > 1;
    if (plays && this.share > 0.86) this.time += dt * this.speed;
    const moves = going || plays || things;
    if (moves) this.put();
    return { busy: moves || painted, moved: moves };
  }

  /** How much room all of it takes, once it is there. */
  extent(): Extent {
    const { low, high } = roomFor(this.task.move);
    if (!this.task.mirrored) return { low, high };
    return { low: [-high[0], low[1], low[2]], high: [-low[0], high[1], high[2]] };
  }

  /** How often it has done it by now. */
  get times(): number {
    return Math.floor(this.time / Math.max(0.1, lengthOf(this.task.move)));
  }
}

const rooms = new WeakMap<Move, Extent>();
/** The same as `extentOf`, worked out once. */
export function roomFor(move: Move): Extent {
  let it = rooms.get(move);
  if (!it) rooms.set(move, (it = extentOf(move)));
  return it;
}
