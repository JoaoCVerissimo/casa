/**
 * Works out how light settles in a room and writes it to `src/<room>/light.webp`.
 *
 * Every visible side of every box in `src/<room>/plan.ts` gets a grid of points, and everything that
 * is carved or turned gets one in each corner. Each point looks for the lights in the room, and then
 * at everything around it a few times over, so light that bounces off a wall ends up on the floor.
 * The browser only has to look the answer up.
 *
 * Run `pnpm bake library` after moving anything in the library, `pnpm bake workshop` for the
 * workshop, or `pnpm bake` for the whole house. A room takes about half a minute.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import sharp from 'sharp';
import { AXES, SHEET, SIDES, type Plan, type Side, type Vec } from '../src/casa/plan.ts';
import { whiteOf } from '../src/casa/skins.ts';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const room: string | undefined = isMainThread ? process.argv[2] : (workerData as { room: string }).room;
if (!room) {
  // The whole house, one room after the other.
  for (const name of readdirSync(src)) {
    if (name === 'casa' || !existsSync(`${src}${name}/plan.ts`)) continue;
    console.log(`\n${name}`);
    const { status } = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), name], { stdio: 'inherit' });
    if (status) process.exit(status);
  }
  process.exit();
}

const { plan } = (await import(`${src}${room}/plan.ts`)) as { plan: Plan };
const { boxes, patches, walls, lights, channels, high: SHEET_HIGH } = plan;
const points = plan.points();
const PROBES = plan.probes();

/** Kinds of light. Each one is kept on its own, so that the browser can turn it up and down. */
const LIGHTS = lights.length;
const LOOKS = Number(process.env.LOOKS ?? 768);
const BOUNCES = 5;

/* The points ---------------------------------------------------------------------------------- */

const start: number[] = [];
let count = 0;
for (const p of patches) {
  start.push(count);
  count += p.w * p.h;
}
/** The points that do not belong to a box come after all the others. */
const loose = count;
count += points.length;

const outwards = (side: Side): Vec => {
  const n: Vec = [0, 0, 0];
  n['xyz'.indexOf(side.toLowerCase())] = side === side.toUpperCase() ? 1 : -1;
  return n;
};
const turned = ([x, y, z]: Vec, turn: number): Vec => [x * Math.cos(turn) + z * Math.sin(turn), y, -x * Math.sin(turn) + z * Math.cos(turn)];

/** Where point `i, j` of a patch is, and which way it faces. */
/** Where in its cell a point can be. The middle is best, but sometimes something is nailed onto it. */
const SPOTS = [[0.5, 0.5], [0.5, 0.93], [0.5, 0.07], [0.07, 0.5], [0.93, 0.5], [0.07, 0.93], [0.93, 0.93], [0.07, 0.07], [0.93, 0.07]] as const;
const COVERED = 255;

function pointOf(p: (typeof patches)[number], i: number, j: number, spot = 0): { at: Vec; normal: Vec } {
  const b = boxes[p.box]!;
  const [across, up] = AXES[p.side];
  const n = outwards(p.side);
  const local: Vec = [0, 0, 0];
  const [di, dj] = SPOTS[spot] ?? SPOTS[0];
  local[across] = ((i + di) / p.w - 0.5) * b.size[across]!;
  local[up] = ((j + dj) / p.h - 0.5) * b.size[up]!;
  const face = n.findIndex((v) => v !== 0);
  local[face] = n[face]! * (b.size[face]! / 2 + 0.0015);
  const moved = turned(local, b.turn);
  return { at: [b.at[0] + moved[0], b.at[1] + moved[1], b.at[2] + moved[2]], normal: turned(n, b.turn) };
}

/* Finding what a ray hits --------------------------------------------------------------------- */

const N = boxes.length;
const mid = new Float64Array(N * 3);
const half = new Float64Array(N * 3);
const cosT = new Float64Array(N);
const sinT = new Float64Array(N);
boxes.forEach((b, i) => {
  for (let k = 0; k < 3; k++) {
    mid[i * 3 + k] = b.at[k]!;
    half[i * 3 + k] = b.size[k]! / 2;
  }
  cosT[i] = Math.cos(b.turn);
  sinT[i] = Math.sin(b.turn);
});
/** Which boxes have holes in them. */
const holes = boxes.map((b) => (b.tag ? plan.holes[b.tag] : undefined));

