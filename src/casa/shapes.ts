import * as THREE from 'three';
import type { Vec } from './plan.ts';

/**
 * Shapes a cabinetmaker, an upholsterer and a brass founder would need. All in metres, standing on y = 0.
 *
 * Every corner has its light measured and gets sent to the graphics card, so none of them is in here twice.
 * All of this happens while somebody waits for the page. That is why the loops over corners are written so plainly.
 */

/** A shape out of nothing but numbers. */
function shaped(position: Float32Array, normal: Float32Array, index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** Takes a shape to where it belongs, once it has been turned around its own upright axis. */
export function moved(g: THREE.BufferGeometry, [x, y, z]: Vec, turn = 0): THREE.BufferGeometry {
  const p = g.attributes.position!.array;
  const n = g.attributes.normal!.array;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (let i = 0; i < p.length; i += 3) {
    const px = p[i]!;
    const pz = p[i + 2]!;
    p[i] = px * c + pz * s + x;
    p[i + 1]! += y;
    p[i + 2] = pz * c - px * s + z;
    if (!turn) continue;
    const nx = n[i]!;
    const nz = n[i + 2]!;
    n[i] = nx * c + nz * s;
    n[i + 2] = nz * c - nx * s;
  }
  g.boundingSphere = g.boundingBox = null;
  return g;
}

/** Makes something once, and hands out copies of it from then on. */
export function copies(make: () => THREE.BufferGeometry): () => THREE.BufferGeometry {
  let first: THREE.BufferGeometry | undefined;
  return () => {
    first ??= make();
    const g = new THREE.BufferGeometry().setIndex(first.index);
    for (const name of ['position', 'normal']) g.setAttribute(name, new THREE.BufferAttribute(first.attributes[name]!.array.slice(), 3));
    return g;
  };
}

/** Turned on a lathe: how far out it is at every height, from the foot up. */
export const turned = (profile: [out: number, up: number][], around = 12): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), around);

/** The same for something with sharp edges, where every step of the profile has to stay as flat as it is. */
export const stepped = (profile: [out: number, up: number][], around = 48): THREE.BufferGeometry =>
  turned(
    profile.flatMap((a, i) => {
      const b = profile[i + 1];
      const far = b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
      if (!b || far < 0.012) return [a];
      const on = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return [a, on(0.003 / far), on(1 - 0.003 / far)];
    }),
    around,
  );

/** A round bar from one point to another. */
export function rod(from: Vec, to: Vec, r: number, around = 8, end = r, steps = 1): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const long = a.distanceTo(b);
  return new THREE.CylinderGeometry(end, r, long, around, steps)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** A bar bent through some points. */
export const bent = (points: Vec[], r: number, steps = 24, around = 8, closed = false): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), steps, r, around, closed);

/** A small knob on the front of something. */
export const knob = (): THREE.BufferGeometry => turned([[0.006, 0], [0.005, 0.008], [0.012, 0.014], [0.0135, 0.02], [0.009, 0.026], [0, 0.0275]], 12).rotateX(Math.PI / 2);

/** Anything stuffed: a box with soft corners, its middle at the origin. */
export function cushion(wide: number, high: number, deep: number, soft: number, steps = 3): THREE.BufferGeometry {
  const r = Math.min(soft, wide / 2.01, high / 2.01, deep / 2.01);
  const half = [wide / 2 - r, high / 2 - r, deep / 2 - r];
  // So many corners along every edge. The middle two are where the flat part begins and ends.
  const n = steps * 2 + 2;
  const position = new Float32Array(6 * n * n * 3);
  const normal = new Float32Array(position.length);
  const index: number[] = [];
  const way = [0, 0, 0];
  const end = [0, 0, 0];
  let at = 0;
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3] as [number, number];
    for (const side of [-1, 1]) {
      const first = at / 3;
      way[axis] = side * steps;
      end[axis] = side;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          way[u] = i <= steps ? i - steps : i - steps - 1;
          way[v] = j <= steps ? j - steps : j - steps - 1;
          end[u] = i <= steps ? -1 : 1;
          end[v] = j <= steps ? -1 : 1;
          const long = Math.hypot(way[0]!, way[1]!, way[2]!);
          for (let k = 0; k < 3; k++) {
            normal[at] = way[k]! / long;
            position[at++] = half[k]! * end[k]! + normal[at - 1]! * r;
          }
          if (i === n - 1 || j === n - 1) continue;
          const a = first + j * n + i;
          if (side > 0) index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
          else index.push(a, a + n + 1, a + 1, a, a + n, a + n + 1);
        }
      }
    }
  }
  return shaped(position, normal, index);
}

