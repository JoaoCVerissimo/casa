/** Draws the coach with a pen, the way old books about gymnastics did: dark limbs, a little paper showing in between, and red where it works. */
import { Vector3 } from 'three';
import type { Vec } from '../../casa/plan.ts';
import { BULK, FLESH, PARTS, pointOn, type Body, type Muscle, type Part } from './body.ts';
import { BENCH, DOOR, dumbbells, palmOf, TABLE, type Prop } from './move.ts';

/** What it needs of a canvas. */
export interface Pen {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineJoin: CanvasLineJoin;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  fill(): void;
  stroke(): void;
  /** Told what comes next, for whoever wants to know: a muscle, or something else. */
  mark?(muscle?: Muscle): void;
}

/** Where it is looked at from: `turn` degrees around it, 0 from the front and 90 from its left, and `nod` degrees from above. */
export interface Look {
  turn: number;
  nod: number;
  /** Pixels per metre, and where the middle of the mat is in the picture. */
  scale: number;
  x: number;
  y: number;
}

export interface Inks {
  body: string;
  /** Arms and legs on the far side. */
  far: string;
  work: string;
  help: string;
  paper: string;
  thing: string;
}
export const INKS: Inks = { body: '#48291a', far: '#7a5a42', work: '#a3231c', help: '#c0693f', paper: '#f3e6ca', thing: '#b89a6a' };

type P2 = [x: number, y: number];
const RAD = Math.PI / 180;