const CELL = 0.5;
const low: Vec = [walls.west - 1.1, -0.2, walls.north - 1.1];
const cells: Vec = [Math.ceil((walls.east - walls.west + 2.2) / CELL), Math.ceil((walls.top + 0.6) / CELL), Math.ceil((walls.south - walls.north + 2.2) / CELL)];
const lists: number[][] = Array.from({ length: cells[0] * cells[1] * cells[2] }, () => []);
boxes.forEach((b, i) => {
  const reach: Vec = [
    (Math.abs(b.size[0] * cosT[i]!) + Math.abs(b.size[2] * sinT[i]!)) / 2, b.size[1] / 2,
    (Math.abs(b.size[2] * cosT[i]!) + Math.abs(b.size[0] * sinT[i]!)) / 2,
  ];
  const from = reach.map((r, k) => Math.max(0, Math.floor((b.at[k]! - r - low[k]!) / CELL - 1e-6)));
  const to = reach.map((r, k) => Math.min(cells[k]! - 1, Math.floor((b.at[k]! + r - low[k]!) / CELL + 1e-6)));
  for (let x = from[0]!; x <= to[0]!; x++)
    for (let y = from[1]!; y <= to[1]!; y++)
      for (let z = from[2]!; z <= to[2]!; z++) lists[(x * cells[1] + y) * cells[2] + z]!.push(i);
});
const first = new Int32Array(lists.length + 1);
lists.forEach((l, i) => (first[i + 1] = first[i]! + l.length));
const inCell = Int32Array.from(lists.flat());

const seen = new Int32Array(N);
let ray = 0;
const hit = { box: -1, side: 0, t: 0, s: 0, u: 0 };

/** Sets `hit` to the nearest thing within `far`, or its box to -1. */
function look(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number, any = false): boolean {
  ray++;
  hit.box = -1;
  hit.t = far;
  let x = Math.floor((ox - low[0]) / CELL);
  let y = Math.floor((oy - low[1]) / CELL);
  let z = Math.floor((oz - low[2]) / CELL);
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  const sz = dz > 0 ? 1 : -1;
  const ix = 1 / (dx || 1e-12);
  const iy = 1 / (dy || 1e-12);
  const iz = 1 / (dz || 1e-12);
  let tx = ((x + (sx > 0 ? 1 : 0)) * CELL + low[0] - ox) * ix;
  let ty = ((y + (sy > 0 ? 1 : 0)) * CELL + low[1] - oy) * iy;
  let tz = ((z + (sz > 0 ? 1 : 0)) * CELL + low[2] - oz) * iz;
  for (;;) {
    if (x < 0 || y < 0 || z < 0 || x >= cells[0] || y >= cells[1] || z >= cells[2]) break;
    const cell = (x * cells[1] + y) * cells[2] + z;
    for (let k = first[cell]!; k < first[cell + 1]!; k++) {
      const i = inCell[k]!;
      if (seen[i] === ray) continue;
      seen[i] = ray;
      let px = ox - mid[i * 3]!;
      const py = oy - mid[i * 3 + 1]!;
      let pz = oz - mid[i * 3 + 2]!;
      let vx = dx;
      let vz = dz;
      let wx = ix;
      let wz = iz;
      if (sinT[i] !== 0) {
        const c = cosT[i]!;
        const s = sinT[i]!;
        [px, pz] = [px * c - pz * s, px * s + pz * c];
        [vx, vz] = [vx * c - vz * s, vx * s + vz * c];
        wx = 1 / (vx || 1e-12);
        wz = 1 / (vz || 1e-12);
      }
      const hx = half[i * 3]!;
      const hy = half[i * 3 + 1]!;
      const hz = half[i * 3 + 2]!;
      const ax = -px * wx - hx * Math.abs(wx);
      const ay = -py * iy - hy * Math.abs(iy);
      const az = -pz * wz - hz * Math.abs(wz);
      const near = Math.max(ax, ay, az);
      const end = Math.min(-px * wx + hx * Math.abs(wx), -py * iy + hy * Math.abs(iy), -pz * wz + hz * Math.abs(wz));
      if (near > end || end < 1e-5 || near >= hit.t || near < 0) continue;
      if (holes[i]?.([ox + dx * near, oy + dy * near, oz + dz * near])) continue;
      hit.t = near;
      hit.box = i;
      if (any) return true;
      const qx = px + vx * near;
      const qy = py + dy * near;
      const qz = pz + vz * near;
      if (near === ax) {
        hit.side = vx > 0 ? 0 : 1;
        hit.s = qz / hz;
        hit.u = qy / hy;
      } else if (near === ay) {
        hit.side = dy > 0 ? 2 : 3;
        hit.s = qx / hx;
        hit.u = qz / hz;
      } else {
        hit.side = vz > 0 ? 4 : 5;
        hit.s = qx / hx;
        hit.u = qy / hy;
      }
    }
    const next = Math.min(tx, ty, tz);
    if (hit.t <= next || next > far) break;
    if (next === tx) {
      x += sx;
      tx += CELL * Math.abs(ix);
    } else if (next === ty) {
      y += sy;
      ty += CELL * Math.abs(iy);
    } else {
      z += sz;
      tz += CELL * Math.abs(iz);
    }
  }
  return hit.box >= 0;
}

