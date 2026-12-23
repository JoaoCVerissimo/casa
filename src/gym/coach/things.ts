import * as THREE from 'three';
import type { Make } from '../../casa/material';
import type { Vec } from '../../casa/plan';
import { Parts } from '../../casa/parts';
import { ball, cushion, rod, turned } from '../../casa/shapes';
import type { Skin } from '../../casa/skins';
import { pointOn, type Body, type Part } from './body';
import { BENCH, DOOR, dumbbells, palmOf, TABLE, type Prop } from './move';

/** What the coach needs for some exercises. It grows out of the mat when it is time, and goes away again. */

const LINEN: Skin = { colour: '#d8cbae', grain: 'leather', depth: 0.3, gloss: 0 };
const HIDE: Skin = { colour: '#74472f', grain: 'leather', depth: 0.42, gloss: 0.42 };

type Kind = 'bench' | 'table' | 'door' | 'wall' | `dumbbell${0 | 1}` | `towel${0 | 1}` | `cloth${0 | 1}`;

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const BUILT: Record<string, () => Parts> = {
  bench: () => {
    const { high, long, deep } = BENCH;
    const p = new Parts();
    p.add(cushion(long, 0.075, deep, 0.026, 4).translate(0, high - 0.0375, 0), HIDE, 0);
    p.add(box(long - 0.05, 0.055, deep - 0.05, 0, high - 0.1, 0), 'walnut', 0);
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) p.add(turned([[0.017, 0], [0.02, 0.01], [0.015, 0.03], [0.023, 0.12], [0.026, 0.2], [0.018, 0.25], [0.024, 0.262], [0.018, 0.275], [0.024, 0.3], [0.024, high - 0.12]], 16).translate(s * (long / 2 - 0.09), 0, k * (deep / 2 - 0.07)), 'walnut');
      p.add(rod([s * (long / 2 - 0.09), 0.11, -(deep / 2 - 0.07)], [s * (long / 2 - 0.09), 0.11, deep / 2 - 0.07], 0.011, 10), 'walnut', 2);
    }
    p.add(rod([-(long / 2 - 0.09), 0.11, 0], [long / 2 - 0.09, 0.11, 0], 0.011, 10), 'walnut', 0);
    return p;
  },
  table: () => {
    const { high, long, deep, thick } = TABLE;
    const p = new Parts();
    p.add(cushion(long, thick, deep, 0.007, 2).translate(0, high - thick / 2, 0), 'panel', 0);
    for (const s of [-1, 1]) {
      p.add(box(0.022, 0.09, deep - 0.18, s * (long / 2 - 0.075), high - thick - 0.045, 0), 'walnut', 2);
      p.add(box(long - 0.18, 0.09, 0.022, 0, high - thick - 0.045, s * (deep / 2 - 0.075)), 'walnut', 0);
      for (const k of [-1, 1]) p.add(new THREE.CylinderGeometry(0.036, 0.024, high - thick, 4, 1).rotateY(Math.PI / 4).translate(s * (long / 2 - 0.075), (high - thick) / 2, k * (deep / 2 - 0.075)), 'walnut');
    }
    return p;
  },
  // A door that leads nowhere, on a stand of its own. Its near edge is at the origin.
  door: () => {
    const { high, wide, thick, knob } = DOOR;
    const p = new Parts();
    const board = (z0: number, y0: number, z1: number, y1: number, deep: number, skin: 'walnut' | 'dark' | 'panel', along: 1 | 2) => p.add(box(deep, y1 - y0, z1 - z0, 0, (y0 + y1) / 2, (z0 + z1) / 2), skin, along);
    board(0, 0.012, 0.1, high, thick, 'walnut', 1);
    board(wide - 0.1, 0.012, wide, high, thick, 'walnut', 1);
    for (const [a, b] of [[0.012, 0.2], [0.86, 1], [high - 0.12, high]] as const) board(0.1, a, wide - 0.1, b, thick, 'walnut', 2);
    for (const [a, b] of [[0.2, 0.86], [1, high - 0.12]] as const) {
      board(0.1, a, wide - 0.1, b, 0.018, 'dark', 1);
      board(0.14, a + 0.04, wide - 0.14, b - 0.04, 0.034, 'panel', 1);
    }
    for (const s of [-1, 1]) p.add(turned([[0.028, 0], [0.028, 0.004], [0.011, 0.008], [0.01, 0.026], [0.025, 0.038], [0.029, 0.05], [0.021, 0.061], [0, 0.065]], 18).rotateZ((-s * Math.PI) / 2).translate((s * thick) / 2, knob, 0.065), 'brass');
    // The post it hangs on, and what keeps all of it from falling over.
    p.add(box(0.07, high + 0.06, 0.07, 0, (high + 0.06) / 2, wide + 0.042), 'dark');
    p.add(box(0.72, 0.05, 0.07, 0, 0.025, wide + 0.042), 'dark', 0);
    for (const s of [-1, 1]) p.add(box(0.03, 0.42, 0.03, 0, 0.21, 0).rotateZ(s * 0.72).translate(s * 0.27, 0.04, wide + 0.042), 'dark');
    return p;
  },
  // A piece of wall. What you lean on is at the origin, and it goes on behind that.
  wall: () => {
    const p = new Parts();
    const [w, h] = [1.3, 1.96];
    for (let i = 0; i < 10; i++) p.add(box(w / 10 - 0.004, h - 0.16, 0.022, (i - 4.5) * (w / 10), h / 2, -0.018), 'panel');
    for (const y of [0.05, h - 0.04]) p.add(box(w + 0.09, 0.1, 0.05, 0, y, -0.028), 'dark', 0);
    for (const s of [-1, 1]) {
      p.add(box(0.05, h + 0.01, 0.05, s * (w / 2 + 0.02), h / 2, -0.028), 'dark');
      p.add(rod([s * (w / 2 - 0.1), 1.35, -0.045], [s * (w / 2 - 0.1), 0.02, -0.52], 0.02, 8), 'dark');
    }
    return p;
  },
  dumbbell: () => {
    const p = new Parts();
    p.add(rod([0, -0.075, 0], [0, 0.075, 0], 0.0145, 16), 'iron');
    for (const s of [-1, 1]) {
      p.add(ball(0.05, 28, 20).translate(0, s * 0.104, 0), 'iron');
      p.add(turned([[0.0145, -0.004], [0.024, 0], [0.027, 0.01], [0.022, 0.016]], 20).rotateX(s < 0 ? Math.PI : 0).translate(0, s * 0.052, 0), 'iron');
    }
    return p;
  },
  // As long as it is far, so it gets stretched along y.
  towel: () => new Parts().add(new THREE.CylinderGeometry(0.0145, 0.0145, 1, 12, 6), LINEN),
  cloth: () => new Parts().add(cushion(0.13, 0.014, 0.2, 0.006, 2).translate(0, 0.007, 0), LINEN),
};

