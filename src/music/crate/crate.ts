import * as THREE from 'three';
import { Probe } from '../../casa/probe';
import type { Made } from '../../casa/material';
import { Cover, edgeOf } from '../player/covers';
import { CRATE, CRATES, SLEEVE } from '../plan';
import type { Album } from '../records';
import { sleeve } from '../sleeves';
import { made, probe } from '../stuff';
import { letters, taken, white } from './cards';
import { stack } from './stack';

/**
 * The crate somebody looks through. Everything in it stands on its lower edge: those that have been looked at
 * already lean towards the visitor, and the others lean back. The one in between gets lifted, so that all of
 * its cover can be seen.
 */

/** How many can stand in it, how far apart they are, and where the first one stands, seen from the middle. */
const [ROOM, APART, FIRST] = [31, 0.0088, 0.104];
/** However many somebody has looked at already, no more than so many of them lean forward. Otherwise there would be no room left for the others. */
const BEFORE = 12;
/** How far they lean back, how far forward, and how far back the one that is held up, in radians. */
const [BACK, FORTH, HELD] = [0.16, 0.58, 0.34];
/** How far up somebody holds it. */
const RISE = 0.168;
/** What stands behind all the records: brown sleeves with nothing in them yet. */
const BROWN = ['#8f6b43', '#86643f', '#977349'];

const soft = (t: number, a = 0, b = 1) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where one of them is: how far back, how far up, and how far it leans back. */
interface Stands {
  z: number;
  y: number;
  lean: number;
  /** To the side, and turned. Nothing in the crate is, but whoever takes one out does not hold it straight. */
  x?: number;
  turn?: number;
  /** How much light gets to its front. */
  open: number;
}

/** One of those that can be seen well. It can become any of the others. */
interface Slot {
  item: number;
  cover: Cover;
  mesh: THREE.Mesh;
  open: { value: number };
  /** What is on it. */
  wears: string;
}

/**
 * Card in a crate: the further down between two others, the darker. `open` is 1 for one with nothing in front
 * of it. Without it, every copy of the card has its own, in `open`.
 */
function card(lit: Probe, some: Made, open?: { value: number }): THREE.MeshLambertMaterial {
  const it = made({ ...some, lit });
  const [before, key] = [it.onBeforeCompile, it.customProgramCacheKey];
  it.onBeforeCompile = (shader, renderer) => {
    before.call(it, shader, renderer);
    if (open) shader.uniforms.open = open;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${open ? 'uniform' : 'attribute'} float open;\nvarying vec2 vShut;`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvShut = vec2(${SLEEVE.toFixed(4)} - position.y, open);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vShut;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{
  float up = vWorld.y - ${(CRATES.top + 0.014).toFixed(4)};
  float shut = .06 + .94 * exp(-vShut.x / .012);
  float some = mix(shut, mix(.16, 1., smoothstep(-.03, .19, up)), vShut.y);
  some = mix(some, 1., smoothstep(.8, .95, facing.y));
  // What light there is between two of them has been on wood and brown paper before.
  reflectedLight.indirectDiffuse *= some * mix(vec3(1.3, .97, .68), vec3(1.), some);
}`);
  };
  it.customProgramCacheKey = () => `${key.call(it)} card ${open ? 'alone' : 'many'}`;
  return it;
}

export class Crate {
  /** Seen from here, the crate stands straight, and its floor is at 0. */
  readonly group = new THREE.Group();
  /** Which one is in front of the visitor. In between two of them, one is on its way down and the next one on its way up. */
  at = stack.at;
  /** Where that is going. A hand on the records can keep it between two of them. */
  goal = stack.at;
  /** How far up somebody holds it, from 0 to 1, and how far they would like to. */
  private held = 0;
  up = 0;
  private pace = 0;
  private lift = 0;

  private lit = new Probe(probe('crate'));
  private slots: Slot[];
  /** All the others. Nobody sees more of them than their upper edge. */
  private rest: THREE.InstancedMesh;
  private open: THREE.InstancedBufferAttribute;
  /** On its way out of the crate: which one, what it was, and for how long. */
  private going: { item: number; gone: number } | null = null;
  /** When each of those that are out was taken. */
  private since = new Map<Album, Date>();
  private sharp = false;
  /** Something is different from what can be seen, even if nothing moves. */
  private stale = true;
  /** The one somebody points at comes up a little, and how far each of them has come up by now. */
  over: number | null = null;
  private peeks = new Map<number, number>();

