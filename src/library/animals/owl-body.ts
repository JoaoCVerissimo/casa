import * as THREE from 'three';
import type { Vec } from '../../casa/plan';
import type { Probe } from '../../casa/probe';
import { ball } from '../../casa/shapes';
import { made } from '../stuff';
import { CM } from './cat-moves';
import { Hide, tip, type Cut } from './limbs';
import { clamp, ease, mix } from './sums';

/** A barn owl: a white heart for a face, and a back like old gold. Lengths in its own centimetres, see `CM`. */

const cm = (v: number) => v * CM;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);

/** How high the middle of it is above its feet when it sits. */
export const SITS = cm(11.4);

/** How an owl holds itself at one moment, in the room. */
export interface Owl {
  /** The middle of its body, and what is under its feet. `held` is 1 as long as they hold on to that. */
  middle: THREE.Vector3;
  feet: THREE.Vector3;
  held: number;
  /** Which way it is turned: 0 looks at the visitor. */
  turn: number;
  /** 0 is upright, and 1 is flat, the way it flies. Below 0 it leans back. */
  lean: number;
  /** Tipped to its left, in a bend. */
  bank: number;
  /** The wings: folded at 0, open at 1. Then how far up they are, and how much the front edge points up. */
  spread: number;
  beat: number;
  twist: number;
  /** The feathers of the tail, from closed to open. */
  fan: number;
  /** All feathers up. It makes an owl rounder. */
  fluff: number;
  /** Where its head points, which has little to do with the rest: turned from the south to the east, up, and tipped to its left. */
  look: Vec;
  /** How far it moves its head to the left, up and ahead, to find out how far away something is. In centimetres. */
  neck: Vec;
  eyes: number;
}

const GOLD = new THREE.Color('#b28748');
const DUSK = new THREE.Color('#786a5c');
const CREAM = new THREE.Color('#efe5d2');
const RUST = new THREE.Color('#9a6430');

