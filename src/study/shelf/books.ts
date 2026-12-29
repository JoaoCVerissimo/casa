import * as THREE from 'three';
import { bookShape } from '../../casa/books';
import { solid } from '../../casa/shadow';
import { dice } from '../../lib/dice';
import { onWall, SET_BACK } from '../plan';
import { shareOf } from '../shelving';
import { made } from '../stuff';
import { arrange, chart, months, reading, type Order, type Standing } from './layout';
import { books as read, GOLD, volumes } from './volumes';

const FACE = '"EB Garamond Variable", Garamond, serif';
const PAGES = '#dcc99c';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Books that are drawn together. The covers and the pages inside them may be two things, but they always go together. */
class Set {
  private sheet: THREE.InstancedBufferAttribute;

  constructor(private parts: THREE.InstancedMesh[]) {
    this.sheet = new THREE.InstancedBufferAttribute(new Float32Array(parts[0]!.count * 4), 4);
    for (const it of parts) {
      it.geometry.setAttribute('sheet', this.sheet);
      it.frustumCulled = false;
      solid(it);
    }
  }

  /** Stands a book somewhere, pulled out and lifted by so many metres. */
  put(i: number, s: Standing, out = 0, up = 0, hidden = false): void {
    const at = onWall(s.along + s.wide / 2, s.row.foot + up, -SET_BACK + out);
    const k = hidden ? 0 : 1;
    m.compose(p.set(...at), still, size.set(s.wide * k, s.high * k, s.deep * k));
    for (const it of this.parts) {
      it.setMatrixAt(i, m);
      it.instanceMatrix.needsUpdate = true;
    }
    this.sheet.setXYZW(i, ...shareOf(s.row, s.along, s.along + s.wide, s.high));
    this.sheet.needsUpdate = true;
  }
}
const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const size = new THREE.Vector3();
const still = new THREE.Quaternion();
const colour = new THREE.Color();

/** What is left of a colour that has faded. */
const PAPER = new THREE.Color(0.62, 0.5, 0.33);
/** The months have been out in the light for longer than the volumes, so their leather is lighter. It makes the chart stand out from across the room. */
const WORN = 1.28;

/** The months are bound the way the old books around them are. All of them have as many bands, so the gold on them follows the chart. */
function monthly(): THREE.InstancedMesh {
  const shape = bookShape(6, 0.02);
  const random = dice(2019);
  // Five parts and no label, and no gold where there is no space for it.
  shape.setAttribute('book', new THREE.InstancedBufferAttribute(new Float32Array(months.flatMap(({ high }) => [0.39, random(), high > 0.2 ? 1 : high > 0.1 ? 0.5 : 0, high])), 4));
  return new THREE.InstancedMesh(shape, made({ bound: true }), months.length);
}

/** Leather has pores, and no two spots of it are quite as dark. */
function pores(): HTMLCanvasElement {
  const it = document.createElement('canvas');
  it.width = it.height = 192;
  const g = it.getContext('2d')!;
  const random = dice(7);
  for (let i = 0; i < 2600; i++) {
    const [x, y, r] = [random() * 192, random() * 192, 0.5 + random() * 1.5];
    g.fillStyle = random() < 0.55 ? `rgb(0 0 0 / ${0.05 + random() * 0.12})` : `rgb(255 226 184 / ${0.02 + random() * 0.05})`;
    g.fillRect(x, y, r * 1.7, r);
  }
  return it;
}

