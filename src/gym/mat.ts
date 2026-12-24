import * as THREE from 'three';
import type { Vec } from '../casa/plan';
import type { Pose } from '../casa/pose';
import { Coach, type Task } from './coach/coach';
import { MAT } from './plan';
import { made, probe } from './stuff';

const RAD = Math.PI / 180;
/** Nothing stands closer to the middle of the mat than this, so the camera can go all the way around it. */
const FAR = 4.1;
const NEAR = 2.5;
const LENS = 0.36;

/** The part of the window that belongs to the coach, in pixels. */
export interface Free {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How the camera looks at the coach: from where, at what, and how much of it. Angles in degrees. */
interface Look {
  turn: number;
  nod: number;
  at: THREE.Vector3;
  /** How wide and high it is, from there, and how deep. */
  size: THREE.Vector3;
}

/** The light on the mat, a bit clearer than it really is: more of it from above, and less from below. In the order of `SIDES`. */
const lit = () => probe('coach').map((side, i) => side.map((v) => v * [1.18, 1.18, 0.72, 1.5, 1.1, 1.22][i]!));

/** The mat with the coach on it, and the camera that goes around. */
export class Mat {
  readonly coach = new Coach(made, lit(), [MAT.x, MAT.high, MAT.z]);
  private look: Look = { turn: 0, nod: 8, at: new THREE.Vector3(0, 0.95, 0), size: new THREE.Vector3(1, 1.9, 0.6) };
  private goal: Look = { ...this.look, at: this.look.at.clone(), size: this.look.size.clone() };
  /** A slow sway, which shows that there is a back to everything. */
  private sway = 0;
  swaying = true;

  /** Shows an exercise, and walks to where it is best looked at from. */
  show(task: Task, at?: number): void {
    this.coach.give(task, at);
    this.swaying = true;
    this.aim();
  }

  /** Goes to where the exercise is best looked at from, the short way around. */
  aim(): void {
    const move = this.coach.doing;
    const { low, high } = this.coach.extent();
    const { goal, look } = this;
    const from = this.coach.mirrored ? -move.from : move.from;
    goal.turn = look.turn + THREE.MathUtils.euclideanModulo(from - look.turn + 180, 360) - 180;
    goal.nod = move.above ?? 8;
    goal.at.set((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2);
    const [wide, up, deep] = low.map((v, i) => high[i]! - v) as Vec;
    const [s, c] = [Math.abs(Math.sin(from * RAD)), Math.abs(Math.cos(from * RAD))];
    goal.size.set(wide * c + deep * s, up, wide * s + deep * c);
  }

  /** Turns the coach around by hand. */
  drag(turn: number, nod: number): void {
    this.goal.turn += turn;
    this.goal.nod = Math.min(62, Math.max(-3, this.goal.nod + nod));
  }

  get turned(): number {
    return THREE.MathUtils.euclideanModulo(Math.round(this.goal.turn), 360);
  }

  /** Follows whatever is wanted. True while it does. */
  update(dt: number, quick = false): boolean {
    const { look, goal } = this;
    const k = quick ? 1 : 1 - Math.exp(-dt * 4.2);
    const off = Math.abs(goal.turn - look.turn) + Math.abs(goal.nod - look.nod) + look.at.distanceTo(goal.at) * 60 + look.size.distanceTo(goal.size) * 60;
    if (this.swaying) this.sway += dt;
    if (off < 0.02) return false;
    look.turn += (goal.turn - look.turn) * k;
    look.nod += (goal.nod - look.nod) * k;
    look.at.lerp(goal.at, k);
    look.size.lerp(goal.size, k);
    return true;
  }

  /** Where to stand, so that all of it fits into `free`. */
  pose(width: number, height: number, free: Free): Pose {
    const { turn, nod, at, size } = this.look;
    const [a, b] = [(turn + Math.sin(this.sway * 0.32) * 7) * RAD, nod * RAD];
    // As it looks from above, everything is a bit less high, and what is behind it a bit higher up.
    const high = size.y * Math.cos(b) + size.z * Math.abs(Math.sin(b));
    const deep = Math.min(0.55, size.z / 2);
    const [w, h] = [free.w * 0.86, free.h * 0.82];
    let focal = height / 2 / LENS;
    let away = Math.max((focal * size.x) / w, (focal * high) / h) + deep;
    if (away > FAR) {
      focal *= (FAR - deep) / (away - deep);
      away = FAR;
    } else if (away < NEAR) {
      focal *= (NEAR - deep) / (away - deep);
      away = NEAR;
    }
    const turnTo = new THREE.Quaternion().setFromEuler(new THREE.Euler(-b, a, 0, 'YXZ'));
    const middle = new THREE.Vector3(MAT.x, MAT.high, MAT.z).add(at);
    const eye = new THREE.Vector3(0, 0, away).applyQuaternion(turnTo).add(middle);
    // Looking up from below the floor shows nothing.
    eye.y = Math.max(0.12, eye.y);
    return { at: eye, turn: turnTo, lens: height / 2 / focal, shift: [((free.x + free.w / 2) / width) * 2 - 1, 1 - ((free.y + free.h / 2) / height) * 2], exposure: 1 };
  }

  /** All that looks different when the coach moves: the mat, everything on it, and the floor around the coach, which is a bit darker. */
  around(into: THREE.Box3): THREE.Box3 {
    const { x, y, z, w } = this.coach.figure.shade.value.at(-1)!;
    const far = Math.sqrt(Math.max(0, w * w - y * y));
    into.min.set(MAT.x - MAT.half, 0, MAT.z - MAT.half);
    into.max.set(MAT.x + MAT.half, 2.4, MAT.z + MAT.half);
    return into.expandByPoint(new THREE.Vector3(x - far, 0, z - far)).expandByPoint(new THREE.Vector3(x + far, 0, z + far));
  }

  /** What there is to touch: a box around somebody who stands there. */
  get handle(): THREE.Box3 {
    const middle = new THREE.Vector3(MAT.x, MAT.high + 0.9, MAT.z);
    return new THREE.Box3().setFromCenterAndSize(middle, new THREE.Vector3(0.8, 1.8, 0));
  }
}
