import * as THREE from 'three';
import type { Make } from '../../casa/material';
import type { Vec } from '../../casa/plan';
import { ball, rod } from '../../casa/shapes';
import { dress, together } from '../../casa/shell';
import { linear, type Skin } from '../../casa/skins';
import { BULK, FLESH, PARTS, pointOn, type Body, type Muscle, type Part } from './body';

/** The coach, carved out of beech. The balls in the joints are a darker wood, and muscles at work turn red. */

const BEECH: Skin = { colour: '#cfac80', grain: 'straight', depth: 0.3, gloss: 0.36 };
const JOINT: Skin = { colour: '#53321f', grain: 'straight', depth: 0.4, gloss: 0.44 };
const WORK = linear('#8e1d15');
const HELP = linear('#b0592c');

/** A cut through a part: how far along, half as wide and half as deep as it is there, and how far off the middle. */
type Cut = [at: number, wide: number, deep: number, off?: number];

/** Goes smoothly through all cuts, a step every centimetre or so. */
function smooth(cuts: Cut[], step: number): number[][] {
  const p = cuts.map(([at, wide, deep, off = 0]) => [at, wide, deep, off]);
  const far = (a: number[], b: number[]) => Math.max(1e-4, Math.hypot(...a.map((v, i) => v - b[i]!)));
  const out: number[][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [b, c] = [p[i]!, p[i + 1]!];
    const a = p[i - 1] ?? b.map((v, k) => 2 * v - c[k]!);
    const d = p[i + 2] ?? c.map((v, k) => 2 * v - b[k]!);
    const [t1, t2, t3] = [far(a, b), far(b, c), far(c, d)].map(Math.sqrt) as [number, number, number];
    const many = Math.max(2, Math.ceil(far(b, c) / step));
    for (let k = i ? 1 : 0; k <= many; k++) {
      const t = k / many;
      out.push(b.map((_, n) => {
        // How steep it is at both ends, seen from this stretch.
        const m1 = ((b[n]! - a[n]!) / t1 - (c[n]! - a[n]!) / (t1 + t2) + (c[n]! - b[n]!) / t2) * t2;
        const m2 = ((c[n]! - b[n]!) / t2 - (d[n]! - b[n]!) / (t2 + t3) + (d[n]! - c[n]!) / t3) * t2;
        const [t_2, t_3] = [t * t, t * t * t];
        return b[n]! * (2 * t_3 - 3 * t_2 + 1) + m1 * (t_3 - 2 * t_2 + t) + c[n]! * (3 * t_2 - 2 * t_3) + m2 * (t_3 - t_2);
      }));
    }
  }
  return out;
}