interface Thing {
  it: THREE.Group;
  /** How much of it there is, from 0 to 1, and whether there should be any. */
  size: number;
  wanted: Prop | null;
  now: Prop | null;
}

const UP = new THREE.Vector3(0, 1, 0);
const ease = (t: number) => 1 - (1 - t) ** 3;

export class Things {
  private all = new Map<Kind, Thing>();

  constructor(private made: Make, private lit: number[][], private shade: { value: THREE.Vector4[] }, private group: THREE.Group) {}

  private material?: THREE.Material;

  private thing(kind: Kind): Thing {
    let thing = this.all.get(kind);
    if (!thing) {
      this.material ??= this.made({ lit: this.lit, shade: this.shade });
      const it = new THREE.Group();
      it.add(BUILT[kind.replace(/\d$/, '')]!().mesh(this.material));
      it.visible = false;
      this.group.add(it);
      this.all.set(kind, (thing = { it, size: 0, wanted: null, now: null }));
    }
    return thing;
  }

  /** What there should be from now on. */
  show(props: readonly Prop[] = []): void {
    for (const thing of this.all.values()) thing.wanted = null;
    let [towels, cloths] = [0, 0];
    for (const p of props) {
      if (p.kind === 'dumbbell') for (let i = 0; i < (p.in === 'each' ? 2 : 1); i++) this.thing(`dumbbell${i as 0 | 1}`).wanted = p;
      else if (p.kind === 'towel') this.thing(`towel${towels++ as 0 | 1}`).wanted = p;
      else if (p.kind === 'cloth') this.thing(`cloth${cloths++ as 0 | 1}`).wanted = p;
      else this.thing(p.kind).wanted = p;
    }
  }