/* Light straight from the lamps --------------------------------------------------------------- */

function straight(at: Vec, n: Vec, shift: number, into: Float64Array): void {
  const [x, y, z] = at;
  into.fill(0);
  const reach = (px: number, py: number, pz: number): { c: number; d: number; vx: number; vy: number; vz: number } | null => {
    const vx = px - x;
    const vy = py - y;
    const vz = pz - z;
    const d = Math.hypot(vx, vy, vz);
    const c = (vx * n[0] + vy * n[1] + vz * n[2]) / d;
    if (c <= 0.001 || look(x, y, z, vx / d, vy / d, vz / d, d - 0.01, true)) return null;
    return { c, d, vx: vx / d, vy: vy / d, vz: vz / d };
  };

  lights.forEach((some, kind) => {
    let all = 0;
    for (const s of some) {
      let sum = 0;
      if (s.kind === 'disc') {
        // The sky: a disc of even brightness.
        const many = 96;
        for (let k = 0; k < many; k++) {
          const r = s.r * Math.sqrt((k + 0.5) / many);
          const a = (k * 0.6180339887 + shift) * Math.PI * 2;
          const e = reach(s.at[0] + r * Math.cos(a), s.at[1], s.at[2] + r * Math.sin(a));
          if (e) sum += (e.c * e.vy * s.r ** 2) / (e.d ** 2 * many);
        }
      } else if (s.kind === 'pane') {
        const { across: a, up: b, points: [wide, tall] } = s;
        const face: Vec = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const area = Math.hypot(...face);
        for (let k = 0; k < wide * tall; k++) {
          const i = ((k % wide) + ((0.5 + shift + k * 0.7548776662466927) % 1)) / wide - 0.5;
          const j = (Math.floor(k / wide) + ((0.5 + shift + k * 0.5698402909980532) % 1)) / tall - 0.5;
          const e = reach(s.at[0] + a[0] * i + b[0] * j, s.at[1] + a[1] * i + b[1] * j, s.at[2] + a[2] * i + b[2] * j);
          if (!e) continue;
          const leaves = -(e.vx * face[0] + e.vy * face[1] + e.vz * face[2]) / area;
          if (leaves > 0) sum += (e.c * leaves * area) / (Math.PI * Math.max(0.05, e.d ** 2) * wide * tall);
        }
      } else if (s.kind === 'strip') {
        // Looked at in even angles, so that the near end does not drown out the rest.
        const steps = 14;
        const dx = s.along === 0 ? 0 : s.from[0] - x;
        const dy = s.from[1] - y;
        const dz = s.along === 2 ? 0 : s.from[2] - z;
        if (dx * n[0] + dy * n[1] + dz * n[2] < -0.5 * Math.hypot(dx, dy, dz) && Math.abs(n[s.along]!) < 0.5) continue;
        const away = Math.max(0.05, Math.hypot(dx, dy, dz));
        const begin = s.from[s.along]! - at[s.along]!;
        const a = Math.atan(begin / away);
        const b = Math.atan((begin + s.length) / away);
        for (let k = 0; k < steps; k++) {
          const t = away * Math.tan(a + ((k + shift) / steps) * (b - a));
          const p: Vec = [s.from[0], s.from[1], s.from[2]];
          p[s.along] = at[s.along]! + t;
          const e = reach(...p);
          if (!e) continue;
          const leaves = -(e.vx * s.face[0] + e.vy * s.face[1] + e.vz * s.face[2]);
          if (leaves > 0) sum += (e.c * leaves * (b - a)) / (away * steps);
        }
      } else if (s.kind === 'globe') {
        const e = reach(...s.at);
        if (e) sum += e.c / Math.max(0.02, e.d ** 2);
      } else {
        // A shade sends most of the light down, and a little up through the top.
        for (let k = 0; k < 8; k++) {
          const a = ((k + shift) / 8) * Math.PI * 2;
          const down = reach(s.at[0] + 0.07 * Math.cos(a), s.at[1] - 0.1, s.at[2] + 0.07 * Math.sin(a));
          if (down && down.vy > 0) sum += (down.c * down.vy ** 0.6) / (Math.max(0.05, down.d ** 2) * 8);
          const up = reach(s.at[0] + 0.05 * Math.cos(a), s.at[1] + 0.12, s.at[2] + 0.05 * Math.sin(a));
          if (up && up.vy < 0) sum += (0.35 * up.c * -up.vy) / (Math.max(0.05, up.d ** 2) * 8);
        }
      }
      all += sum * (s.power ?? 1);
    }
    into[kind] = all;
  });
}