/** A shape through some cuts, from the lowest to the highest, or from the back to the front for feet. `square` is 2 for round ones. */
function loft(cuts: Cut[], { around = 26, step = 0.012, square = 2, lying = false } = {}): THREE.BufferGeometry {
  const rings = smooth(cuts, step);
  const position: number[] = [];
  const index: number[] = [];
  const bow = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / square);
  rings.forEach(([at, wide, deep, off], j) => {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const [x, s] = [bow(Math.cos(a)) * Math.max(3e-4, wide!), off! + bow(Math.sin(a)) * Math.max(3e-4, deep!)];
      position.push(x, ...(lying ? [s, at!] : [at!, s]));
      if (!j) continue;
      const [p, q, r, t] = [(j - 1) * around + i, (j - 1) * around + ((i + 1) % around), j * around + i, j * around + ((i + 1) % around)];
      index.push(...(lying ? [p, q, r, q, t, r] : [p, r, q, q, r, t]));
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Pushes the surface out, or in, around a point on it. */
function dent(g: THREE.BufferGeometry, [x, y, z]: Vec, [a, b, c]: Vec, way: Vec): THREE.BufferGeometry {
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const w = Math.exp(-(((p.getX(i) - x) / a) ** 2) - ((p.getY(i) - y) / b) ** 2 - ((p.getZ(i) - z) / c) ** 2);
    p.setXYZ(i, p.getX(i) + way[0] * w, p.getY(i) + way[1] * w, p.getZ(i) + way[2] * w);
  }
  g.computeVertexNormals();
  return g;
}

const at = (g: THREE.BufferGeometry, x: number, y: number, z = 0) => g.translate(x, y, z);
/** The second half of the fingers, which bends along with the first one. */
const TIPS = 0.043;

/** What every part looks like: beech, and what is darker. `s` is 1 on the left and -1 on the right. */
const CARVED: Record<string, (s: 1 | -1) => [beech: THREE.BufferGeometry[], dark?: THREE.BufferGeometry[]]> = {
  pelvis: () => [
    [loft([[-0.112, 0, 0], [-0.107, 0.05, 0.045], [-0.075, 0.108, 0.078, -0.004], [-0.03, 0.138, 0.093, -0.008], [0.02, 0.136, 0.09, -0.004], [0.06, 0.118, 0.078], [0.079, 0.086, 0.056], [0.084, 0, 0]], { around: 34, square: 2.3 })],
  ],
  belly: () => [[loft([[-0.05, 0, 0], [-0.045, 0.05, 0.04], [-0.015, 0.1, 0.075], [0.03, 0.116, 0.085], [0.07, 0.119, 0.086], [0.12, 0.108, 0.08], [0.15, 0.06, 0.05], [0.158, 0, 0]], { around: 34, square: 2.2 })]],
  chest: () => [
    [loft([[-0.04, 0, 0], [-0.034, 0.066, 0.048], [-0.008, 0.112, 0.079], [0.05, 0.141, 0.1, 0.002], [0.115, 0.157, 0.109, 0.004], [0.175, 0.161, 0.107, 0.004], [0.225, 0.146, 0.092, 0], [0.262, 0.104, 0.071, -0.002], [0.29, 0.06, 0.052, -0.002], [0.3, 0, 0]], { around: 40, square: 2.35 })],
    [-1, 1].map((k) => at(ball(0.047, 20, 14), k * 0.152, 0.232)),
  ],
  neck: () => [[loft([[-0.034, 0.042, 0.044], [0, 0.041, 0.043], [0.05, 0.039, 0.041, 0.004], [0.1, 0.036, 0.038, 0.008]], { around: 22 })]],
  head: () => {
    // An egg, with just enough of a face to see which way it looks.
    const egg = loft([[-0.006, 0, 0, 0.034], [-0.001, 0.02, 0.018, 0.034], [0.022, 0.045, 0.052, 0.024], [0.062, 0.063, 0.077, 0.013], [0.112, 0.0735, 0.0895, 0.004], [0.16, 0.069, 0.084, -0.002], [0.196, 0.046, 0.058, -0.004], [0.213, 0.018, 0.022, -0.004], [0.216, 0, 0, -0.004]], { around: 44, step: 0.006 });
    dent(egg, [0, 0.081, 0.092], [0.0125, 0.02, 0.03], [0, 0, 0.017]);
    dent(egg, [0, 0.108, 0.09], [0.0095, 0.024, 0.03], [0, 0, 0.0065]);
    for (const k of [-1, 1]) dent(egg, [k * 0.03, 0.108, 0.08], [0.017, 0.0125, 0.04], [0, 0, -0.0075]);
    dent(egg, [0, 0.05, 0.085], [0.024, 0.0045, 0.04], [0, 0, -0.0032]);
    return [[egg]];
  },
  upper: () => [
    [loft([[-0.267, 0, 0], [-0.264, 0.022, 0.022], [-0.248, 0.0305, 0.031], [-0.2, 0.0345, 0.036], [-0.14, 0.039, 0.0415], [-0.08, 0.0425, 0.0455], [-0.025, 0.0505, 0.052], [0.02, 0.049, 0.05], [0.045, 0.03, 0.031], [0.054, 0, 0]])],
  ],
  fore: () => [
    [loft([[-0.241, 0, 0], [-0.239, 0.016, 0.017], [-0.225, 0.0225, 0.0245], [-0.17, 0.0285, 0.031], [-0.11, 0.0365, 0.0385], [-0.065, 0.0385, 0.0395], [-0.03, 0.0325, 0.033], [-0.014, 0.02, 0.02], [-0.011, 0, 0]])],
    [ball(0.0335, 20, 14)],
  ],
  hand: (s) => [
    [
      loft([[-0.102, 0.0135, 0.0355, 0.001], [-0.08, 0.0165, 0.0385, 0.001], [-0.05, 0.0175, 0.0365, 0.001], [-0.022, 0.0165, 0.0265], [-0.012, 0.012, 0.019], [-0.009, 0, 0]], { around: 24, step: 0.008, square: 2.7 }),
      // The thumb, from the front of the hand and a bit towards the palm.
      rod([-s * 0.001, -0.032, 0.026], [-s * 0.009, -0.064, 0.047], 0.0125, 12, 0.0115, 3),
      at(ball(0.0115, 12, 9), -s * 0.009, -0.064, 0.047),
      rod([-s * 0.009, -0.064, 0.047], [-s * 0.016, -0.096, 0.05], 0.0115, 12, 0.0095, 3),
      at(ball(0.0095, 12, 9), -s * 0.016, -0.096, 0.05),
    ],
    [ball(0.0205, 16, 12)],
  ],
  fingers: () => [[-1.5, -0.5, 0.5, 1.5].flatMap((k) => [rod([0, 0.004, k * 0.0178], [0, -TIPS, k * 0.0172], 0.0102, 12, 0.0096, 2), at(ball(0.0102, 12, 9), 0, 0, k * 0.0178), at(ball(0.0096, 12, 9), 0, -TIPS, k * 0.0172)])],
  tips: () => [[-1.5, -0.5, 0.5, 1.5].flatMap((k) => {
    const long = [0.028, 0.036, 0.039, 0.034][k + 1.5]!;
    return [rod([0, 0, k * 0.0172], [0, -long, k * 0.0166], 0.0094, 12, 0.0082, 2), at(ball(0.0082, 12, 9), 0, -long, k * 0.0166)];
  })],
  thigh: () => [
    [loft([[-0.392, 0, 0], [-0.388, 0.028, 0.03], [-0.368, 0.0435, 0.047], [-0.3, 0.0515, 0.0555, 0.002], [-0.2, 0.066, 0.069, 0.005], [-0.1, 0.0765, 0.0795, 0.005], [-0.03, 0.0785, 0.081, 0.003], [0.014, 0.0765, 0.0785, 0.001], [0.046, 0.0605, 0.062], [0.066, 0.036, 0.037], [0.0745, 0, 0]], { around: 30 })],
  ],
  shin: () => [
    [loft([[-0.383, 0, 0], [-0.38, 0.018, 0.02], [-0.362, 0.0255, 0.0285], [-0.3, 0.0285, 0.0325, -0.002], [-0.21, 0.0375, 0.0445, -0.009], [-0.13, 0.0455, 0.0545, -0.013], [-0.065, 0.045, 0.0495, -0.006], [-0.032, 0.036, 0.038], [-0.02, 0.02, 0.02], [-0.017, 0, 0]], { around: 28 })],
    [ball(0.0455, 22, 16)],
  ],
  foot: () => [
    [loft([[-0.06, 0, 0, -0.05], [-0.056, 0.016, 0.015, -0.051], [-0.038, 0.0275, 0.0265, -0.0485], [-0.008, 0.032, 0.0365, -0.0385], [0.03, 0.0335, 0.031, -0.044], [0.075, 0.038, 0.0215, -0.0535], [0.115, 0.0425, 0.0165, -0.0585], [0.137, 0.042, 0.0145, -0.0605], [0.14, 0, 0, -0.0605]], { around: 26, square: 2.9, lying: true })],
    [ball(0.0285, 18, 12)],
  ],
  toes: () => [[loft([[-0.004, 0, 0, 0.0145], [-0.001, 0.0415, 0.0142, 0.0145], [0.025, 0.0415, 0.0132, 0.0133], [0.046, 0.0365, 0.0112, 0.0113], [0.062, 0.023, 0.0078, 0.0085], [0.067, 0, 0, 0.0085]], { around: 24, step: 0.009, square: 2.9, lying: true })]],
};

/** Rods that stand for the figure when light has to find its way past it: two balls of a part each, or of two parts. */
const RODS: [Part, number, Part, number, r: number][] = [
  ['pelvis', 0, 'pelvis', 1, 0.086], ['belly', 0, 'belly', 1, 0.09], ['chest', 0, 'chest', 1, 0.074], ['chest', 2, 'chest', 3, 0.104], ['head', 0, 'head', 1, 0.074],
  ...(['L', 'R'] as const).flatMap((s): [Part, number, Part, number, number][] => [
    [`upper${s}`, 0, `upper${s}`, 1, 0.041], [`fore${s}`, 0, `fore${s}`, 2, 0.031], [`hand${s}`, 0, `fingers${s}`, 1, 0.024],
    [`thigh${s}`, 0, `thigh${s}`, 2, 0.063], [`shin${s}`, 0, `shin${s}`, 2, 0.041], [`foot${s}`, 0, `toes${s}`, 1, 0.026],
  ]),
];
/** And some more for the things it uses. */
export const SPARE = 4;
const point = new THREE.Vector3();

interface Piece {
  mesh: THREE.Mesh;
  /** The colour of every corner when nothing works, and now. */
  bare: Float32Array;
  tint: THREE.BufferAttribute;
  /** Where its muscles are. */
  flesh: { muscle: Muscle; share: Float32Array }[];
  goal: Float32Array;
}

const Z = new THREE.Vector3(0, 0, 1);

export class Figure {
  readonly group = new THREE.Group();
  /** For `Made.shade`: everything around it is a bit darker where it stands. */
  readonly shade = { value: Array.from({ length: (RODS.length + SPARE) * 2 + 1 }, () => new THREE.Vector4(0, 0, 0, 0)) };
  /** Where it is now. */
  body!: Body;
  private pieces = new Map<Part | 'tipsL' | 'tipsR', Piece>();
  private painting = 1;

  constructor(made: Make, lit: number[][], private where: THREE.Vector3) {
    this.group.position.copy(where);
    const wood = made({ lit, shade: this.shade });
    for (const name of [...PARTS, 'tipsL', 'tipsR'] as const) {
      const s = name.endsWith('R') && name !== 'pelvis' ? -1 : 1;
      const kind = CARVED[name] ? name : name.slice(0, -1);
      const [beech, dark = []] = CARVED[kind]!(s);
      const along = kind === 'foot' || kind === 'toes' ? 2 : 1;
      const tone = 0.96 + ((this.pieces.size * 37) % 11) / 130;
      const g = together([...beech.map((b) => dress(b, BEECH, along, tone)), ...dark.map((d) => dress(d, JOINT, 0))], [['position', 3], ['normal', 3], ['tint', 3], ['skin', 4], ['grain', 2]]);
      const mesh = new THREE.Mesh(g, wood);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      const tint = g.attributes.tint as THREE.BufferAttribute;
      tint.setUsage(THREE.DynamicDrawUsage);
      const bare = new Float32Array(tint.array);
      this.pieces.set(name, { mesh, bare, tint, goal: bare, flesh: this.muscles(kind, s, g, beech.reduce((n, b) => n + b.attributes.position!.count, 0)) });
    }
  }

  /** Which corners belong to which muscle, and how much. */
  private muscles(kind: string, s: number, g: THREE.BufferGeometry, corners: number): Piece['flesh'] {
    const p = g.attributes.position!;
    const v = new THREE.Vector3();
    const list: Piece['flesh'] = [];
    for (const [muscle, all] of Object.entries(FLESH) as [Muscle, (typeof FLESH)[Muscle]][]) {
      for (const [on, from, to] of all) {
        if (on !== kind) continue;
        const share = new Float32Array(p.count);
        // What sits to the side of the middle is there twice.
        for (const k of ['pelvis', 'belly', 'chest'].includes(kind) ? [1, -1] : [s]) {
          const line = new THREE.Line3(new THREE.Vector3(from[0] * k, from[1], from[2]), new THREE.Vector3(to[0] * k, to[1], to[2]));
          const near = new THREE.Vector3();
          for (let i = 0; i < corners; i++) {
            v.fromBufferAttribute(p, i);
            const t = line.closestPointToPointParameter(v, true);
            const depth = from[3] + (to[3] - from[3]) * t + 0.0085 - line.at(t, near).distanceTo(v);
            share[i] = Math.max(share[i]!, THREE.MathUtils.smoothstep(depth, -0.0035, 0.0055));
          }
        }
        list.push({ muscle, share });
      }
    }
    return list;
  }

  /** Puts every part where it belongs. */
  put(body: Body): void {
    this.body = body;
    for (const part of PARTS) {
      const { mesh } = this.pieces.get(part)!;
      mesh.position.copy(body[part].at);
      mesh.quaternion.copy(body[part].turn);
    }
    for (const [k, s] of [['L', 1], ['R', -1]] as const) {
      const { mesh } = this.pieces.get(`tips${k}`)!;
      const fingers = body[`fingers${k}`];
      // The tips bend as far as the fingers do.
      const bend = body[`hand${k}`].turn.angleTo(fingers.turn);
      mesh.position.copy(pointOn(fingers, 0, -TIPS, 0));
      mesh.quaternion.copy(fingers.turn).multiply(new THREE.Quaternion().setFromAxisAngle(Z, -s * bend * 0.95));
    }
    const world = (part: Part, i: number) => {
      const [x, y, z] = BULK[part][i]!;
      return pointOn(body[part], x, y, z).add(this.where);
    };
    RODS.forEach(([a, i, b, j, r], k) => {
      const end = world(b, j);
      // A hand that makes a fist is only half as long, and so is a foot that stands on its toes.
      if (a !== b) end.lerp(world(a, a.startsWith('foot') ? 2 : 1), Math.min(1, body[a].turn.angleTo(body[b].turn) / 0.5));
      this.rod(k, world(a, i), end, r);
    });
  }

  private rod(k: number, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
    const { value } = this.shade;
    value[k * 2]!.set(a.x, a.y, a.z, r);
    value[k * 2 + 1]!.set(b.x, b.y, b.z, a.distanceTo(b));
  }

  /** Things keep light away too. Measured the way the figure is, which has to be in its place by now. */
  spare(rods: readonly (readonly [a: THREE.Vector3, b: THREE.Vector3, r: number])[]): void {
    for (let k = 0; k < SPARE; k++) {
      const it = rods[k];
      if (it) this.rod(RODS.length + k, it[0].clone().add(this.where), it[1].clone().add(this.where), it[2]);
      else this.shade.value[(RODS.length + k) * 2]!.w = 0;
    }
    // One ball that is big enough for all of them, and a bit more.
    const middle = this.body.belly.at.clone().add(this.where);
    let far = 0;
    for (const end of this.ends()) far = Math.max(far, end.distanceTo(middle));
    this.shade.value.at(-1)!.set(middle.x, middle.y, middle.z, far + 0.8);
  }

  /** Both ends of every rod there is. */
  private *ends(): Generator<THREE.Vector3> {
    const { value } = this.shade;
    for (let i = 0; i < value.length - 1; i += 2) if (value[i]!.w > 0) for (const { x, y, z } of [value[i]!, value[i + 1]!]) yield point.set(x, y, z);
  }

  /** How much room it takes, with whatever is in its hands. */
  bounds(into: THREE.Box3): THREE.Box3 {
    into.makeEmpty();
    for (const end of this.ends()) into.expandByPoint(end);
    return into.expandByScalar(0.18);
  }

  /** Which muscles work, and how hard: 1 for those it is about, less for those that help. */
  paint(work: Partial<Record<Muscle, number>>): void {
    for (const piece of this.pieces.values()) {
      const goal = new Float32Array(piece.bare);
      for (const { muscle, share } of piece.flesh.toSorted((a, b) => (work[a.muscle] ?? 0) - (work[b.muscle] ?? 0))) {
        const much = work[muscle];
        if (!much) continue;
        const ink = much > 0.6 ? WORK : HELP;
        const deep = much > 0.6 ? 0.94 : 0.8;
        for (let i = 0; i < share.length; i++) {
          const t = share[i]! * deep;
          if (t) for (let k = 0; k < 3; k++) goal[i * 3 + k] = goal[i * 3 + k]! * (1 - t) + ink[k]! * t;
        }
      }
      piece.goal = goal;
    }
    this.painting = 0;
  }

  /** Colours come and go within a moment. True while they do. */
  update(dt: number): boolean {
    if (this.painting >= 1) return false;
    this.painting = Math.min(1, this.painting + dt / 0.7);
    const t = this.painting >= 1 ? 1 : 1 - Math.exp(-dt * 6);
    for (const { tint, goal } of this.pieces.values()) {
      const now = tint.array as Float32Array;
      for (let i = 0; i < now.length; i++) now[i] = now[i]! + (goal[i]! - now[i]!) * t;
      tint.needsUpdate = true;
    }
    return true;
  }
}