  /** Puts everything where it belongs, given where the figure is. `mirrored` when it does the other side. */
  put(body: Body, mirrored: boolean): void {
    const s = mirrored ? -1 : 1;
    const other = (part: Part) => (mirrored ? part.replace(/[LR]$/, (k) => (k === 'L' ? 'R' : 'L')) : part) as Part;
    for (const [kind, { it, now }] of this.all) {
      if (!now) continue;
      if (now.kind === 'bench') it.position.set(now.at[0] * s, 0, now.at[1]), (it.rotation.y = ((now.turn ?? 0) * s * Math.PI) / 180);
      else if (now.kind === 'table' || now.kind === 'door') it.position.set(now.at[0] * s, 0, now.at[1]);
      else if (now.kind === 'wall') it.position.set(0, 0, now.z);
      else if (now.kind === 'dumbbell') {
        const { at, way } = dumbbells(body, now.in === 'L' || now.in === 'R' ? { ...now, in: other(`hand${now.in}`).at(-1) as 'L' } : now)[Number(kind.at(-1))]!;
        it.position.copy(at);
        it.quaternion.setFromUnitVectors(UP, way);
      } else if (now.kind === 'towel') {
        const { to } = now;
        const a = palmOf(body, other(now.from).at(-1) as 'L');
        const b = Array.isArray(to) ? new THREE.Vector3(...(to as Vec)).multiply(new THREE.Vector3(s, 1, 1)) : (to as Part).startsWith('hand') ? palmOf(body, other(to as Part).at(-1) as 'L') : pointOn(body[other(to as Part)], 0, -0.04, 0.08);
        it.position.copy(a).add(b).multiplyScalar(0.5);
        it.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
        it.scale.set(1, a.distanceTo(b) + 0.04, 1);
      } else {
        const joint = body[other(now.under)];
        const flat = pointOn(joint, 0, -0.05, 0);
        it.position.set(flat.x, 0, flat.z);
        const ahead = new THREE.Vector3(0, -1, 0).applyQuaternion(joint.turn);
        it.rotation.y = Math.atan2(ahead.x, ahead.z);
      }
    }
  }

  /** What keeps light away: two ends and how thick it is, each. */
  rods(): [THREE.Vector3, THREE.Vector3, number][] {
    const list: [THREE.Vector3, THREE.Vector3, number][] = [];
    for (const { it, now, size } of this.all.values()) {
      if (!now || size < 0.5) continue;
      const ends = (a: Vec, b: Vec, r: number) => list.push([new THREE.Vector3(...a).applyQuaternion(it.quaternion).add(it.position), new THREE.Vector3(...b).applyQuaternion(it.quaternion).add(it.position), r]);
      if (now.kind === 'bench') for (const z of [-0.09, 0.09]) ends([-0.42, 0.35, z], [0.42, 0.35, z], 0.075);
      else if (now.kind === 'table') for (const z of [-0.2, 0.2]) ends([-0.52, 0.7, z], [0.52, 0.7, z], 0.13);
      else if (now.kind === 'door') ends([0, 0.05, 0.1], [0, 0.05, 0.75], 0.05);
      else if (now.kind === 'wall') for (const y of [0.12, 0.7]) ends([-0.55, y, -0.02], [0.55, y, -0.02], 0.1);
      else if (now.kind === 'dumbbell') ends([0, -0.11, 0], [0, 0.11, 0], 0.045);
    }
    return list;
  }

  /** Lets things come and go. True while they do. */
  update(dt: number): boolean {
    let busy = false;
    for (const thing of this.all.values()) {
      const { it, now, wanted } = thing;
      const same = now === wanted || (!!now && !!wanted && JSON.stringify(now) === JSON.stringify(wanted));
      if (same) thing.now = wanted;
      // What is somewhere else now goes away first.
      if (!same && (!now || thing.size <= 0)) {
        thing.now = wanted;
        thing.size = 0;
      }
      const goal = thing.now && thing.now === wanted ? 1 : 0;
      if (thing.size !== goal) {
        thing.size = goal ? Math.min(1, thing.size + dt / 0.42) : Math.max(0, thing.size - dt / 0.22);
        busy = true;
      }
      if (!goal && thing.size <= 0) thing.now = null;
      it.visible = thing.size > 0;
      if (thing.size && thing.now?.kind !== 'towel') it.scale.setScalar(Math.max(1e-3, ease(thing.size)));
      else if (thing.now?.kind === 'towel') it.scale.x = it.scale.z = Math.max(1e-3, ease(thing.size));
    }
    return busy;
  }
}