/** The outline around some circles. */
export function hull(circles: readonly (readonly [x: number, y: number, r: number])[], corners = 16): P2[] {
  const all: P2[] = [];
  for (const [x, y, r] of circles) {
    if (r === 0) all.push([x, y]);
    else for (let i = 0; i < corners; i++) all.push([x + r * Math.cos((i / corners) * Math.PI * 2), y + r * Math.sin((i / corners) * Math.PI * 2)]);
  }
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (points: P2[]) => {
    const out: P2[] = [];
    for (const p of points) {
      while (out.length > 1 && side(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(all), ...half(all.reverse())];
}

/** The directions of the picture: to the right, up, and towards the eye. */
export function axes({ turn, nod }: { turn: number; nod: number }): [right: Vec, up: Vec, near: Vec] {
  const [s, c, sn, cn] = [Math.sin(turn * RAD), Math.cos(turn * RAD), Math.sin(nod * RAD), Math.cos(nod * RAD)];
  return [[c, 0, -s], [-s * sn, cn, -c * sn], [s * cn, sn, c * cn]];
}

/** Draws all of it. `work` says how hard each muscle does: 1 for the ones it is about, less for those that help. */
export function draw(pen: Pen, body: Body, look: Look, work: Partial<Record<Muscle, number>> = {}, props: readonly Prop[] = [], inks: Inks = INKS): void {
  const [right, up, near] = axes(look);
  const dot = (p: Vector3 | Vec, a: Vec) => (Array.isArray(p) ? p[0] * a[0] + p[1] * a[1] + p[2] * a[2] : p.x * a[0] + p.y * a[1] + p.z * a[2]);
  const flat = (p: Vector3 | Vec, r = 0): [number, number, number] => [look.x + dot(p, right) * look.scale, look.y - dot(p, up) * look.scale, r * look.scale];
  const list: { depth: number; outline: P2[]; ink: string; muscle?: Muscle }[] = [];
  const depthOf = (part: Part) => BULK[part].reduce((sum, [x, y, z]) => sum + dot(pointOn(body[part], x, y, z), near), 0) / BULK[part].length;
  // Which arm and which leg are the ones on the far side.
  const far = (['upper', 'thigh'] as const).map((limb) => {
    const [l, r] = [depthOf(`${limb}L`), depthOf(`${limb}R`)];
    return Math.abs(l - r) < 0.06 ? '' : l < r ? 'L' : 'R';
  });

  for (const part of PARTS) {
    const limb = /^(?:upper|fore|hand|fingers)([LR])$/.exec(part) ? 0 : /[LR]$/.test(part) ? 1 : -1;
    list.push({ depth: depthOf(part), outline: hull(BULK[part].map(([x, y, z, r]) => flat(pointOn(body[part], x, y, z), r))), ink: limb >= 0 && far[limb] === part.at(-1) ? inks.far : inks.body });
  }
  for (const [name, share] of Object.entries(work) as [Muscle, number][]) {
    for (const [on, from, to] of FLESH[name]) {
      for (const s of [1, -1]) {
        const part = (on in body ? on : `${on}${s > 0 ? 'L' : 'R'}`) as Part;
        const ends = [from, to].map(([x, y, z, r]) => ({ at: pointOn(body[part], x * s, y, z), r }));
        // On the near side it is painted on top of its part, and on the far side underneath.
        const aside = dot(new Vector3(((from[0] + to[0]) / 2) * s, 0, (from[2] + to[2]) / 2).applyQuaternion(body[part].turn), near);
        list.push({ depth: depthOf(part) + (aside > -0.013 ? 0.0005 : -0.0005), outline: hull(ends.map((b) => flat(b.at, b.r))), ink: share > 0.6 ? inks.work : inks.help, muscle: name });
      }
    }
  }
  const slab = (low: Vec, high: Vec, turn = 0, ink = inks.thing, middleOf?: [number, number]) => {
    const corners: Vec[] = [];
    const [cx, cz] = middleOf ?? [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2];
    for (let i = 0; i < 8; i++) {
      const [x, y, z] = [i & 1 ? high[0] : low[0], i & 2 ? high[1] : low[1], i & 4 ? high[2] : low[2]];
      const [c, s] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
      corners.push([cx + (x - cx) * c + (z - cz) * s, y, cz - (x - cx) * s + (z - cz) * c]);
    }
    list.push({ depth: corners.reduce((sum, p) => sum + dot(p, near), 0) / 8, outline: hull(corners.map((p) => flat(p))), ink });
  };
  const line = (a: Vector3 | Vec, b: Vector3 | Vec, r: number, ink: string, lift = 0) => list.push({ depth: (dot(a, near) + dot(b, near)) / 2 + lift, outline: hull([flat(a, r), flat(b, r)], 10), ink });
  for (const p of props) {
    if (p.kind === 'bench') {
      const [x, z] = p.at;
      const { high, long, deep } = BENCH;
      slab([x - long / 2, high - 0.05, z - deep / 2], [x + long / 2, high, z + deep / 2], p.turn);
      for (const s of [-1, 1]) slab([x + s * (long / 2 - 0.16) - 0.03, 0, z - deep / 2 + 0.03], [x + s * (long / 2 - 0.16) + 0.03, high - 0.05, z + deep / 2 - 0.03], p.turn, inks.thing, [x, z]);
    } else if (p.kind === 'table') {
      const [x, z] = p.at;
      const { high, long, deep, thick } = TABLE;
      slab([x - long / 2, high - thick, z - deep / 2], [x + long / 2, high, z + deep / 2]);
      for (const a of [-1, 1]) for (const b of [-1, 1]) slab([x + a * (long / 2 - 0.05) - 0.03, 0, z + b * (deep / 2 - 0.05) - 0.03], [x + a * (long / 2 - 0.05) + 0.03, high - thick, z + b * (deep / 2 - 0.05) + 0.03]);
    } else if (p.kind === 'door') slab([p.at[0] - DOOR.thick / 2, 0, p.at[1]], [p.at[0] + DOOR.thick / 2, DOOR.high, p.at[1] + DOOR.wide]);
    else if (p.kind === 'wall') slab([-0.6, 0, p.z - 0.04], [0.6, 2, p.z]);
    else if (p.kind === 'dumbbell') {
      for (const { at, way } of dumbbells(body, p)) {
        const [e, f] = [at.clone().addScaledVector(way, 0.085), at.clone().addScaledVector(way, -0.085)];
        line(e, f, 0.014, inks.body, 0.03);
        for (const [q, s] of [[e, 1], [f, -1]] as const) line(q, q.clone().addScaledVector(way, 0.05 * s), 0.05, inks.body, 0.04);
      }
    } else if (p.kind === 'towel') {
      const end = Array.isArray(p.to) ? p.to : p.to.startsWith('hand') ? palmOf(body, p.to.at(-1) as 'L') : pointOn(body[p.to], 0, -0.04, 0.08);
      line(palmOf(body, p.from.at(-1) as 'L'), end, 0.016, inks.thing, 0.02);
    } else line(pointOn(body[p.under], 0, 0, -0.03), pointOn(body[p.under], 0, 0, 0.06), 0.05, inks.thing, -0.2);
  }
  list.sort((a, b) => a.depth - b.depth);
  pen.lineJoin = 'round';
  pen.strokeStyle = inks.paper;
  pen.lineWidth = Math.max(1, look.scale * 0.014);
  for (const { outline, ink, muscle } of list) {
    pen.mark?.(muscle);
    pen.beginPath();
    outline.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.closePath();
    if (!muscle) pen.stroke();
    pen.fillStyle = ink;
    pen.fill();
  }
}
