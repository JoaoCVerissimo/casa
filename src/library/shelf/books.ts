import * as THREE from 'three';
import { bookShape, shareOf } from '../shelving';
import { made } from '../stuff';
import { SET_BACK } from '../plan';
import { arrange, chart, months, reading, type Order, type Standing } from './layout';
import { books as read, volumes } from './volumes';

const FACE = '"EB Garamond Variable", Garamond, serif';
const PAGES = '#fbf5e6';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** A row of books that are drawn together: their covers, and the pages inside them. */
class Set {
  readonly group = new THREE.Group();
  readonly ink: THREE.InstancedBufferAttribute;
  private sheet: THREE.InstancedBufferAttribute;
  private covers: THREE.InstancedMesh;
  private pages: THREE.InstancedMesh;

  constructor(readonly count: number, bulge: number, cover: THREE.Material, extra: (g: THREE.BufferGeometry) => void) {
    this.sheet = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.ink = new THREE.InstancedBufferAttribute(new Float32Array(count * 2).fill(1), 2);
    const shape = (only: 'cover' | 'pages') => {
      const g = bookShape(6, bulge, only);
      g.setAttribute('sheet', this.sheet);
      g.setAttribute('ink', this.ink);
      return g;
    };
    const outside = shape('cover');
    extra(outside);
    this.covers = new THREE.InstancedMesh(outside, cover, count);
    this.pages = new THREE.InstancedMesh(shape('pages'), made({ colour: PAGES, ink: true, lit: 'books' }), count);
    for (const m of [this.covers, this.pages]) {
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
    }
  }

  colour(i: number, c: THREE.ColorRepresentation): void {
    this.covers.setColorAt(i, new THREE.Color(c));
  }

  /** Stands a book somewhere, pulled out and lifted by so many metres. */
  put(i: number, s: Standing, out = 0, up = 0, hidden = false): void {
    const at = s.row.wall.at(s.along + s.wide / 2, s.row.foot + up, -SET_BACK + out);
    const k = hidden ? 0 : 1;
    m.compose(p.set(...at), still, size.set(s.wide * k, s.high * k, s.deep * k));
    this.covers.setMatrixAt(i, m);
    this.pages.setMatrixAt(i, m);
    this.sheet.setXYZW(i, ...shareOf(s.row, s.along, s.along + s.wide, s.high));
    this.covers.instanceMatrix.needsUpdate = this.pages.instanceMatrix.needsUpdate = this.sheet.needsUpdate = true;
  }
}
const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const size = new THREE.Vector3();
const still = new THREE.Quaternion();