/* Light from everything else ------------------------------------------------------------------ */

const lookup = new Int32Array(N * 6).fill(-1);
patches.forEach((p, i) => (lookup[p.box * 6 + SIDES.indexOf(p.side)] = i));
const patchW = Int32Array.from(patches, (p) => p.w);
const patchH = Int32Array.from(patches, (p) => p.h);
const patchAt = Int32Array.from(start);
const white = Float64Array.from(boxes, (b) => b.white ?? whiteOf(b.skin));

function around(at: Vec, n: Vec, shift: number, shift2: number, light: Float32Array, looks: number, into: Float64Array): void {
  into.fill(0);
  const ref: Vec = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let tx = ref[1] * n[2] - ref[2] * n[1];
  let ty = ref[2] * n[0] - ref[0] * n[2];
  let tz = ref[0] * n[1] - ref[1] * n[0];
  const l = Math.hypot(tx, ty, tz);
  tx /= l;
  ty /= l;
  tz /= l;
  const bx = n[1] * tz - n[2] * ty;
  const by = n[2] * tx - n[0] * tz;
  const bz = n[0] * ty - n[1] * tx;
  for (let k = 0; k < looks; k++) {
    // A sequence that fills the half-sphere evenly, turned a little differently for every point.
    const u = (0.5 + k * 0.7548776662466927 + shift) % 1;
    const v = (0.5 + k * 0.5698402909980532 + shift2) % 1;
    const r = Math.sqrt(u);
    const a = v * Math.PI * 2;
    const p = r * Math.cos(a);
    const q = r * Math.sin(a);
    const w = Math.sqrt(1 - u);
    if (!look(at[0], at[1], at[2], tx * p + bx * q + n[0] * w, ty * p + by * q + n[1] * w, tz * p + bz * q + n[2] * w, 60)) continue;
    const patch = lookup[hit.box * 6 + hit.side]!;
    if (patch < 0) continue;
    const i = Math.min(patchW[patch]! - 1, Math.max(0, Math.floor((hit.s * 0.5 + 0.5) * patchW[patch]!)));
    const j = Math.min(patchH[patch]! - 1, Math.max(0, Math.floor((hit.u * 0.5 + 0.5) * patchH[patch]!)));
    const from = (patchAt[patch]! + j * patchW[patch]! + i) * LIGHTS;
    const back = white[hit.box]! / looks;
    for (let c = 0; c < LIGHTS; c++) into[c]! += light[from + c]! * back;
  }
}

/** The same scatter for the same point, so passes differ only in what the light has done. */
const hash = (i: number, k: number) => {
  const h = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return h - Math.floor(h);
};

/* Sharing out the work ------------------------------------------------------------------------ */

/** Whether a point is inside a box, like the floor under a cabinet, and so has nothing to say. */
const within = (at: Vec, but = -1) =>
  boxes.some((b, n) => {
    if (n === but || holes[n]?.(at)) return false;
    const [x, y, z] = turned([at[0] - b.at[0], at[1] - b.at[1], at[2] - b.at[2]], -b.turn);
    // Just touching does not count.
    return Math.abs(x) < b.size[0] / 2 - 0.004 && Math.abs(y) < b.size[1] / 2 - 0.004 && Math.abs(z) < b.size[2] / 2 - 0.004;
  });

