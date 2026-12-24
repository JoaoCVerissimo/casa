import * as THREE from 'three';
import { decal } from '../casa/shell';
import type { Stage } from '../casa/stage';
import { Drums, GLYPHS, type Line, PRICES, WIDE, WORDS } from './flaps';
import { headings, TYPE, types } from './patterns';
import { BOARD, cellAt, COLUMNS, FACE, GLIMPSES, plan } from './plan';
import { made } from './stuff';

const ACROSS = WIDE.reduce((sum, n) => sum + n, 0);
const ALL = BOARD.rows * ACROSS;
/** Half a flap, a bit smaller than the space it has. */
const HALF = BOARD.high / 2;
/** How far in front of the board they hang. */
const OUT = 0.012;

/** What a change looks like, multiplied by what is printed there: down, nothing, up. */
const WAYS = { [-1]: new THREE.Color(1, 0.42, 0.31), 0: new THREE.Color(0.8, 0.78, 0.74), 1: new THREE.Color(0.6, 0.9, 0.52) } as const;
const WHITE = new THREE.Color(1, 1, 1);

/** Where a letter is on the picture they are all printed from. Its upper half, or the lower one. */
function tileOf(letter: string, upper: boolean): [number, number, number, number] {
  const { across, down, wide, high } = TYPE;
  const i = Math.max(0, GLYPHS.indexOf(letter));
  const [w, h] = [1 / across, 1 / down];
  // A hair less than all of it, so that nothing of its neighbour shows.
  const [dx, dy] = [0.8 / (across * wide), 0.8 / (down * high)];
  return [(i % across) * w + dx, 1 - (Math.floor(i / across) + (upper ? 0.5 : 1)) * h + dy, w - dx * 2, h / 2 - dy * 2];
}

/** A pile of small plates that are all printed from the same picture. */
class Plates {
  readonly mesh: THREE.InstancedMesh;
  readonly tile: THREE.InstancedBufferAttribute;
  readonly point: THREE.InstancedBufferAttribute;

  constructor(many: number, material: THREE.Material) {
    const shape = new THREE.PlaneGeometry(BOARD.wide, HALF);
    this.tile = new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4);
    this.point = new THREE.InstancedBufferAttribute(new Float32Array(many), 1);
    shape.setAttribute('tile', this.tile);
    shape.setAttribute('point', this.point);
    this.mesh = new THREE.InstancedMesh(shape, material, many);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(many * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
  }

  print(i: number, letter: string, upper: boolean): void {
    this.tile.array.set(tileOf(letter, upper), i * 4);
    this.tile.needsUpdate = true;
  }

