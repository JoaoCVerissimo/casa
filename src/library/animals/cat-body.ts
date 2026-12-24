import * as THREE from 'three';
import type { Stuff } from '../../casa/material';
import type { Probe } from '../../casa/probe';
import { solid } from '../../casa/shadow';
import { ball, ring } from '../../casa/shapes';
import type { Vec } from '../../casa/plan';
import { made } from '../stuff';
import { ahead, CM, type Body } from './cat-moves';
import { bend, Hide, tip, type Cut } from './limbs';

/** A black cat with a red collar, from the bones outwards. Lengths in its own centimetres, see `CM`. */

const cm = (v: number) => v * CM;
const UPPER = cm(9);
const LOWER = cm(9.6);
const THIGH = cm(9.2);
const SHIN = cm(10);
const TAIL = cm(27);
/** Rods that keep the light away from the floor: the body, the head, four legs and the tail. */
const RODS = 8;

const UP = new THREE.Vector3(0, 1, 0);
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Cat {
  readonly group = new THREE.Group();
  /** For `Made.shade`: it is a bit darker where it stands. */
  readonly shade = { value: Array.from({ length: RODS * 2 + 1 }, () => new THREE.Vector4()) };
  /** The body, four legs and the tail. */
  private hide = new Hide([[34, 18], [15, 10], [15, 10], [17, 10], [17, 10], [20, 8]]);
  private head = new THREE.Group();
  private ears: THREE.Object3D[];
  private lids: THREE.Object3D[];
  private pupils: THREE.Object3D[];
  private collar: THREE.Mesh;
  private tag: THREE.Mesh;
  private eye: Stuff;
  private square = new THREE.Matrix4();

  constructor(lit: Probe) {
    const fur = made({ skin: { colour: '#1d1b1c', grain: 'leather', depth: 0.3, gloss: 0.34 }, lit });
    const body = new THREE.Mesh(this.hide.geometry, fur);
    // It is wherever it is. Nobody has to work out whether it can be seen.
    body.frustumCulled = false;
    this.group.add(body, this.head);

    const { head } = this;
    head.scale.setScalar(CM * 1.1);
    const skull = new Hide([[22, 20]]);
    const cut = (z: number, wide: number, high: number, y: number): Cut => [v(0, y, z), wide, high];
    skull.lay(0, [cut(-3.9, 0, 0, 0.1), cut(-3.3, 2, 1.9, 0.15), cut(-1.8, 3.2, 2.9, 0.25), cut(0.2, 3.7, 3.2, 0.2), cut(2, 3.3, 2.7, 0), cut(3.1, 2.35, 1.95, -0.5), cut(3.8, 1.85, 1.45, -0.9), cut(4.45, 1.25, 0.95, -0.95), cut(4.7, 0, 0, -0.9)], v(1, 0, 0));
    skull.done();
    const bone = new THREE.Mesh(skull.geometry, fur);
    head.add(bone);

    const inner = made({ colour: '#4b322d', lit });
    this.ears = [1, -1].map((s) => {
      const ear = new THREE.Group();
      const outside = new Hide([[8, 12]]);
      outside.lay(0, [[v(0, -1, -0.2), 1.75, 0.9], [v(s * 0.1, 0.8, -0.1), 1.6, 0.72], [v(s * 0.3, 2.6, 0), 0.95, 0.4], [v(s * 0.45, 4, 0.05), 0.16, 0.12]], v(1, 0, 0));
      outside.done();
      const inside = new Hide([[6, 8]]);
      inside.lay(0, [[v(0, -0.4, 0.42), 1.1, 0.4], [v(s * 0.14, 1, 0.42), 0.95, 0.32], [v(s * 0.34, 2.9, 0.32), 0.3, 0.12]], v(1, 0, 0));
      inside.done();
      ear.add(new THREE.Mesh(outside.geometry, fur), new THREE.Mesh(inside.geometry, inner));
      ear.position.set(s * 2.1, 2.2, -0.5);
      ear.rotation.set(0.06, s * 0.36, -s * 0.24);
      head.add(ear);
      return ear;
    });

    // Eyes that are easy to find in the dark.
    this.eye = made({ colour: '#cfc23c', lit, emissive: '#5a5410' });
    const black = made({ colour: '#070606', lit });
    this.lids = [];
    this.pupils = [];
    for (const s of [1, -1]) {
      const eye = new THREE.Group();
      const iris = new THREE.Mesh(ball(1, 14, 10).scale(1.06, 0.92, 0.6), this.eye);
      const pupil = new THREE.Mesh(ball(1, 10, 8).scale(0.24, 0.78, 0.14).translate(0, 0, 0.54), black);
      eye.add(iris, pupil);
      // Right on the face, wherever that turns out to be.
      const [{ point, face }] = new THREE.Raycaster(v(s * 1.62, 0.72, 9), v(0, 0, -1)).intersectObject(bone) as [THREE.Intersection];
      const out = face!.normal.clone().lerp(v(0, 0, 1), 0.4).normalize();
      eye.position.copy(point).addScaledVector(out, -0.2);
      eye.quaternion.setFromUnitVectors(v(0, 0, 1), out);
      head.add(eye);
      this.lids.push(eye);
      this.pupils.push(pupil);
    }
    const nose = new THREE.Mesh(ball(0.5, 8, 6).scale(1, 0.7, 0.6).translate(0, -0.5, 4.5), made({ colour: '#3a2524', lit }));
    head.add(nose);

    this.collar = new THREE.Mesh(ring(cm(3.3), cm(0.42), 26, 8).scale(1, 1.08, 1), made({ skin: { colour: '#8f1f1c', grain: 'leather', depth: 0.2, gloss: 0.4 }, lit }));
    this.tag = new THREE.Mesh(ball(cm(0.85), 12, 10), made({ skin: 'brass', lit }));
    this.group.add(this.collar, this.tag);
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) solid(o);
    });
  }

  /** Where its head is. */
  get face(): THREE.Vector3 {
    return this.head.position;
  }

  /** Wide in the dark, and a slit in the sun: from 0 to 1. */
  set dark(share: number) {
    for (const p of this.pupils) p.scale.x = 0.8 + share * 2.1;
    this.eye.emissive.setRGB(0.1, 0.088, 0.006).multiplyScalar(0.8 + share * 1.6);
  }

  /** `flick` turns the ears a little, left and right. */
  wear({ hip, chest, arch, side, head, look, paws, bent, tail, eyes }: Body, flick: readonly [number, number] = [0, 0]): void {
    const spine = chest.clone().sub(hip).normalize();
    // To its left. A cat never stands on its nose, so this always works out.
    const left = v().crossVectors(UP, spine).normalize();
    const up = v().crossVectors(spine, left);
    const front = v().crossVectors(left, UP);
    const on = (from: THREE.Vector3, along: number, high: number, out = 0) => from.clone().addScaledVector(spine, cm(along)).addScaledVector(up, cm(high)).addScaledVector(left, cm(out));

    const [turn, nod, tipped] = look;
    const gaze = new THREE.Quaternion().setFromEuler(new THREE.Euler(-nod, turn, tipped, 'YXZ'));
    const way = v(0, 0, 1).applyQuaternion(gaze);
    const nape = head.clone().addScaledVector(way, cm(-2.2)).addScaledVector(v(0, 1, 0).applyQuaternion(gaze), cm(-0.8));
    const throat = chest.clone().lerp(nape, 0.52).addScaledVector(up, cm(0.7));

    const rump = on(hip, -5.4, 1.2);
    const middle = (t: number, high: number) => hip.clone().lerp(chest, t).addScaledVector(up, cm(high)).addScaledVector(left, cm(side * 4 * t * (1 - t)));
    this.hide.lay(0, [
      [on(hip, -6.3, 0.9), 0, 0], [rump, cm(2.6), cm(2.9)], [on(hip, -3, 0.7), cm(4.5), cm(4.9)], [on(hip, 1.4, 0.2, side * 0.2), cm(5), cm(5.5)],
      [middle(0.36, 0.2 + arch), cm(4.7), cm(5.2)], [middle(0.68, -0.4 + arch * 0.7), cm(5.3), cm(6.4)], [on(chest, 1, -0.1), cm(4.8), cm(6)],
      [throat, cm(3.55), cm(4.1)], [nape, cm(2.9), cm(3)], [head, cm(2), cm(2)],
    ], left);

    // Legs: in front the elbows point back, and behind the knees point ahead.
    paws.forEach((paw, i) => {
      const s = i % 2 ? -1 : 1;
      const b = bent[i]!;
      const toes = v();
      if (i < 2) {
        const shoulder = on(chest, 0.2, 1.4, s * 3.3);
        const deep = on(chest, 0.6, -0.8, s * 3.2);
        // The hand stands nearly upright, or hangs down behind the wrist.
        const wrist = paw.clone().addScaledVector(UP, cm(3.4 - 0.6 * b)).addScaledVector(front, cm(-0.7 + 1.6 * b));
        const elbow = bend(deep, wrist, UPPER, LOWER, front.clone().multiplyScalar(-1).addScaledVector(left, s * 0.12).addScaledVector(UP, -0.25));
        elbow.y = Math.max(elbow.y, paw.y + cm(1.5));
        toes.copy(front).addScaledVector(UP, -1.5 * b).normalize();
        const ball_ = paw.clone().addScaledVector(UP, cm(1.15)).addScaledVector(front, cm(0.6));
        this.hide.lay(1 + i, [
          [shoulder, cm(1.6), cm(2.4)], [deep.clone().lerp(elbow, 0.35), cm(2.4), cm(3.3)], [elbow, cm(1.65), cm(2.05)], [elbow.clone().lerp(wrist, 0.5), cm(1.45), cm(1.6)],
          [wrist, cm(1.22), cm(1.3)], [ball_, cm(1.6), cm(1.15)], ...tip(ball_, toes, cm(1.55), cm(1.05), cm(1.5)).reverse(),
        ], left);
      } else {
        const joint = on(hip, 0.4, 0, s * 3.2);
        // The heel: behind the toes when the foot is ahead, and above them when it is left behind. On the floor when it lies flat.
        const lag = THREE.MathUtils.clamp(paw.clone().sub(hip).dot(front) / CM, -9, 7);
        const back = (2.9 + lag * 0.26) * (1 - b) + 6 * b;
        const heel = paw.clone().addScaledVector(UP, cm(Math.sqrt(Math.max(0.2, 6.6 ** 2 - back ** 2)) * (1 - b) + 1.3 * b)).addScaledVector(front, cm(-back));
        const knee = bend(joint, heel, THIGH, SHIN, front.clone().addScaledVector(left, s * (0.16 + 0.4 * b)).addScaledVector(UP, 0.25 + b * 0.5));
        const ball_ = paw.clone().addScaledVector(UP, cm(1.1)).addScaledVector(front, cm(0.3));
        this.hide.lay(1 + i, [
          [joint.clone().addScaledVector(up, cm(2)).addScaledVector(left, s * cm(-0.6)), cm(2.2), cm(3)], [joint.clone().lerp(knee, 0.3), cm(3.1), cm(4.7)], [knee, cm(2.2), cm(2.7)], [knee.clone().lerp(heel, 0.45), cm(1.6), cm(1.9)],
          [heel, cm(1.1), cm(1.25)], [heel.clone().lerp(ball_, 0.55), cm(1.15), cm(1.1)], [ball_, cm(1.55), cm(1.1)], ...tip(ball_, front, cm(1.5), cm(1), cm(1.9)).reverse(),
        ], left);
      }
    });

    // The tail starts out where the back ends, and then goes its own way.
    const links: Cut[] = [];
    const end = rump.clone().addScaledVector(up, cm(1));
    const behind = front.clone().multiplyScalar(-1);
    const floor = Math.min(...paws.map((p) => p.y)) + cm(1);
    const many = 11;
    for (let i = 0; i <= many; i++) {
      const t = i / many;
      const r = cm(1.45 - 0.55 * t) * (i === many ? 0 : i === many - 1 ? 0.92 : 1);
      links.push([end.clone(), r, r]);
      const rise = tail.rise[0] + tail.rise[1] * t + tail.rise[2] * t * t;
      const around = tail.turn[0] + tail.turn[1] * t + tail.turn[2] * t * t;
      const step = behind.clone().multiplyScalar(Math.cos(around)).addScaledVector(left, Math.sin(around)).multiplyScalar(Math.cos(rise)).addScaledVector(UP, Math.sin(rise));
      end.addScaledVector(step, TAIL / many);
      end.y = Math.max(end.y, floor);
    }
    this.hide.lay(5, links, left);
    this.hide.done();

    this.head.position.copy(head);
    this.head.quaternion.copy(gaze);
    this.ears.forEach((ear, i) => (ear.rotation.y = (i ? -1 : 1) * (0.36 + flick[i]!)));
    for (const eye of this.lids) {
      eye.scale.y = Math.max(0.06, eyes);
      // A black cat with its eyes closed is simply black.
      eye.visible = eyes > 0.07;
    }

    // The collar sits where the neck is, square to it.
    const neck = nape.clone().sub(throat);
    this.collar.position.copy(throat).addScaledVector(neck, 0.42);
    neck.normalize();
    this.collar.quaternion.setFromRotationMatrix(this.square.makeBasis(left, v().crossVectors(neck, left), neck));
    const below = front.clone().addScaledVector(UP, -0.7).addScaledVector(neck, -front.clone().addScaledVector(UP, -0.7).dot(neck)).normalize();
    this.tag.position.copy(this.collar.position).addScaledVector(below, cm(4.2)).addScaledVector(UP, cm(-0.5));

    const { value } = this.shade;
    const rod = (k: number, a: THREE.Vector3, b: THREE.Vector3, r: number) => {
      value[k * 2]!.set(a.x, a.y, a.z, cm(r));
      value[k * 2 + 1]!.set(b.x, b.y, b.z, a.distanceTo(b));
    };
    rod(0, hip, chest, 5.2);
    rod(1, throat, head, 3.4);
    paws.forEach((paw, i) => rod(2 + i, paw.clone().addScaledVector(UP, cm(1.2)), i < 2 ? on(chest, 0, -4, (i % 2 ? -1 : 1) * 3) : on(hip, 0, -3, (i % 2 ? -1 : 1) * 3.4), 1.7));
    rod(6, links[1]![0], links[5]![0], 1.3);
    rod(7, links[5]![0], links[many - 1]![0], 1.1);
    const middle_ = hip.clone().lerp(chest, 0.5);
    value[RODS * 2]!.set(middle_.x, middle_.y, middle_.z, cm(62));
  }

  /** The box around all of it. */
  bounds(into: THREE.Box3): THREE.Box3 {
    this.hide.bounds(into);
    const { x, y, z } = this.head.position;
    const r = cm(7.5);
    into.min.set(Math.min(into.min.x, x - r), Math.min(into.min.y, y - r), Math.min(into.min.z, z - r));
    into.max.set(Math.max(into.max.x, x + r), Math.max(into.max.y, y + r), Math.max(into.max.z, z + r));
    return into;
  }
}

/** Where to look from `from` to see `to`: how far to turn, and how far up. */
export function towards(from: THREE.Vector3, to: THREE.Vector3): [turn: number, up: number] {
  const w = to.clone().sub(from);
  return [Math.atan2(w.x, w.z), Math.atan2(w.y, Math.hypot(w.x, w.z))];
}
export { ahead };
export type { Vec };