  constructor(scene: THREE.Scene, small: boolean, changed: () => void) {
    const { group, lit } = this;
    group.position.set(CRATES.x, CRATES.top + 0.014, CRATES.z);
    group.rotation.y = CRATES.turn;
    scene.add(group);

    const shape = sleeve();
    this.slots = Array.from({ length: small ? 5 : 7 }, () => {
      const cover = new Cover(changed, small ? 512 : 768);
      const open = { value: 0 };
      const mesh = new THREE.Mesh(shape, card(lit, { map: cover.map }, open));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      group.add(mesh);
      return { item: -1, cover, mesh, open, wears: '' };
    });
    const copies = shape.clone();
    copies.setAttribute('open', (this.open = new THREE.InstancedBufferAttribute(new Float32Array(ROOM + 1), 1)));
    this.rest = new THREE.InstancedMesh(copies, card(lit, { colour: '#ffffff' }), ROOM + 1);
    this.rest.castShadow = this.rest.receiveShadow = true;
    this.rest.frustumCulled = false;
    this.rest.setColorAt(0, new THREE.Color(BROWN[0]));
    group.add(this.rest);
    group.updateMatrixWorld(true);
    stack.listen(() => (this.stale = true));
    this.lay();
  }

  /** From now on somebody is close enough to see everything. */
  look(): void {
    this.sharp = true;
    this.stale = true;
  }

  /** The first of those that are in the crate. The further back somebody is, the more of them have been put somewhere else. */
  private get from(): number {
    const at = Math.max(0, this.at);
    return at - BEFORE * (1 - Math.exp(-at / BEFORE));
  }

  /** Where that one is right now. */
  private stands(i: number): Stands {
    const gone = this.at - i;
    const tip = soft(gone, 0.06, 0.94);
    const up = (1 - soft(Math.abs(gone), 0.02, 0.62)) * this.held;
    const lean = mix(mix(BACK, HELD, up), -FORTH, tip);
    // As much light as the one in front lets through.
    const before = i ? soft(gone + 1, 0.06, 0.94) - tip : 1;
    // Whichever leaves the crate stays right in front of the next one until nobody can tell the difference.
    const back = i - this.from;
    const it: Stands = { z: FIRST - (back > 0 ? back : back * 0.05) * APART, y: up * RISE + (this.peeks.get(i) ?? 0) * 0.012, lean, open: Math.min(1, Math.max(before, up)) };
    if (this.going?.item !== i) return it;
    // Up, and past the visitor, on the side the player is on.
    const t = this.going.gone;
    const away = t * t;
    return { ...it, x: away * 0.5, y: it.y + soft(t, 0, 0.8) * 0.2 + away * 0.45, z: it.z + away * 1.5, lean: it.lean - 0.2 * t, turn: -0.5 * away, open: 1 };
  }

  private colour = new THREE.Color();
  private place = new THREE.Object3D();
  private put({ x = 0, y, z, lean, turn = 0 }: Stands): THREE.Object3D {
    const { place } = this;
    place.position.set(x, y, z);
    place.rotation.set(-lean, turn, 0, 'YXZ');
    place.updateMatrix();
    return place;
  }

  /** What that sleeve looks like. */
  private dress(slot: Slot): void {
    const { item, cover } = slot;
    const { album } = stack.items[item]!;
    const out = stack.out(item) && this.going?.item !== item;
    const wears = album ? `${album.cover} ${out ? 'is out' : this.sharp}` : 'white';
    if (slot.wears === wears) return;
    slot.wears = wears;
    if (!album) return cover.draw(wears, white);
    if (!out) return void cover.show(album, this.sharp);
    const day = this.since.get(album) ?? new Date();
    this.since.set(album, day);
    void letters(album.title + album.artist).then(() => slot.wears === wears && cover.draw(wears, (g, size) => taken(g, size, album, day)));
  }

  /** Puts everything where it is at this moment. */
  private lay(): void {
    const { slots, rest } = this;
    const many = stack.items.length;
    // On the way to one that is far away, nobody can look at those in between. So the pictures are for the ones around that.
    const middle = Math.round(Math.abs(this.goal - this.at) > slots.length / 2 ? this.goal : this.at);
    const half = (slots.length - 1) / 2;
    const low = Math.max(0, Math.min(many - slots.length, middle - half));
    const high = Math.min(many, low + slots.length);
    const from = Math.max(0, Math.floor(this.from));
    const wanted = new Set(Array.from({ length: high - low }, (_, k) => low + k));
    for (const slot of slots) if (!wanted.delete(slot.item)) slot.item = -1;
    for (const slot of slots) {
      if (slot.item < 0) {
        const [next] = wanted;
        if (next === undefined) {
          slot.mesh.visible = false;
          continue;
        }
        wanted.delete(next);
        slot.item = next;
      }
      // Those that are too far away are not in the crate yet, or not any more.
      slot.mesh.visible = slot.item >= from && slot.item <= from + ROOM;
      this.dress(slot);
      const stands = this.stands(slot.item);
      slot.open.value = stands.open;
      const { position, quaternion } = this.put(stands);
      slot.mesh.position.copy(position);
      slot.mesh.quaternion.copy(quaternion);
    }
    let n = 0;
    for (let i = from; i <= from + ROOM; i++) {
      if (i >= low && i < high) continue;
      const album = stack.items[i]?.album;
      const stands = this.stands(i);
      rest.setMatrixAt(n, this.put(stands).matrix);
      rest.setColorAt(n, this.colour.set((album && edgeOf(album)) || BROWN[(i * 7) % BROWN.length]!));
      this.open.setX(n++, stands.open);
    }
    rest.count = n;
    rest.instanceMatrix.needsUpdate = rest.instanceColor!.needsUpdate = this.open.needsUpdate = true;
  }

