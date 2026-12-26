import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import { haloed, shaded } from '../../casa/glow';
import type { Light } from '../../casa/light';
import type { Vec } from '../../casa/plan';
import { Probe, type Around } from '../../casa/probe';
import { ball, moved } from '../../casa/shapes';
import { dress, together } from '../../casa/shell';
import { linear, skinOf, type Skin, type SkinName } from '../../casa/skins';
import type { Stage } from '../../casa/stage';
import type { Round } from '../animals/ground';
import { floorAt } from '../floor';
import { balusters, TABLE } from '../plan';
import { made } from '../stuff';
import type { Place } from './calendar';

/** How something is put down: turned around its own upright axis, along which way its grain runs, and how dark it is. */
export interface Put {
  turn?: number;
  along?: 0 | 1 | 2;
  tone?: number;
}
type Shape = THREE.BufferGeometry | readonly THREE.BufferGeometry[];
/** Puts a shape somewhere. */
export type Lay = (shape: Shape, skin: Skin | SkinName, at?: Vec, how?: Put) => void;
/** One of many copies: where it is, how it is turned, how large it is, and how dark. */
export interface Copy {
  at: Vec;
  turn?: THREE.Quaternion;
  size?: number | Vec;
  tone?: number;
  colour?: string;
}

const CORNER: [string, number][] = [['position', 3], ['normal', 3], ['tint', 3], ['skin', 4], ['grain', 2]];
const FLAT = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
const m = new THREE.Matrix4();
const NONE = new THREE.Quaternion();

/** The free places on the table: next to the lamp on the left, between it and the book, and to the right of everything. */
export const SPOTS = { left: [TABLE.x - 1.52, TABLE.top, TABLE.z + 0.06], middle: [TABLE.x - 0.66, TABLE.top, TABLE.z + 0.08], right: [TABLE.x + 1.54, TABLE.top, TABLE.z + 0.02] } as const satisfies Record<string, Vec>;

/**
 * What a special day does to the library. It uses the same materials and the same light as everything else in there, so
 * the graphics card does not have to learn anything new. Nothing of it moves, so it does not have to be drawn again either.
 */
export class Party {
  readonly group = new THREE.Group();
  /** What the cat has to walk around. */
  readonly rounds: Round[] = [];
  readonly takes = new Set<Place>();
  private lamps: { it: Bright; colour: readonly [number, number, number]; day: number; night: number }[] = [];

  /** `narrow` is a window where only the middle of the room is to be seen. */
  constructor(private stage: Pick<Stage, 'solid'>, readonly narrow: boolean, readonly small: boolean) {}

  /** A place on the table. */
  table(where: keyof typeof SPOTS): Vec {
    this.takes.add(where);
    return [...SPOTS[where]];
  }

  /** A place on the floor, and how far around it nobody can walk. */
  floor(x: number, z: number, r: number): Vec {
    this.takes.add('floor');
    if (r) this.rounds.push({ at: [x, z], r });
    return [x, 0, z];
  }

  /** The light near the floor. */
  low(x: number, z: number): Probe {
    const it = new Probe();
    it.set(...floorAt(x, z));
    return it;
  }

  /** Any number of shapes in one go, all of them in the same light. */
  heap(lit: Around | Probe, build: (lay: Lay) => void): THREE.Mesh {
    const all: THREE.BufferGeometry[] = [];
    build((shape, skin, at = [0, 0, 0], { turn = 0, along = 1, tone = 1 } = {}) => {
      for (const it of [shape].flat() as THREE.BufferGeometry[]) all.push(dress(moved(it, at, turn), skinOf(skin), along, tone));
    });
    return this.add(new THREE.Mesh(together(all, CORNER), made({ lit })));
  }