/** Leather with buttons in it, the way it is on an old sofa: `across` buttons next to each other, and rows that are shifted by half. Its front looks to z. */
export function tufted(wide: number, high: number, deep: number, across: number): THREE.BufferGeometry {
  const up = Math.max(1, Math.round((high / wide) * across * 1.1));
  const g = new THREE.PlaneGeometry(wide, high, across * 10, up * 10);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [u, v] = [(p.getX(i) / wide + 0.5) * across, (p.getY(i) / high + 0.5) * up];
    // Folds run from button to button, both ways across. Between them it bulges.
    const bulge = Math.sqrt(Math.abs(Math.sin((u + v) * (Math.PI / 2)) * Math.sin((u - v) * (Math.PI / 2))));
    // It is nailed down all around.
    const rim = Math.min(1, Math.min(wide / 2 - Math.abs(p.getX(i)), high / 2 - Math.abs(p.getY(i))) / 0.05);
    p.setZ(i, deep * bulge * (0.35 + 0.65 * rim));
  }
  g.computeVertexNormals();
  return g;
}

/** A flat outline, sawn out of a board. The board lies in x and y and is `deep` thick, half to each side. */
export function sawn(outline: [x: number, y: number][], deep: number, bevel = 0): THREE.BufferGeometry {
  const line = outline.filter(([x, y], i) => Math.hypot(x - outline.at(i - 1)![0], y - outline.at(i - 1)![1]) > 1e-6);
  // Counter-clockwise, seen from the front.
  if (line.reduce((sum, [x, y], i) => sum + line.at(i - 1)![0] * y - x * line.at(i - 1)![1], 0) < 0) line.reverse();
  const many = line.length;
  // How far every corner goes in when the edges next to it go in by 1.
  const give = line.map(([x, y], i) => {
    const [[a, b], [c, d]] = [line.at(i - 1)!, line[(i + 1) % many]!];
    const [before, after] = [Math.hypot(x - a, y - b), Math.hypot(c - x, d - y)];
    const [nx, ny, mx, my] = [(b - y) / before, (x - a) / before, (y - d) / after, (c - x) / after];
    const k = 1 / Math.max(1e-6, 1 + nx * mx + ny * my);
    // Where it is very sharp, the tip stays a bit longer.
    const most = Math.min(1, Math.SQRT2 / (Math.hypot(nx + mx, ny + my) * k));
    return [(nx + mx) * k * most, (ny + my) * k * most] as const;
  });
  const [half, soft] = [deep / 2, bevel * (1 - Math.SQRT1_2)];
  /** From the back to the front: how far in the outline is, and where. */
  const rings: [inside: number, z: number][] = bevel
    ? [[bevel, -half], [soft, soft - half], [0, bevel - half], [0, half - bevel], [soft, half - soft], [bevel, half]]
    : [[0, -half], [0, half]];
  const corner = (i: number, [inside, z]: [number, number]): Vec => [line[i]![0] + give[i]![0] * inside, line[i]![1] + give[i]![1] * inside, z];

  const position = new Float32Array((many * 2 + (rings.length - 1) * many * 4) * 3);
  const normal = new Float32Array(position.length);
  const index: number[] = [];
  let at = 0;
  const add = (p: Vec, n: Vec) => {
    position.set(p, at);
    normal.set(n, at);
    at += 3;
  };
  for (let i = 0; i < many; i++) add(corner(i, rings[0]!), [0, 0, -1]);
  for (let i = 0; i < many; i++) add(corner(i, rings.at(-1)!), [0, 0, 1]);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(line.map(([x, y]) => new THREE.Vector2(x, y)), []) as [number, number, number][])
    index.push(a, c, b, many + a, many + b, many + c);
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < many; i++) {
      const j = (i + 1) % many;
      const [a, b, c, d] = [corner(i, rings[r]!), corner(j, rings[r]!), corner(j, rings[r + 1]!), corner(i, rings[r + 1]!)];
      // Square to both diagonals.
      const [ux, uy, uz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const [vx, vy, vz] = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
      const n: Vec = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const long = Math.hypot(...n) || 1;
      const flat: Vec = [n[0] / long, n[1] / long, n[2] / long];
      const first = at / 3;
      for (const p of [a, b, c, d]) add(p, flat);
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  return shaped(position, normal, index);
}

/** The same shape seen from the inside, for linings and hollows. */
export function inward(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const index = g.index!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  const n = g.attributes.normal!;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

export const ball = (r: number, around = 20, up = 14): THREE.BufferGeometry => new THREE.SphereGeometry(r, around, up);
export const ring = (r: number, thick: number, around = 40, section = 8): THREE.BufferGeometry => new THREE.TorusGeometry(r, thick, section, around);