  tint(i: number, colour: THREE.Color, shade = 1): void {
    const { array } = this.mesh.instanceColor!;
    array[i * 3] = colour.r * shade;
    array[i * 3 + 1] = colour.g * shade;
    array[i * 3 + 2] = colour.b * shade;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** The board on the wall. It says what `flaps.ts` tells it to. */
export class Board {
  readonly drums = new Drums(BOARD.rows, [...Array.from({ length: WIDE[0] + WIDE[1] }, () => WORDS), ...Array.from({ length: WIDE[2] + WIDE[3] }, () => PRICES)]);
  /** Two halves for each letter, and one more for everything that is falling. */
  private plates: Plates;
  private flaps: Plates;
  private ways = new Int8Array(BOARD.rows);
  private box = new THREE.Box3();
  /** The line somebody points at, and those that have to look different because of that. */
  private over: number | null = null;
  private stale = new Set<number>();
  private p = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private there = new THREE.Matrix4();
  private turn = new THREE.Matrix4();

  constructor(stage: Stage) {
    const material = made({ map: types(GLYPHS), tiles: true, lit: 'copy' });
    this.plates = new Plates(ALL * 2, material);
    this.flaps = new Plates(ALL, material);
    for (let cell = 0; cell < ALL; cell++) {
      const [x, y] = this.at(cell);
      for (const upper of [true, false]) {
        const i = cell * 2 + (upper ? 0 : 1);
        this.plates.mesh.setMatrixAt(i, this.m.makeTranslation(x, y + (upper ? HALF : -HALF) / 2, BOARD.z + OUT));
        this.plates.point.array[i] = this.glimpse(cell);
        this.plates.print(i, ' ', upper);
      }
    }
    this.flaps.mesh.count = 0;
    for (const { mesh } of [this.plates, this.flaps]) stage.scene.add(mesh);

    // What the columns are, in gold.
    const i = plan.boxes.findIndex((b) => b.tag === 'board');
    const wide = FACE.half * 2;
    const [t0, t1] = [(BOARD.top + 0.022 - FACE.low) / (FACE.high - FACE.low), (FACE.high - 0.03 - FACE.low) / (FACE.high - FACE.low)];
    const names = (['Symbol', 'Name', 'Price', 'In a day'] as const).map((text, k) => {
      const [from, to] = COLUMNS[k]!;
      const align = k > 1 ? ('right' as const) : ('left' as const);
      return { text, align, at: ((align === 'left' ? from + 0.012 : to - 0.012) - BOARD.x + FACE.half) / wide };
    });
    stage.scene.add(new THREE.Mesh(decal(plan, i, 'Z', [0, t0, 1, t1], 0.001), made({ map: headings(names, wide, (t1 - t0) * (FACE.high - FACE.low)) })));
  }

  private at(cell: number): [x: number, y: number] {
    return cellAt(Math.floor(cell / ACROSS), cell % ACROSS);
  }
  /** Which light is closest to a letter. */
  private glimpse(cell: number): number {
    const [x] = this.at(cell);
    const row = GLIMPSES[Math.floor(cell / ACROSS)]!;
    const k = ((x - BOARD.x) / (COLUMNS.at(-1)![1] - COLUMNS[0]![0]) + 0.5) * row.length;
    return row[Math.min(row.length - 1, Math.max(0, Math.floor(k)))]!;
  }
  private colour(cell: number): THREE.Color {
    return cell % ACROSS < ACROSS - WIDE[3] ? WHITE : WAYS[this.ways[Math.floor(cell / ACROSS)] as -1 | 0 | 1];
  }

  /** Says what should be on it. Every line begins a moment after the one above it. */
  show(lines: readonly Line[]): void {
    for (let row = 0; row < BOARD.rows; row++) {
      const { text, way } = lines[row] ?? { text: '', way: 0 };
      // Zero is not a direction, but whoever goes blank keeps the colour until it is gone.
      if (text.trim() && this.ways[row] !== way) {
        this.ways[row] = way;
        // Some of the letters may be the same as before. They do not move, but they need the other colour as well.
        this.stale.add(row);
      }
      this.drums.write(row, text, row * 0.07);
    }
  }

  /** Somebody points at a line, or at none of them any more. It gets a little more light. */
  point(row: number | null): void {
    if (row === this.over) return;
    for (const r of [row, this.over]) if (r !== null) this.stale.add(r);
    this.over = row;
  }
  private bright(cell: number): number {
    return Math.floor(cell / ACROSS) === this.over ? 1.45 : 1;
  }

  /** What is printed on the two halves behind a letter's flap. */
  private lay(cell: number): void {
    const falls = this.drums.falls(cell);
    this.plates.print(cell * 2, this.drums.letter(cell, falls ? 1 : 0), true);
    this.plates.print(cell * 2 + 1, this.drums.letter(cell), false);
    for (const i of [0, 1]) this.plates.tint(cell * 2 + i, this.colour(cell), this.bright(cell));
  }

  /** The part of the wall that has changed gets larger by one letter, and everything that sticks out while it falls. */
  private grow(cell: number): void {
    const [x, y] = this.at(cell);
    this.box.expandByPoint(this.p.set(x - BOARD.wide, y - BOARD.high * 0.6, BOARD.z));
    this.box.expandByPoint(this.p.set(x + BOARD.wide, y + BOARD.high * 0.6, BOARD.z + HALF + OUT));
  }

  /** Lets the flaps fall. Gives back where something has changed, if it has. */
  update(dt: number, still = false): THREE.Box3 | false {
    const { drums, flaps, box, stale } = this;
    if (!drums.moving.size && !stale.size) return false;
    box.makeEmpty();
    for (const row of stale)
      for (let cell = row * ACROSS; cell < (row + 1) * ACROSS; cell++) {
        this.grow(cell);
        this.lay(cell);
      }
    stale.clear();
    const before = [...drums.moving];
    if (still) drums.finish();
    else drums.step(dt);
    let n = 0;
    for (const cell of before) {
      this.grow(cell);
      this.lay(cell);
      if (!drums.falls(cell)) continue;
      const a = drums.fallen[cell]! ** 1.6 * Math.PI;
      const upper = a < Math.PI / 2;
      const [x, y] = this.at(cell);
      // It hangs on the fold. First we see its front, which leans over, and then its back, which comes down.
      this.turn.makeRotationX(upper ? a : a - Math.PI);
      this.m.makeTranslation(0, (upper ? HALF : -HALF) / 2, 0).premultiply(this.turn).premultiply(this.there.makeTranslation(x, y, BOARD.z + OUT + 0.0015));
      flaps.mesh.setMatrixAt(n, this.m);
      flaps.print(n, drums.letter(cell, upper ? 0 : 1), upper);
      flaps.point.array[n] = this.glimpse(cell);
      flaps.tint(n, this.colour(cell), (upper ? 1 - 0.55 * Math.sin(a) : 1 + 0.5 * Math.sin(a)) * this.bright(cell));
      n++;
    }
    flaps.mesh.count = n;
    flaps.mesh.instanceMatrix.needsUpdate = flaps.point.needsUpdate = true;
    return box;
  }
}
