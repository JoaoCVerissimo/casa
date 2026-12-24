import * as THREE from 'three';
import { Drums, TYPE } from './drums';
import type { Make } from './material';
import type { Vec } from './plan';
import { lettering } from './shell';

/** Letters that flip, like the ones on the board of an old railway station. `drums.ts` is what goes on behind them. */

/** Every letter the board has, on a black flap that is folded in the middle. */
export function types(glyphs: string): THREE.CanvasTexture {
  const { across, down, wide: w, high: h } = TYPE;
  const map = lettering(across * w, down * h, (g) => {
    for (let i = 0; i < across * down; i++) {
      const [x, y] = [(i % across) * w, Math.floor(i / across) * h];
      // The upper half hangs over the lower one, and gets a bit more light.
      for (const [from, a, b] of [[0, '#221c18', '#1a1512'], [h / 2, '#120e0b', '#1c1713']] as const) {
        const flap = g.createLinearGradient(0, y + from, 0, y + from + h / 2);
        flap.addColorStop(0, a);
        flap.addColorStop(from ? 0.3 : 1, b);
        g.fillStyle = flap;
        g.fillRect(x, y + from, w, h / 2);
      }
      const it = glyphs[i] ?? ' ';
      g.save();
      g.translate(x + w / 2, y + h / 2);
      g.font = '600 104px "Besley Variable", "Rockwell", serif';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = '#efe2c6';
      // Wide letters have to pull their elbows in, as on the real ones.
      const wide = g.measureText(it).width;
      g.scale(Math.min(1, (w * 0.84) / wide), 1);
      g.fillText(it, 0, 37);
      g.restore();
      // The fold, and the pins it hangs on.
      g.fillStyle = 'rgb(8 5 3 / .9)';
      g.fillRect(x, y + h / 2 - 1.5, w, 3);
      for (const k of [0, w - 5]) g.fillRect(x + k, y + h / 2 - 9, 5, 18);
    }
  });
  map.anisotropy = 4;
  return map;
}

/** Where a letter is on that picture. Its upper half, or the lower one. */
function tileOf(glyphs: string, letter: string, upper: boolean): [number, number, number, number] {
  const { across, down, wide, high } = TYPE;
  const i = Math.max(0, glyphs.indexOf(letter));
  const [w, h] = [1 / across, 1 / down];
  // A hair less than all of it, so that nothing of its neighbour shows.
  const [dx, dy] = [0.8 / (across * wide), 0.8 / (down * high)];
  return [(i % across) * w + dx, 1 - (Math.floor(i / across) + (upper ? 0.5 : 1)) * h + dy, w - dx * 2, h / 2 - dy * 2];
}

/** A pile of small plates that are all printed from the same picture. */
class Plates {
  readonly mesh: THREE.InstancedMesh;
  readonly point: THREE.InstancedBufferAttribute;
  private tile: THREE.InstancedBufferAttribute;

  constructor(many: number, material: THREE.Material, private glyphs: string, wide: number, high: number) {
    const shape = new THREE.PlaneGeometry(wide, high);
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
    this.tile.array.set(tileOf(this.glyphs, letter, upper), i * 4);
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

/** One letter of a board: where it hangs, which light is closest to it, and what is on its drum. */
export interface Cell {
  at: Vec;
  spot: number;
  drum: string;
}

/** How far in front of the board they hang, in metres. */
const OUT = 0.012;
const WHITE = new THREE.Color(1, 1, 1);

/** All the letters of a board. It says what somebody has written on its `drums`. */
export class Flaps {
  readonly drums: Drums;
  /** Two halves for each letter, and one more for everything that is falling. */
  private plates: Plates;
  private flaps: Plates;
  /** Half a flap, a bit smaller than the space it has. */
  private half: number;
  private stale = new Set<number>();
  private box = new THREE.Box3();
  private p = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private there = new THREE.Matrix4();
  private turn = new THREE.Matrix4();

  /** There are so many letters to a line, and each of them is so `wide` and `high`. `glyphs` is all that is ever printed on them. */
  constructor(scene: THREE.Object3D, made: Make, private cells: readonly Cell[], private across: number, private wide: number, private high: number, glyphs: string) {
    this.drums = new Drums(cells.length / across, across, cells.map(({ drum }) => drum));
    this.half = high / 2;
    const { half } = this;
    const material = made({ map: types(glyphs), tiles: true, lit: 'copy' });
    this.plates = new Plates(cells.length * 2, material, glyphs, wide, half);
    this.flaps = new Plates(cells.length, material, glyphs, wide, half);
    cells.forEach(({ at: [x, y, z], spot }, cell) => {
      for (const upper of [true, false]) {
        const i = cell * 2 + (upper ? 0 : 1);
        this.plates.mesh.setMatrixAt(i, this.m.makeTranslation(x, y + (upper ? half : -half) / 2, z + OUT));
        this.plates.point.array[i] = spot;
        this.plates.print(i, ' ', upper);
      }
    });
    this.flaps.mesh.count = 0;
    for (const { mesh } of [this.plates, this.flaps]) scene.add(mesh);
  }

  /** What colour a letter has, and how much light it gets. */
  colour: (cell: number) => THREE.Color = () => WHITE;
  bright: (cell: number) => number = () => 1;

  /** A line has to look different, even if nothing on it moves. */
  repaint(row: number): void {
    this.stale.add(row);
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
    const [x, y, z] = this.cells[cell]!.at;
    this.box.expandByPoint(this.p.set(x - this.wide, y - this.high * 0.6, z));
    this.box.expandByPoint(this.p.set(x + this.wide, y + this.high * 0.6, z + this.half + OUT));
  }

  /** Lets the flaps fall. Gives back where something has changed, if it has. */
  update(dt: number, still = false): THREE.Box3 | false {
    const { drums, flaps, box, stale, across, half } = this;
    if (!drums.moving.size && !stale.size) return false;
    box.makeEmpty();
    for (const row of stale)
      for (let cell = row * across; cell < (row + 1) * across; cell++) {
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
      const { at: [x, y, z], spot } = this.cells[cell]!;
      // It hangs on the fold. First we see its front, which leans over, and then its back, which comes down.
      this.turn.makeRotationX(upper ? a : a - Math.PI);
      this.m.makeTranslation(0, (upper ? half : -half) / 2, 0).premultiply(this.turn).premultiply(this.there.makeTranslation(x, y, z + OUT + 0.0015));
      flaps.mesh.setMatrixAt(n, this.m);
      flaps.print(n, drums.letter(cell, upper ? 0 : 1), upper);
      flaps.point.array[n] = spot;
      flaps.tint(n, this.colour(cell), (upper ? 1 - 0.55 * Math.sin(a) : 1 + 0.5 * Math.sin(a)) * this.bright(cell));
      n++;
    }
    flaps.mesh.count = n;
    flaps.mesh.instanceMatrix.needsUpdate = flaps.point.needsUpdate = true;
    return box;
  }
}