/** What a bookbinder does to a spine: a raised band above the title and one below, and gold on both sides of them. Everything is in millimetres. */
const HEAD = 17;
const FOOT = 45;
interface Spine {
  colour: string;
  ink: string;
  title: string;
  /** A year at the bottom, and who wrote it, after the title. */
  foot: string;
  by: string;
}
function bind(g: CanvasRenderingContext2D, { colour, ink, title, foot, by }: Spine, [x, y, w, h]: readonly [number, number, number, number], em: number, leather: CanvasPattern): void {
  const leaf = ink === GOLD;
  g.fillStyle = colour;
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
  if (leaf) {
    g.fillStyle = leather;
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    /** Something from one side to the other, lighter or darker from top to bottom. */
    const across = (from: number, to: number, ...stops: [number, string][]) => {
      const fade = g.createLinearGradient(0, y + from * em, 0, y + to * em);
      for (const [at, c] of stops) fade.addColorStop(at, c);
      g.fillStyle = fade;
      g.fillRect(x - 2, y + from * em, w + 4, (to - from) * em);
    };
    const high = h / em;
    // Hands and dust have been at both ends of it.
    across(0, 9, [0, 'rgb(255 224 176 / .2)'], [1, 'rgb(255 224 176 / 0)']);
    across(high - 9, high, [0, 'rgb(0 0 0 / 0)'], [1, 'rgb(0 0 0 / .24)']);
    for (const at of [HEAD, high - FOOT]) {
      across(at - 2.6, at + 2.6, [0, 'rgb(255 232 196 / .1)'], [0.25, 'rgb(255 232 196 / .34)'], [0.6, 'rgb(0 0 0 / 0)'], [1, 'rgb(0 0 0 / .3)']);
      across(at + 2.6, at + 6.4, [0, 'rgb(0 0 0 / .42)'], [1, 'rgb(0 0 0 / 0)']);
    }
    // Gold is brightest where the spine comes closest.
    const gold = g.createLinearGradient(x, 0, x + w, 0);
    for (const [at, c] of [[0.05, '#7d5a1e'], [0.32, '#d8ae57'], [0.47, '#f8e3ab'], [0.62, '#d8ae57'], [0.95, '#7d5a1e']] as const) gold.addColorStop(at, c);
    g.fillStyle = gold;
    for (const at of [4.4, 6.8, HEAD + 7.2, high - FOOT - 5, high - FOOT + 7.2, high - 6.8, high - 4.4]) g.fillRect(x + w * 0.05, y + at * em, w * 0.9, 1.1 * em);
  }
  /** Letters that have been pressed into it, and filled. */
  const press = (text: string, at: number, up: number) => {
    if (leaf) {
      g.fillStyle = 'rgb(0 0 0 / .5)';
      g.fillText(text, at, up + 1.1 * em);
    }
    g.fillStyle = ink;
    g.fillText(text, at, up);
  };
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if (foot) {
    const px = Math.min(23 * em, w * 0.42);
    g.font = `500 ${px}px ${FACE}`;
    press(foot, x + w / 2, y + h - (FOOT / 2 - 1.5) * em + px * 0.31);
  }
  const [above, below] = leaf ? [HEAD + 12, FOOT + 9] : [18, 18];
  const room = h - (above + below) * em;
  let px = Math.min(34 * em, w * 0.6);
  const [upright, slanted] = [() => `500 ${px}px ${FACE}`, () => `italic 400 ${px * 0.82}px ${FACE}`];
  const author = by ? `  ${by}` : '';
  g.font = upright();
  let full = g.measureText(title).width;
  g.font = slanted();
  full += author ? g.measureText(author).width : 0;
  if (full > room) px *= room / full;
  g.save();
  g.translate(x + w / 2, y + above * em);
  g.rotate(-Math.PI / 2);
  g.textAlign = 'right';
  g.font = slanted();
  const last = author ? g.measureText(author).width : 0;
  if (author) press(author, 0, px * 0.29);
  g.font = upright();
  press(title, -last, px * 0.29);
  g.restore();
}

/** Prints every spine on one sheet, and says which part of it belongs to whom. */
function print(): { map: THREE.CanvasTexture; tiles: number[] } {
  const spines = [
    ...volumes.map((v, i) => ({ ...arrange('date').standing[i]!, colour: v.colour, ink: GOLD, title: v.spine, foot: v.from.slice(0, 4), by: '' })),
    ...reading.map((s, i) => ({ ...s, colour: '#e0cfa6', ink: '#23160d', title: read[i]!.title, foot: '', by: read[i]!.author })),
  ];
  const wide = 2048;
  let scale = 1500;
  let high = 0;
  let spots: (readonly [x: number, y: number, w: number, h: number])[] = [];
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
      const spot = [x + 2, y + 2, w, h] as const;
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
  const leather = g.createPattern(pores(), 'repeat')!;
  spines.forEach((s, i) => bind(g, s, spots[i]!, scale / 1000, leather));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { map, tiles: spots.flatMap(([x, y, w, h]) => [x / wide, 1 - (y + h) / high, w / wide, h / high]) };
}

const LIFT = 0.045;

/** Everything on the shelf that has a colour. */
export class Shelf {
  readonly group = new THREE.Group();
  private row: Set;
  private pile: Set;
  private spines: THREE.InstancedMesh;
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
  private restless = true;

  constructor() {
    this.spines = monthly();
    this.row = new Set([this.spines]);
    const many = volumes.length + reading.length;
    const { map, tiles } = print();
    const covers = new THREE.InstancedMesh(bookShape(6, 0.035, 'cover'), made({ map, tiles: true, lit: 'books', skin: { colour: '#ffffff', grain: 'leather', depth: 0, gloss: 0.34 } }), many);
    covers.geometry.setAttribute('tile', new THREE.InstancedBufferAttribute(new Float32Array(tiles), 4));
    const pages = new THREE.InstancedMesh(bookShape(1, 0.035, 'pages'), made({ colour: PAGES, lit: 'books' }), many);
    this.pile = new Set([covers, pages]);
    this.group.add(this.spines, covers, pages);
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
      this.spines.setColorAt(i, colour.set(k.colour).multiplyScalar(WORN).lerp(PAPER, 1 - ease(this.pale, this.paleGoal, i, 10)));
      u += wide;
    });
    this.spines.instanceColor!.needsUpdate = true;

    const flying = this.since < 0.8 + volumes.length * 0.014;
    busy ||= flying;
    this.places().forEach((s, i) => {
      const a = this.from[i]!;
      const t = clamp((this.since - this.now.sequence.indexOf(i) * 0.014) / 0.8);
      // Books that change places come out first, so they do not have to go through each other.
      const hop = flying && Math.abs(a.along - this.now.standing[i]!.along) > 0.002 ? Math.sin(Math.PI * t) * (0.1 + (i % 5) * 0.045) : 0;
      this.pile.put(i, s, ease(this.pull, this.goal, n + i, 14) + hop, hop * 0.22, this.out === i);
    });
    reading.forEach((s, k) => this.pile.put(volumes.length + k, s, ease(this.pull, this.goal, n + volumes.length + k, 14)));
    this.restless = busy;
    return true;
  }
}
