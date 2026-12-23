import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

/** What animals are made of: bones that bend, and skin around them. */

/** A cut through a limb: its middle, and half as wide and half as high as it is there. */
export type Cut = [at: Vector3, wide: number, high?: number];

/**
 * Two bones in a row, `a` and `b` long, from one point to another. Gives back where the joint between
 * them is, which points towards `pole`. If they are too short they end up in a straight line.
 */
export function bend(from: Vector3, to: Vector3, a: number, b: number, pole: Vector3): Vector3 {
  const way = to.clone().sub(from);
  const far = Math.min(a + b - 1e-5, Math.max(Math.abs(a - b) + 1e-5, way.length()));
  way.normalize();
  const out = pole.clone().addScaledVector(way, -pole.dot(way));
  if (out.lengthSq() < 1e-9) out.set(0, 1, 0).addScaledVector(way, -way.y);
  const along = (a * a - b * b + far * far) / (2 * far);
  return from.clone().addScaledVector(way, along).addScaledVector(out.normalize(), Math.sqrt(Math.max(0, a * a - along * along)));
}

/** A smooth line through four numbers, `t` of the way from the second to the third. `ta`, `tb` and `tc` say how far apart they are. */
const through = (a: number, b: number, c: number, d: number, ta: number, tb: number, tc: number, t: number): number => {
  const m = ((b - a) / ta - (c - a) / (ta + tb) + (c - b) / tb) * tb;
  const n = ((c - b) / tb - (d - b) / (tb + tc) + (d - c) / tc) * tb;
  const [t2, t3] = [t * t, t * t * t];
  return b * (2 * t3 - 3 * t2 + 1) + m * (t3 - 2 * t2 + t) + c * (3 * t2 - 2 * t3) + n * (t3 - t2);
};

/**
 * Skin that moves: tubes, each of them through a few cuts, all in one geometry. A tube has so many
 * rings along it, and every ring has so many corners.
 */
export class Hide {
  readonly geometry = new BufferGeometry();
  private spots: Float32Array;
  private ways: Float32Array;
  private first: number[] = [];

  constructor(private tubes: readonly (readonly [rings: number, around: number])[]) {
    let corners = 0;
    const index: number[] = [];
    for (const [rings, around] of tubes) {
      this.first.push(corners);
      for (let j = 0; j < rings - 1; j++) {
        for (let i = 0; i < around; i++) {
          const next = (i + 1) % around;
          const [a, b, c, d] = [j * around + i, j * around + next, (j + 1) * around + i, (j + 1) * around + next].map((k) => k + corners) as [number, number, number, number];
          index.push(a, b, c, b, d, c);
        }
      }
      corners += rings * around;
    }
    this.spots = new Float32Array(corners * 3);
    this.ways = new Float32Array(corners * 3);
    this.geometry.setAttribute('position', new BufferAttribute(this.spots, 3));
    this.geometry.setAttribute('normal', new BufferAttribute(this.ways, 3));
    this.geometry.setIndex(index);
  }

  /** Pulls a tube over its cuts. `side` points to the side of the first one, and `high` is measured across it. */
  lay(tube: number, cuts: Cut[], side: Vector3): void {
    const [rings, around] = this.tubes[tube]!;
    const start = this.first[tube]! * 3;
    const { spots, ways } = this;
    // The middles, and how wide and high it is there.
    const known = cuts.map(([at, wide, high = wide]) => [at.x, at.y, at.z, wide, high]);
    const lines: number[][] = [];
    for (let j = 0; j < rings; j++) {
      const at = (j / (rings - 1)) * (known.length - 1);
      const i = Math.min(known.length - 2, Math.floor(at));
      const [b, c] = [known[i]!, known[i + 1]!];
      const a = known[i - 1] ?? b.map((v, k) => 2 * v - c[k]!);
      const d = known[i + 2] ?? c.map((v, k) => 2 * v - b[k]!);
      const apart = (p: number[], q: number[]) => Math.sqrt(Math.max(1e-4, Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!)));
      const [ta, tb, tc] = [apart(a, b), apart(b, c), apart(c, d)];
      lines.push(b.map((v, k) => through(a[k]!, v, c[k]!, d[k]!, ta, tb, tc, at - i)));
    }
    const [way, across, up] = [new Vector3(), side.clone(), new Vector3()];
    lines.forEach(([x, y, z, wide, high], j) => {
      const [before, after] = [lines[Math.max(0, j - 1)]!, lines[Math.min(rings - 1, j + 1)]!];
      way.set(after[0]! - before[0]!, after[1]! - before[1]!, after[2]! - before[2]!).normalize();
      // It turns along with the tube, and never more than it has to.
      across.addScaledVector(way, -across.dot(way)).normalize();
      up.crossVectors(way, across);
      for (let i = 0; i < around; i++) {
        const a = (i / around) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * Math.max(0, wide!), Math.sin(a) * Math.max(0, high!)];
        const k = start + (j * around + i) * 3;
        spots[k] = x! + across.x * c + up.x * s;
        spots[k + 1] = y! + across.y * c + up.y * s;
        spots[k + 2] = z! + across.z * c + up.z * s;
      }
    });
    // Which way every corner faces, from its neighbours. At the tips there is nothing around, so they face ahead.
    const [u, v] = [new Vector3(), new Vector3()];
    for (let j = 0; j < rings; j++) {
      const [low, high] = [Math.max(0, j - 1), Math.min(rings - 1, j + 1)];
      for (let i = 0; i < around; i++) {
        const k = start + (j * around + i) * 3;
        const [l, r] = [start + (j * around + ((i + around - 1) % around)) * 3, start + (j * around + ((i + 1) % around)) * 3];
        const [b, f] = [start + (low * around + i) * 3, start + (high * around + i) * 3];
        u.set(spots[r]! - spots[l]!, spots[r + 1]! - spots[l + 1]!, spots[r + 2]! - spots[l + 2]!);
        v.set(spots[f]! - spots[b]!, spots[f + 1]! - spots[b + 1]!, spots[f + 2]! - spots[b + 2]!);
        u.cross(v);
        if (u.lengthSq() < 1e-16) u.copy(v).multiplyScalar(j < rings / 2 ? -1 : 1);
        u.normalize();
        ways[k] = u.x;
        ways[k + 1] = u.y;
        ways[k + 2] = u.z;
      }
    }
  }

  /** Every tube has been laid. */
  done(): void {
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.normal!.needsUpdate = true;
  }

  /** The box around all of it. */
  bounds(into: { min: Vector3; max: Vector3 }): void {
    into.min.setScalar(Infinity);
    into.max.setScalar(-Infinity);
    for (let k = 0; k < this.spots.length; k += 3) {
      const [x, y, z] = [this.spots[k]!, this.spots[k + 1]!, this.spots[k + 2]!];
      into.min.set(Math.min(into.min.x, x), Math.min(into.min.y, y), Math.min(into.min.z, z));
      into.max.set(Math.max(into.max.x, x), Math.max(into.max.y, y), Math.max(into.max.z, z));
    }
  }
}

/** The two cuts that make a round end: `way` points out of it. */
export const tip = (at: Vector3, way: Vector3, wide: number, high = wide, long = wide): [Cut, Cut] => [
  [at.clone().addScaledVector(way, long), 0, 0],
  [at.clone().addScaledVector(way, long * 0.62), wide * 0.74, high * 0.74],
];