  /** The same shape many times over. Without a light of its own, each copy finds the one of the nearest post in the railing. */
  many(shape: THREE.BufferGeometry, skin: Skin, copies: Copy[], lit?: Around | Probe, thin = false): THREE.InstancedMesh {
    if (!lit) shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(copies.map(({ at }) => nearest(at))), 1));
    const it = new THREE.InstancedMesh(shape, made({ skin, lit: lit ?? 'copy', ...(thin && { more: { side: THREE.DoubleSide } }) }), copies.length);
    lay(it, copies, skin.colour);
    return this.add(it);
  }

  /** Small lamps. In the dark there is a glow around each. A shape may bring along how bright it is where, in `tint`. */
  bulbs(all: Vec[], r: number, colour: readonly [number, number, number], glow: number | number[] = 0.2, shape: THREE.BufferGeometry = ball(1, 8, 6)): void {
    const bulb = new THREE.InstancedMesh(shape, new Bright({ tinted: shape.hasAttribute('tint') }), all.length);
    lay(bulb, all.map((at) => ({ at, size: r })));
    const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new Bright({ map: haloed(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), all.length);
    // Everybody looks north in here, so they do not have to turn towards anybody. They only have to be in front of what shines.
    lay(halo, all.map(([x, y, z], i) => ({ at: [x, y, z + r], size: typeof glow === 'number' ? glow : glow[i]! })));
    halo.renderOrder = 2;
    for (const it of [bulb, halo]) this.group.add(it);
    this.lamps.push({ it: bulb.material as Bright, colour, day: 0.75, night: 1.6 }, { it: halo.material as Bright, colour, day: 0.03, night: 0.2 });
  }

  /** Something made of glass, or anything else one can see through. */
  clear(shape: THREE.BufferGeometry, skin: Skin, lit: Around | Probe, much: number): void {
    const it = new THREE.Mesh(shape, made({ skin, lit, more: { transparent: true, opacity: much, depthWrite: false } }));
    it.renderOrder = 3;
    this.group.add(it);
  }

  /** Something that shines by itself, and no more in the day than at night. */
  shining(shape: THREE.BufferGeometry, colour: readonly [number, number, number], day = 0.8, night = 1.3): THREE.Mesh {
    const it = new THREE.Mesh(shape, new Bright());
    this.lamps.push({ it: it.material as Bright, colour, day, night });
    this.group.add(it);
    return it;
  }

  /** The dark under things. The light in here has been measured without them, and they would seem to float. */
  shades(all: [at: Vec, wide: number, deep?: number][], much = 0.6): void {
    const it = new THREE.InstancedMesh(FLAT, new Bright({ color: '#050302', map: shaded(), transparent: true, opacity: much, depthWrite: false }), all.length);
    // On the floor there is a rug, and that is a finger thick.
    lay(it, all.map(([[x, y, z], wide, deep = wide]) => ({ at: [x, y + (y ? 0.003 : 0.014), z], size: [wide, 1, deep] })));
    it.renderOrder = 1;
    this.group.add(it);
  }

  /** Sets the time of day. */
  light({ night, lamps }: Light): void {
    const on = Math.max(night, Math.min(1, Math.max(...lamps) / 2.6));
    for (const { it, colour, day, night: dark } of this.lamps) it.color.setRGB(...colour).multiplyScalar(day + (dark - day) * on);
  }

  private add<T extends THREE.Mesh>(it: T): T {
    this.stage.solid(it);
    this.group.add(it);
    return it;
  }
}

/** Puts all copies where they belong. If one of them has a colour, all have. */
function lay(it: THREE.InstancedMesh, copies: Copy[], colour = '#ffffff'): void {
  const own = copies.some((c) => c.tone !== undefined || c.colour);
  if (own) (it.material as Bright).color.set('#ffffff');
  const [p, s] = [new THREE.Vector3(), new THREE.Vector3()];
  copies.forEach(({ at, turn = NONE, size = 1, tone = 1, colour: hex = colour }, i) => {
    it.setMatrixAt(i, m.compose(p.set(...at), turn, typeof size === 'number' ? s.setScalar(size) : s.set(...size)));
    if (own) it.setColorAt(i, new THREE.Color(...linear(hex)).multiplyScalar(tone));
  });
  it.computeBoundingSphere();
}

/** The light that has been measured at the post which is closest. */
function nearest([x, y, z]: Vec): number {
  let [best, spot] = [Infinity, 0];
  for (const { at, spot: its } of balusters) {
    const far = Math.abs(at[0] - x) + Math.abs(at[1] + 0.4 - y) + Math.abs(at[2] - z);
    if (far < best) [best, spot] = [far, its];
  }
  return spot;
}