  /** Somebody takes the one in front along. */
  take(): void {
    this.going = { item: stack.at, gone: 0 };
    const { album } = stack.item;
    if (album) this.since.set(album, new Date());
  }

  /** Moves everything along. True if there is something new to see. */
  update(dt: number): boolean {
    let moves = this.stale;
    this.stale = false;
    for (let left = dt; left > 0; left -= 0.008) {
      const step = Math.min(left, 0.008);
      const [w, damp] = [15, 0.86];
      this.pace += ((this.goal - this.at) * w * w - 2 * damp * w * this.pace) * step;
      // However far it is, everybody should see that these are records going by.
      this.pace = Math.min(44, Math.max(-44, this.pace));
      this.at += this.pace * step;
      const up = this.up / (1 + Math.max(0, Math.abs(this.pace) - 2) * 0.12);
      this.lift += ((up - this.held) * 190 - 22 * this.lift) * step;
      this.held += this.lift * step;
    }
    if (Math.abs(this.goal - this.at) > 0.0004 || Math.abs(this.pace) > 0.004) moves = true;
    else [this.at, this.pace] = [this.goal, 0];
    if (Math.abs(this.up - this.held) > 0.0008 || Math.abs(this.lift) > 0.006) moves = true;
    else if (!moves) [this.held, this.lift] = [this.up, 0];
    if (this.over !== null && !this.peeks.has(this.over)) this.peeks.set(this.over, 0);
    for (const [i, much] of this.peeks) {
      const goal = i === this.over ? 1 : 0;
      const now = much + (goal - much) * (1 - Math.exp(-dt * 16));
      if (Math.abs(goal - now) > 0.01) moves = true;
      if (!goal && now < 0.01) this.peeks.delete(i);
      else this.peeks.set(i, Math.abs(goal - now) > 0.01 ? now : goal);
    }
    if (this.going) {
      moves = true;
      if ((this.going.gone += dt / 0.62) >= 1) [this.going, this.stale] = [null, true];
    }
    if (moves) this.lay();
    return moves;
  }

  /** Straight to how it ends up, for whoever asked for less movement. */
  finish(): void {
    [this.at, this.pace, this.held, this.lift, this.going] = [this.goal, 0, this.up, 0, null];
    this.lay();
  }

  private back = new THREE.Matrix4();
  /** Which one somebody who looks that way sees first. */
  hit(from: THREE.Vector3, way: THREE.Vector3): number | null {
    this.back.copy(this.group.matrixWorld).invert();
    const o = from.clone().applyMatrix4(this.back);
    const d = way.clone().transformDirection(this.back);
    const first = Math.max(0, Math.floor(this.from));
    const last = Math.min(stack.items.length, first + ROOM);
    let [best, near]: [number | null, number] = [null, Infinity];
    const inverse = new THREE.Matrix4();
    for (let i = first; i < last; i++) {
      inverse.copy(this.put(this.stands(i)).matrix).invert();
      const [p, q] = [o.clone().applyMatrix4(inverse), d.clone().transformDirection(inverse)];
      const t = -p.z / q.z;
      const [x, y] = [p.x + q.x * t, p.y + q.y * t];
      // A little more than there is of it, because the upper edge of a sleeve is a thin thing to aim at.
      if (t > 0 && t < near && Math.abs(x) < SLEEVE / 2 && y > 0 && y < SLEEVE + 0.004) [best, near] = [i, t];
    }
    return best;
  }

  /** All that could move in here. */
  readonly box = new THREE.Box3().setFromPoints([-1, 1].flatMap((s) => [-1, 1].flatMap((e) => [0, 1].map((k) =>
    new THREE.Vector3(s * CRATE.wide * 0.5, k * (RISE + SLEEVE + 0.02), e * CRATE.deep * 0.72).applyAxisAngle(new THREE.Vector3(0, 1, 0), CRATES.turn).add(new THREE.Vector3(CRATES.x, CRATES.top, CRATES.z))))));
  get flying(): boolean {
    return !!this.going;
  }
}