/** Paints a geometry corner by corner. */
function painted(g: THREE.BufferGeometry, colour: (x: number, y: number, z: number, i: number) => THREE.Color): THREE.BufferGeometry {
  const { position } = g.attributes;
  const out = new Float32Array(position!.count * 3);
  for (let i = 0; i < position!.count; i++) colour(position!.getX(i), position!.getY(i), position!.getZ(i), i).toArray(out, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

/** Flat feathers, golden on top and white underneath, all in one geometry. */
class Feathers {
  readonly geometry = new THREE.BufferGeometry();
  /** How far along, and how wide it is there. */
  private static readonly SHAPE = [[0, 0.5], [0.3, 0.86], [0.62, 1], [0.85, 0.88], [0.96, 0.5], [1, 0.06]] as const;
  private spots: Float32Array;
  private ways: Float32Array;

  constructor(many: number, bars: number) {
    const rows = Feathers.SHAPE.length;
    const each = rows * 4;
    this.spots = new Float32Array(many * each * 3);
    this.ways = new Float32Array(many * each * 3);
    const colours = new Float32Array(many * each * 3);
    const index: number[] = [];
    const paint = new THREE.Color();
    for (let k = 0; k < many; k++) {
      Feathers.SHAPE.forEach(([t], j) => {
        const c = (k * rows + j) * 4;
        // A dark band every now and then, and darker tips.
        paint.copy(GOLD).lerp(DUSK, j % bars === 1 ? 0.55 : t > 0.9 ? 0.4 : 0.08 + 0.12 * ((k * 7) % 3));
        for (const i of [0, 1]) paint.toArray(colours, (c + i) * 3);
        paint.copy(CREAM).lerp(DUSK, j % bars === 1 ? 0.16 : 0);
        for (const i of [2, 3]) paint.toArray(colours, (c + i) * 3);
        if (!j) return;
        const b = c - 4;
        index.push(b, c, b + 1, b + 1, c, c + 1, b + 2, b + 3, c + 2, b + 3, c + 3, c + 2);
      });
    }
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.spots, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.ways, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    this.geometry.setIndex(index);
  }

  /** `way` is where it points, `top` is the side that is golden, and `droop` how much the tip hangs down. */
  lay(k: number, root: THREE.Vector3, way: THREE.Vector3, top: THREE.Vector3, long: number, wide: number, droop: number): void {
    const { spots, ways } = this;
    const across = v().crossVectors(top, way);
    const p = v();
    Feathers.SHAPE.forEach(([t, w], j) => {
      const at = (k * Feathers.SHAPE.length + j) * 12;
      p.copy(root).addScaledVector(way, long * t).addScaledVector(top, -droop * long * t * t);
      for (let i = 0; i < 4; i++) {
        const side = (i % 2 ? 1 : -1) * wide * w;
        const face = i < 2 ? 1 : -1;
        // Two thin sheets, so that no light gets through.
        spots[at + i * 3] = p.x + across.x * side + top.x * face * 0.0006;
        spots[at + i * 3 + 1] = p.y + across.y * side + top.y * face * 0.0006;
        spots[at + i * 3 + 2] = p.z + across.z * side + top.z * face * 0.0006;
        ways[at + i * 3] = top.x * face + across.x * (i % 2 ? 0.2 : -0.2);
        ways[at + i * 3 + 1] = top.y * face + across.y * (i % 2 ? 0.2 : -0.2);
        ways[at + i * 3 + 2] = top.z * face + across.z * (i % 2 ? 0.2 : -0.2);
      }
    });
  }

  done(): void {
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.normal!.needsUpdate = true;
  }

  bounds(box: THREE.Box3): void {
    const { spots } = this;
    for (let k = 0; k < spots.length; k += 3) box.expandByPoint(v(spots[k]!, spots[k + 1]!, spots[k + 2]!));
  }
}

const [ARM, FOREARM, HAND] = [7.5, 10, 5.5];
/** Rings along the body and along an arm, and corners around them. */
const BODY = [22, 20] as const;
const LIMB = [24, 12] as const;
const INNER = 8;
const OUTER = 9;
const TAIL = 7;

/** The outline of a heart, as wide as 2, with its tip at the bottom. */
const heart = (a: number): [number, number] => {
  const s = Math.sin(a);
  return [s ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
};

export class OwlBody {
  readonly group = new THREE.Group();
  /** The body, two arms, and two legs. */
  private hide = new Hide([[BODY[0], BODY[1]], [LIMB[0], LIMB[1]], [LIMB[0], LIMB[1]], [7, 8], [7, 8]]);
  private wings = new Feathers((INNER + OUTER) * 2, 2);
  private tail = new Feathers(TAIL, 2);
  private head = new THREE.Group();
  private lids: THREE.Object3D[] = [];
  private toes: THREE.Mesh[] = [];

  constructor(lit: Probe) {
    const feathers = made({ colour: '#ffffff', lit, more: { vertexColors: true } });
    const [rows, sides] = BODY;
    painted(this.hide.geometry, (_x, _y, _z, i) => {
      const c = new THREE.Color();
      if (i < rows * sides) {
        // Its back is golden and its belly white, with small dots on it.
        const [j, k] = [Math.floor(i / sides), i % sides];
        const back = Math.sin((k / sides) * Math.PI * 2);
        c.copy(CREAM).lerp(GOLD, clamp((back + 0.42) * 2.4));
        if (back > 0.2 && (j * 3 + k) % 4 === 0) c.lerp(DUSK, 0.42);
        if (back < -0.1 && (j * 5 + k * 3) % 11 === 0) c.lerp(DUSK, 0.16);
        return c;
      }
      const arms = i - rows * sides;
      if (arms < 2 * LIMB[0] * LIMB[1]) {
        // Around the arm, half of it is on top.
        const top = Math.cos(((arms % LIMB[1]) / LIMB[1]) * Math.PI * 2);
        c.copy(CREAM).lerp(GOLD, clamp(top * 3 + 1.6));
        if (top > 0.2 && (arms * 7) % 5 === 0) c.lerp(DUSK, 0.45);
        return c;
      }
      return c.copy(CREAM);
    });
    const body = new THREE.Mesh(this.hide.geometry, feathers);
    body.frustumCulled = false;
    const wings = new THREE.Mesh(this.wings.geometry, feathers);
    wings.frustumCulled = false;
    const tail = new THREE.Mesh(this.tail.geometry, feathers);
    tail.frustumCulled = false;
    this.group.add(body, wings, tail, this.head);

    const { head } = this;
    head.scale.setScalar(CM);
    const [W, H, D] = [6, 5.7, 5.2];
    const paint = new THREE.Color();
    head.add(new THREE.Mesh(painted(ball(1, 26, 20).scale(W, H, D), (_x, y, z) => paint.copy(CREAM).lerp(GOLD, clamp((-z + y * 0.35 + 3.2) * 0.4)).lerp(DUSK, y > 2.6 && z < 2.5 ? 0.16 : 0)), feathers));

    // Its face: a shallow heart, with a ridge from between the eyes down to the beak, and a rim around it.
    const [RINGS, AROUND] = [7, 48];
    const spots: number[] = [];
    const colours: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= RINGS; j++) {
      const f = j / RINGS;
      for (let i = 0; i < AROUND; i++) {
        const [hx, hy] = heart((i / AROUND) * Math.PI * 2);
        const [x, y] = [hx * f * 5.05, (hy + 0.1) * f * 4.75 + 0.35];
        const ridge = Math.exp(-((x / 0.75) ** 2)) * clamp((3 - y) / 3) * 0.75;
        spots.push(x, y, 3.05 + 1.95 * (1 - f * f) ** 0.8 + ridge + (j === RINGS ? 0.1 : j === RINGS - 1 ? 0.55 : 0));
        const eye = Math.exp(-(((Math.abs(x) - 1.25) / 0.7) ** 2) - ((y + 0.35) / 0.8) ** 2);
        paint.set('#f7f1e6').lerp(RUST, j === RINGS ? 0.95 : j === RINGS - 1 ? 0.5 : eye * 0.42).toArray(colours, colours.length);
        if (j === RINGS) continue;
        const [a, b] = [j * AROUND + i, j * AROUND + ((i + 1) % AROUND)];
        index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
      }
    }
    const face = new THREE.BufferGeometry();
    face.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    face.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    face.setIndex(index);
    face.computeVertexNormals();
    // Whichever way the heart is drawn, its front is where it looks.
    if (face.attributes.normal!.getZ(AROUND) < 0) {
      face.setIndex(index.map((_, i) => index[i - (i % 3) + [0, 2, 1][i % 3]!]!));
      face.computeVertexNormals();
    }
    head.add(new THREE.Mesh(face, feathers));

    const black = made({ skin: { colour: '#0c0908', grain: 'leather', depth: 0, gloss: 0.9 }, lit });
    for (const s of [1, -1]) {
      const eye = new THREE.Mesh(ball(1, 16, 12).scale(1.02, 1.12, 0.6), black);
      eye.position.set(s * 2.05, 0.75, 4.5);
      eye.rotation.set(0, s * 0.34, s * 0.22);
      head.add(eye);
      this.lids.push(eye);
    }
    const beak = new Hide([[8, 10]]);
    beak.lay(0, [[v(0, 0.3, 4.7), 0.5, 0.45], [v(0, -0.7, 5.6), 0.62, 0.6], [v(0, -1.7, 5.8), 0.42, 0.42], [v(0, -2.5, 5.35), 0, 0]], v(1, 0, 0));
    beak.done();
    head.add(new THREE.Mesh(beak.geometry, made({ colour: '#d8bfa4', lit })));

    const skin = made({ colour: '#a08a7a', lit });
    for (const _ of [1, -1]) {
      const foot = new THREE.Mesh(ball(cm(1), 10, 8).scale(1.5, 0.6, 1.9), skin);
      this.toes.push(foot);
      this.group.add(foot);
    }
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
  }

  /** Where its head is. */
  get face(): THREE.Vector3 {
    return this.head.position;
  }

  wear({ middle, feet, held, turn, lean, bank, spread, beat, twist, fan, fluff, look, neck, eyes }: Owl): void {
    // Its own way ahead, to its left, and up. Then the same along its back.
    const ahead = v(Math.sin(turn), 0, Math.cos(turn));
    const left = v(Math.cos(turn), 0, -Math.sin(turn));
    const pitch = mix(1.28, 0.14, lean);
    const spine = ahead.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(UP, Math.sin(pitch));
    const tilt = new THREE.Quaternion().setFromAxisAngle(spine, -bank);
    left.applyQuaternion(tilt);
    const back = v().crossVectors(spine, left);
    const on = (s: number, d = 0, l = 0) => middle.clone().addScaledVector(spine, cm(s)).addScaledVector(back, cm(d)).addScaledVector(left, cm(l));
    const round = 1 + fluff * 0.16;

    // When it flies the neck gets longer. When it sits there is none.
    const face = on(mix(12.4, 13.6, lean), mix(-0.6, 1.2, lean)).addScaledVector(left, cm(neck[0])).addScaledVector(UP, cm(neck[1])).addScaledVector(ahead, cm(neck[2]));
    this.hide.lay(0, [
      [on(-12.4), 0, 0], [on(-11.4), cm(1.5), cm(1.1)], [on(-8), cm(3.5 * round), cm(3.1 * round)], [on(-3, -0.3), cm(5.4 * round), cm(5.1 * round)],
      [on(3, -0.4), cm(6.3 * round), cm(5.9 * round)], [on(7.6, -0.2), cm(5.6), cm(5.2)], [on(10.6), cm(4.3), cm(4.1)], [face, cm(2.4), cm(2.4)],
    ], left);

    for (const s of [1, -1] as const) this.wing(s, on, spine, left, back, spread, beat, twist, round);

    // Legs hold on, or are tucked in below the tail.
    [1, -1].forEach((s, i) => {
      const hip = on(-5.4, -2, s * 2.1);
      const grip = feet.clone().addScaledVector(left, cm(s * 2.1)).addScaledVector(UP, cm(0.5));
      const foot = on(-12, -2.6, s * 1.7).lerp(grip, held);
      const knee = hip.clone().lerp(foot, 0.5).addScaledVector(ahead, cm(1.1 * held));
      this.hide.lay(3 + i, [[hip, cm(1.7), cm(1.9)], [knee, cm(1.1), cm(1.2)], [foot.clone().lerp(knee, 0.12), cm(0.75), cm(0.75)], [foot, 0, 0]], left);
      const toes = this.toes[i]!;
      toes.position.copy(foot);
      toes.rotation.set(0, turn, 0);
      toes.scale.setScalar(mix(0.7, 1, held));
    });
    this.hide.done();

    for (let i = 0; i < TAIL; i++) {
      const t = i / (TAIL - 1) * 2 - 1;
      const way = spine.clone().multiplyScalar(-1).addScaledVector(left, t * mix(0.07, 0.62, fan)).addScaledVector(back, -0.12 * (1 - lean)).normalize();
      const top = back.clone().addScaledVector(way, -back.dot(way)).normalize();
      this.tail.lay(i, on(-9.4, 1 + 0.1 * (1 - Math.abs(t)), t * 1.2), way, top, cm(12.5 - 1.4 * t * t), cm(1.75), 0.03);
    }
    this.tail.done();

    this.head.position.copy(face);
    const [yaw, nod, tipped] = look;
    this.head.quaternion.setFromEuler(new THREE.Euler(-nod, yaw, tipped, 'YXZ'));
    for (const eye of this.lids) eye.scale.y = Math.max(0.08, eyes);
  }

  /** One wing: an arm that folds like a Z, and the feathers on it. */
  private wing(s: 1 | -1, on: (s: number, d?: number, l?: number) => THREE.Vector3, spine: THREE.Vector3, left: THREE.Vector3, back: THREE.Vector3, spread: number, beat: number, twist: number, round: number): void {
    const k = ease(clamp(spread));
    const out = left.clone().multiplyScalar(s);
    // Folded, it lies against the side. Open, it goes up and down from the shoulder.
    const up = mix(-1.12, beat, k);
    const u = out.clone().multiplyScalar(Math.cos(up)).addScaledVector(back, Math.sin(up));
    const f = spine.clone().addScaledVector(out, mix(0.21, 0, k)).addScaledVector(back, mix(-0.05, 0, k));
    f.addScaledVector(u, -f.dot(u)).normalize();
    const n = v().crossVectors(f, u).multiplyScalar(s);
    if (k > 0 && twist) {
      f.multiplyScalar(Math.cos(twist * k)).addScaledVector(n, Math.sin(twist * k));
      n.crossVectors(f, u).multiplyScalar(s);
    }
    const shoulder = on(mix(6, 6.8, k), mix(1.5, 1.8, k), s * mix(5.35 * round, 4.2, k));
    // It wraps itself around the body, and bends up a little at the end when it carries it.
    const curve = mix(0.085, -0.0022, k);
    const at = (a: number, b: number, h = 0) => shoulder.clone().addScaledVector(u, cm(a)).addScaledVector(f, cm(b)).addScaledVector(n, cm(h - curve * a * a));
    const [arm, fore, hand] = [mix(-1.76, -0.42, k), mix(1.36, 0.34, k), mix(-1.62, -0.2, k)];
    const elbow: [number, number] = [ARM * Math.cos(arm), ARM * Math.sin(arm)];
    const wrist: [number, number] = [elbow[0] + FOREARM * Math.cos(fore), elbow[1] + FOREARM * Math.sin(fore)];
    const end: [number, number] = [wrist[0] + HAND * Math.cos(hand), wrist[1] + HAND * Math.sin(hand)];
    // The front of the wing is thick and soft, and it covers where the feathers begin.
    const thick = mix(0.62, 0.8, k);
    const back_ = u.clone().multiplyScalar(-Math.cos(arm)).addScaledVector(f, -Math.sin(arm));
    const cuts: Cut[] = [
      ...tip(at(-0.4, -0.6), back_, cm(1.1), cm(2.3), cm(2.2)), [at(-0.4, -0.6), cm(1.2), cm(2.6)], [at(elbow[0] * 0.5, elbow[1] * 0.5 - 0.6), cm(1.5 * thick), cm(3.4)], [at(elbow[0], elbow[1] - 0.4), cm(1.4 * thick), cm(3.8)],
      [at((elbow[0] + wrist[0]) / 2, (elbow[1] + wrist[1]) / 2 - 1.2), cm(1.3 * thick), cm(4)], [at(wrist[0], wrist[1] - 1), cm(1.1 * thick), cm(3)], [at((wrist[0] + end[0]) / 2, (wrist[1] + end[1]) / 2 - 0.8), cm(0.9 * thick), cm(2.4)],
      ...tip(at(...end), u.clone().multiplyScalar(Math.cos(hand)).addScaledVector(f, Math.sin(hand)), cm(0.7 * thick), cm(1.8), cm(2.4)).reverse(),
    ];
    this.hide.lay(s > 0 ? 1 : 2, cuts, n);

    const first = s > 0 ? 0 : INNER + OUTER;
    const way = v();
    const lay = (i: number, a: number, b: number, h: number, angle: number, long: number, wide: number, droop: number) => {
      way.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(f, Math.sin(angle)).addScaledVector(n, (curve * 2 * -a) * Math.cos(angle)).normalize();
      const top = n.clone().addScaledVector(way, -n.dot(way)).normalize();
      this.wings.lay(first + i, at(a, b, h), way, top, cm(long), cm(wide), droop);
    };
    for (let i = 0; i < INNER; i++) {
      const t = i / (INNER - 1);
      lay(i, mix(elbow[0], wrist[0], t), mix(elbow[1], wrist[1], t) - 4.4 * (1 - k) * t, mix(0.03 * i - 0.5, 0.05 * i - 0.2, k), mix(mix(-1.6, -1.56, t), mix(-1.78, -1.42, t), k), mix(14.4, 15, t), 2.3, mix(0, 0.03, k));
    }
    for (let i = 0; i < OUTER; i++) {
      const t = i / (OUTER - 1);
      lay(INNER + i, mix(wrist[0], end[0], t), mix(wrist[1], end[1], t) - 4.4 * (1 - k) * (1 - t), mix(-0.25 - 0.04 * i, 0.2 - 0.06 * i, k), mix(-1.6 + 0.03 * t, mix(-1.36, -0.34, t ** 0.9), k), mix(16, 21.5, Math.sin(t * 2.2)), 1.95, mix(0, -0.05, k));
    }
    this.wings.done();
  }

  /** The box around all of it. */
  bounds(into: THREE.Box3): THREE.Box3 {
    this.hide.bounds(into);
    this.wings.bounds(into);
    this.tail.bounds(into);
    const { x, y, z } = this.head.position;
    const r = cm(6.6);
    into.expandByPoint(v(x - r, y - r, z - r)).expandByPoint(v(x + r, y + r, z + r));
    for (const t of this.toes) into.expandByPoint(t.position.clone().addScalar(cm(-2))).expandByPoint(t.position.clone().addScalar(cm(2)));
    return into;
  }
}