/** Loose points sit on shapes that are only roughly boxes, so they take a step out into the open. */
function outside({ at, normal }: { at: Vec; normal: Vec }): { at: Vec; normal: Vec; lost: boolean } {
  for (let far = 0.004; far < 0.16; far += 0.02) {
    const there = at.map((v, i) => v + normal[i]! * far) as Vec;
    if (!within(there)) return { at: there, normal, lost: false };
  }
  return { at, normal, lost: true };
}

const HANDFUL = 256;
const jobs = [...patches.map((_, i) => i), ...Array.from({ length: Math.ceil(points.length / HANDFUL) }, (_, i) => patches.length + i)];

if (!isMainThread) {
  const { last, next, wrong } = workerData as { last: SharedArrayBuffer; next: SharedArrayBuffer; wrong: SharedArrayBuffer };
  const before = new Float32Array(last);
  const after = new Float32Array(next);
  const inside = new Uint8Array(wrong);
  const sum = new Float64Array(LIGHTS);
  const measure = (k: number, at: Vec, normal: Vec, pass: number) => {
    if (inside[k] === COVERED) sum.fill(0);
    else if (pass === 0) straight(at, normal, hash(k, 3), sum);
    else around(at, normal, hash(k, 1), hash(k, 2), before, LOOKS, sum);
    for (let c = 0; c < LIGHTS; c++) after[k * LIGHTS + c] = sum[c]!;
  };
  parentPort!.on('message', ({ pass, job }: { pass: number; job: number }) => {
    const p = patches[job];
    if (p) {
      for (let j = 0; j < p.h; j++)
        for (let i = 0; i < p.w; i++) {
          const k = start[job]! + j * p.w + i;
          if (pass === 0) {
            const free = SPOTS.findIndex((_, spot) => {
              const { at } = pointOf(p, i, j, spot);
              return !within(at, p.box) && !holes[p.box]?.(at);
            });
            inside[k] = free < 0 ? COVERED : free;
          }
          const { at, normal } = pointOf(p, i, j, inside[k]);
          measure(k, at, normal, pass);
        }
    } else {
      const from = (job - patches.length) * HANDFUL;
      for (let i = from; i < Math.min(points.length, from + HANDFUL); i++) {
        const { at, normal, lost } = outside(points[i]!);
        inside[loose + i] = lost ? COVERED : 0;
        measure(loose + i, at, normal, pass);
      }
    }
    parentPort!.postMessage(job);
  });
} else {
  const share = (bytes: number) => new SharedArrayBuffer(bytes);
  const last = share(count * LIGHTS * 4);
  const next = share(count * LIGHTS * 4);
  const wrong = share(count);
  const before = new Float32Array(last);
  const after = new Float32Array(next);
  const total = new Float32Array(count * LIGHTS);
  /** What came straight from the lamps. */
  let direct = total;
  const workers = Array.from({ length: Math.max(1, cpus().length - 1) }, () => new Worker(fileURLToPath(import.meta.url), { workerData: { room, last, next, wrong }, execArgv: process.execArgv }));
  const work = (job: number) => (patches[job] ? patchW[job]! * patchH[job]! : HANDFUL);
  const queue = [...jobs].sort((a, b) => work(b) - work(a));

  console.log(`${boxes.length} boxes, ${loose} points on them, ${points.length} on ${plan.pieces.length} pieces, ${workers.length} workers`);
  const began = performance.now();
  for (let pass = 0; pass <= BOUNCES; pass++) {
    let at = 0;
    await Promise.all(workers.map((w) => new Promise<void>((done) => {
      const more = () => {
        if (at >= queue.length) {
          w.off('message', more);
          return done();
        }
        w.postMessage({ pass, job: queue[at++] });
      };
      w.on('message', more);
      more();
    })));
    for (let i = 0; i < total.length; i++) total[i]! += after[i]!;
    if (pass === 0) direct = total.slice();
    before.set(after);
    console.log(`${pass === 0 ? 'lamps' : `bounce ${pass}`}  ${((performance.now() - began) / 1000).toFixed(1)} s`);
  }
  await Promise.all(workers.map((w) => w.terminate()));

  // Points that were inside something take after their neighbours, or they would show as dark specks.
  const buried = new Uint8Array(wrong).map((v) => (v === COVERED ? 1 : 0));
  patches.forEach((p, n) => {
    for (let round = 0; round < 6; round++) {
      const fix: [number, number[]][] = [];
      for (let j = 0; j < p.h; j++)
        for (let i = 0; i < p.w; i++) {
          const k = start[n]! + j * p.w + i;
          if (!buried[k]) continue;
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([a, b]) => [i + a!, j + b!] as const)
            .filter(([a, b]) => a >= 0 && b >= 0 && a < p.w && b < p.h && !buried[start[n]! + b * p.w + a])
            .map(([a, b]) => start[n]! + b * p.w + a);
          if (near.length) fix.push([k, near]);
        }
      if (!fix.length) break;
      for (const [k, near] of fix)
        for (const values of new Set([total, direct]))
          for (let c = 0; c < LIGHTS; c++) values[k * LIGHTS + c] = near.reduce((a, m) => a + values[m * LIGHTS + c]!, 0) / near.length;
      for (const [k] of fix) buried[k] = 0;
    }
  });
  const lost = points.filter((_, i) => buried[loose + i]).length;
  if (lost) console.log(`${lost} corners of pieces are inside something, and stay dark`);

  /** What the sheet keeps, out of everything that is known about a point. */
  const kept = (all: ArrayLike<number>, first: ArrayLike<number>, at: number) =>
    channels.map(([light, part]) => (part === 'all' ? all[at + light]! : part === 'direct' ? first[at + light]! : all[at + light]! - first[at + light]!));

  // How the light is at one point, in six directions, for things that move.
  const probes = Object.fromEntries(Object.entries(PROBES).map(([name, at]) => [name, SIDES.map((side) => {
    const first = new Float64Array(LIGHTS);
    const rest = new Float64Array(LIGHTS);
    straight(at, outwards(side), 0.5, first);
    around(at, outwards(side), 0.5, 0.5, total, 4096, rest);
    return kept(rest.map((v, c) => v + first[c]!), first, 0);
  })]));

  // Two pictures, one above the other, with three kinds of light in each.
  const seen = patches.flatMap((p, n) => (boxes[p.box]!.ghost && boxes[p.box]!.tag !== 'books' ? [] : Array.from({ length: p.w * p.h }, (_, i) => start[n]! + i)));
  const scale = channels.map((_, c) => {
    const values = seen.map((k) => kept(total, direct, k * LIGHTS)[c]!);
    return values.sort((a, b) => a - b)[Math.floor(values.length * 0.9995)]! || 1;
  });
  const pixels = Buffer.alloc(SHEET * SHEET_HIGH * 2 * 3);
  const put = (x: number, y: number, k: number) =>
    kept(total, direct, k * LIGHTS).forEach((v, c) => {
      pixels[((y + (c > 2 ? SHEET_HIGH : 0)) * SHEET + x) * 3 + (c % 3)] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, v) / scale[c]!)));
    });
  patches.forEach((p, n) => {
    for (let j = -1; j <= p.h; j++)
      for (let i = -1; i <= p.w; i++) put(p.x + i, p.y + j, start[n]! + Math.min(p.h - 1, Math.max(0, j)) * p.w + Math.min(p.w - 1, Math.max(0, i)));
  });
  points.forEach((_, i) => put(i % SHEET, plan.row + Math.floor(i / SHEET), loose + i));

  const out = (name: string) => `${src}${room}/${name}`;
  // No number is off by more than one, and the looks around are not that exact either. It saves a fifth of what has to be sent.
  const { size } = await sharp(pixels, { raw: { width: SHEET, height: SHEET_HIGH * 2, channels: 3 } }).webp({ nearLossless: true, quality: 80, effort: 6 }).toFile(out('light.webp'));
  const round = (v: number) => Number(v.toPrecision(4));
  writeFileSync(out('light.json'), `${JSON.stringify({ scale: scale.map(round), probes: Object.fromEntries(Object.entries(probes).map(([k, v]) => [k, v.map((s) => s.map(round))])) }, null, 1).replace(/\n\s{3,}/g, ' ')}\n`);
  console.log(`light.webp ${SHEET} by ${SHEET_HIGH * 2}, ${Math.round(size / 1024)} KB, brightest ${scale.map(round).join(', ')}`);
}