/** Prints every spine on one sheet, and says which part of it belongs to whom. */
function print(): { map: THREE.CanvasTexture; tiles: number[] } {
  const spines = [
    ...volumes.map((v, i) => ({ ...arrange('date').standing[i]!, colour: v.colour, ink: v.ink, title: v.spine, foot: v.from.slice(0, 4), by: '' })),
    ...reading.map((s, i) => ({ ...s, colour: '#e6d7ba', ink: '#14110f', title: read[i]!.title, foot: '', by: read[i]!.author })),
  ];
  const wide = 2048;
  let scale = 1500;
  let high = 0;
  let spots: { x: number; y: number; w: number; h: number }[] = [];
  for (;;) {
    let x = 0;
    let y = 0;
    let row = 0;
    spots = spines.map((s) => {
      const w = Math.round(s.wide * scale);
      const h = Math.round(s.high * scale);
      if (x + w + 4 > wide) {
        x = 0;
        y += row + 4;
        row = 0;
      }
      const spot = { x: x + 2, y: y + 2, w, h };
      x += w + 4;
      row = Math.max(row, h);
      return spot;
    });
    high = y + row + 4;
    if (high <= 4096) break;
    scale *= 0.9;
  }
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  const g = canvas.getContext('2d')!;
  spines.forEach((s, i) => {
    const { x, y, w, h } = spots[i]!;
    const em = scale / 1000; // pixels per millimetre
    g.fillStyle = s.colour;
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle = s.ink;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    if (s.foot) {
      g.font = `500 ${Math.min(24 * em, w * 0.42)}px ${FACE}`;
      g.fillText(s.foot, x + w / 2, y + h - 14 * em);
    }
    const room = h - (s.foot ? 62 : 36) * em;
    let px = Math.min(34 * em, w * 0.6);
    g.font = `500 ${px}px ${FACE}`;
    const by = s.by ? `  ${s.by}` : '';
    const width = () => {
      g.font = `500 ${px}px ${FACE}`;
      const title = g.measureText(s.title).width;
      g.font = `italic 400 ${px * 0.82}px ${FACE}`;
      return title + (by ? g.measureText(by).width : 0);
    };
    const full = width();
    if (full > room) px *= room / full;
    g.save();
    g.translate(x + w / 2, y + 18 * em);
    g.rotate(-Math.PI / 2);
    g.textAlign = 'right';
    g.font = `italic 400 ${px * 0.82}px ${FACE}`;
    const last = by ? g.measureText(by).width : 0;
    if (by) g.fillText(by, 0, px * 0.29);
    g.font = `500 ${px}px ${FACE}`;
    g.fillText(s.title, -last, px * 0.29);
    g.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { map, tiles: spots.flatMap(({ x, y, w, h }) => [x / wide, 1 - (y + h) / high, w / wide, h / high]) };
}

const LIFT = 0.045;

/** Everything on the shelf that has a colour. */
export class Shelf {
  readonly group = new THREE.Group();
  private row: Set;
  private pile: Set;
  private now = arrange('date');
  private from: Standing[] = this.now.standing;
  /** Time since the books began to change places, in seconds. */
  private since = Infinity;
  private out = -1;
  /** How far each one is pulled out, in metres: months first, then volumes, then what João reads. */
  private pull: Float32Array;
  private goal: Float32Array;
  /** How strong its colour is. */
  private pale: Float32Array;
  private paleGoal: Float32Array;
  private wides = new Float32Array(months.length).fill(1);
  private wideGoal = new Float32Array(months.length).fill(1);
  /** From 0, blank, to 1, printed. */
  private printed = 1;
  private restless = true;

  constructor() {
    this.row = new Set(months.length, 0.02, made({ colour: '#ffffff', ink: true, lit: 'books' }), () => undefined);
    months.forEach((k, i) => this.row.colour(i, k.colour));
    const { map, tiles } = print();
    this.pile = new Set(volumes.length + reading.length, 0.035, made({ map, ink: true, tiles: true, lit: 'books' }), (g) =>
      g.setAttribute('tile', new THREE.InstancedBufferAttribute(new Float32Array(tiles), 4)));
    this.group.add(this.row.group, this.pile.group);
    const all = months.length + volumes.length + reading.length;
    this.pull = new Float32Array(all);
    this.goal = new Float32Array(all);
    this.pale = new Float32Array(all).fill(1);
    this.paleGoal = new Float32Array(all).fill(1);
    this.update(0, true);
  }

  /** Makes room around the month at this point along the wall, the way books part when you reach for one. */
  reach(along: number | null): number | null {
    if (along === null) {
      this.wideGoal.fill(1);
      this.goal.fill(0, 0, months.length);
      this.restless = true;
      return null;
    }
    const at = Math.min(0.999, Math.max(0, (along - chart.along) / (chart.step * months.length))) * months.length;
    months.forEach((_, i) => (this.wideGoal[i] = 1 + 2.6 * Math.exp(-(((i + 0.5 - at) / 1.9) ** 2) * 2.4)));
    const on = Math.floor(at);
    this.goal.fill(0, 0, months.length);
    this.goal[on] = 0.03;
    this.restless = true;
    return on;
  }

  /** Pulls the months a volume covers, and lets the others go pale. */
  light(volume: number | null): void {
    const v = volume === null ? null : volumes[volume]!;
    months.forEach(({ candle }, i) => {
      const during = !!v && candle.month >= v.from && candle.month <= v.to;
      this.goal[i] = during ? LIFT : 0;
      this.paleGoal[i] = !v || during ? 1 : 0.16;
    });
    this.restless = true;
  }

  /** Tips a book on the lower shelf out a little. */
  tip(i: number | null): void {
    this.goal.fill(0, months.length);
    if (i !== null) this.goal[months.length + i] = 0.06;
    this.restless = true;
  }

  /** Takes a volume off the shelf, or puts it back with null. */
  take(i: number | null): void {
    this.out = i ?? -1;
    this.restless = true;
  }

  arrange(by: Order, still: boolean): void {
    this.from = this.places();
    this.now = arrange(by);
    this.since = still ? Infinity : 0;
    this.restless = true;
  }

  get arrangement() {
    return this.now;
  }

  /** From an empty library, 0, to all the colour there is, 1. */
  print(t: number): void {
    this.printed = t;
    this.restless = true;
  }

  /** Where every volume is at this moment, on its way or not. */
  private places(): Standing[] {
    return this.now.standing.map((to, i) => {
      const a = this.from[i]!;
      const t = smooth(clamp((this.since - this.now.sequence.indexOf(i) * 0.014) / 0.8));
      return t >= 1 ? to : { ...to, along: a.along + (to.along - a.along) * t };
    });
  }

  /** Moves everything along. Returns false when there is nothing left to move. */
  update(dt: number, all = false): boolean {
    if (!this.restless && !all) return false;
    this.since += dt;
    let busy = false;
    const ease = (now: Float32Array, goal: Float32Array, i: number, speed: number) => {
      const d = goal[i]! - now[i]!;
      if (Math.abs(d) < 0.0004) now[i] = goal[i]!;
      else {
        now[i]! += d * (1 - Math.exp(-dt * speed));
        busy = true;
      }
      return now[i]!;
    };

    const n = months.length;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += ease(this.wides, this.wideGoal, i, 18);
    const unit = (chart.step * n) / sum;
    let u = chart.along;
    months.forEach((k, i) => {
      const wide = this.wides[i]! * unit;
      const out = ease(this.pull, this.goal, i, 14);
      this.row.put(i, { row: chart.row, along: u, wide: wide - 0.0012, high: k.high, deep: 0.21 }, out, 0);
      const wet = clamp(this.printed * 2.2 - (i / n) * 1.2);
      this.row.ink.setXY(i, smooth(wet), ease(this.pale, this.paleGoal, i, 10));
      u += wide;
    });
    this.row.ink.needsUpdate = true;

    const flying = this.since < 0.8 + volumes.length * 0.014;
    busy ||= flying;
    this.places().forEach((s, i) => {
      const a = this.from[i]!;
      const t = clamp((this.since - this.now.sequence.indexOf(i) * 0.014) / 0.8);
      // Books that change places come out first, so they do not have to go through each other.
      const hop = flying && Math.abs(a.along - this.now.standing[i]!.along) > 0.002 ? Math.sin(Math.PI * t) * (0.1 + (i % 5) * 0.045) : 0;
      this.pile.put(i, s, ease(this.pull, this.goal, n + i, 14) + hop, hop * 0.22, this.out === i);
      const wet = clamp(this.printed * 2.4 - 0.4 - (this.now.sequence.indexOf(i) / volumes.length));
      this.pile.ink.setXY(i, smooth(wet), 1);
    });
    reading.forEach((s, k) => {
      const i = volumes.length + k;
      this.pile.put(i, s, ease(this.pull, this.goal, n + i, 14));
      this.pile.ink.setXY(i, smooth(clamp(this.printed * 2.4 - 1.4)), 1);
    });
    this.pile.ink.needsUpdate = true;
    this.restless = busy;
    return true;
  }
}
