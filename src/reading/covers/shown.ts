import * as THREE from 'three';
import { SHOWN } from '../plan';
import { made } from '../stuff';
import type { Look } from './look';
import { back, front } from './print';

/** The books that can be read. They stand on the upper shelves with their front to the room, as in a shop. */

/** How much of the picture is for its back, how thick a board is compared with all of it, and how far they lean. */
const [SPINE, BOARD, LEAN] = [0.13, 0.085, -0.17];
/** How far one comes out if somebody points at it. */
const OUT = 0.045;
const [WIDE, HIGH, ACROSS] = [2048, 1296, 6];

/** A closed book one unit wide, high and thick, standing on its foot. Its front is at z = 0, and its back on the left. */
function closed(only: 'cover' | 'pages'): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  type P = [number, number, number];
  const face = (corners: [P, P, P, P], n: P | [P, P, P, P], at?: [number, number][]) => {
    const first = position.length / 3;
    corners.forEach((p, i) => {
      position.push(...p);
      normal.push(...(Array.isArray(n[0]) ? (n as P[])[i]! : (n as P)));
      uv.push(...(at?.[i] ?? [SPINE * 0.05, 0.5]));
    });
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const [inner, edge] = [-0.46, 0.5];
  if (only === 'cover') {
    face([[inner, 0, 0], [edge, 0, 0], [edge, 1, 0], [inner, 1, 0]], [0, 0, 1], [[SPINE, 0], [1, 0], [1, 1], [SPINE, 1]]);
    face([[edge, 0, -1], [inner, 0, -1], [inner, 1, -1], [edge, 1, -1]], [0, 0, -1]);
    for (const [near, far] of [[0, -BOARD], [-1 + BOARD, -1]] as const) {
      face([[edge, 0, near], [edge, 0, far], [edge, 1, far], [edge, 1, near]], [1, 0, 0]);
      face([[inner, 1, near], [edge, 1, near], [edge, 1, far], [inner, 1, far]], [0, 1, 0]);
    }
    // The sides of the boards that look at each other.
    face([[inner, 0, -1 + BOARD], [edge, 0, -1 + BOARD], [edge, 1, -1 + BOARD], [inner, 1, -1 + BOARD]], [0, 0, 1]);
    const many = 6;
    const on = (i: number): [P, P] => {
      const a = (i / many) * Math.PI;
      return [[inner - 0.045 * Math.sin(a), 0, -(1 - Math.cos(a)) / 2], [-Math.sin(a), 0, Math.cos(a)]];
    };
    for (let i = 0; i < many; i++) {
      const [[a, na], [b, nb]] = [on(i + 1), on(i)];
      const s = [1 - (i + 1) / many, 1 - i / many].map((t) => t * SPINE) as [number, number];
      face([a, b, [b[0], 1, b[2]], [a[0], 1, a[2]]], [na, nb, nb, na], [[s[0], 0], [s[1], 0], [s[1], 1], [s[0], 1]]);
      // What closes it at the top.
      face([[a[0], 1, a[2]], [b[0], 1, b[2]], [inner, 1, b[2]], [inner, 1, a[2]]], [0, 1, 0]);
    }
  } else {
    const [low, high, near, far, out] = [0.014, 0.986, -BOARD, -1 + BOARD, 0.478];
    face([[inner, high, near], [out, high, near], [out, high, far], [inner, high, far]], [0, 1, 0]);
    face([[out, low, near], [out, low, far], [out, high, far], [out, high, near]], [1, 0, 0]);
    face([[inner, low, far], [out, low, far], [out, low, near], [inner, low, near]], [0, -1, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

export class Shown {
  readonly group = new THREE.Group();
  looks: readonly Look[] = [];
  /** The one somebody points at. */
  over: string | null = null;
  private away = '';
  private canvas = document.createElement('canvas');
  private map: THREE.CanvasTexture;
  private parts: THREE.InstancedMesh[];
  private out = new Float32Array(SHOWN.length);
  private stale = true;

  constructor() {
    this.canvas.width = WIDE;
    this.canvas.height = HIGH;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    const cell = WIDE / ACROSS;
    const down = Math.floor(HIGH / 3);
    const tiles = SHOWN.map((_, i) => [(i % ACROSS) * cell + 3, Math.floor(i / ACROSS) * down + 3, cell - 6, down - 6] as const);
    const covers = closed('cover');
    covers.setAttribute('tile', new THREE.InstancedBufferAttribute(new Float32Array(tiles.flatMap(([x, y, w, h]) => [x / WIDE, 1 - (y + h) / HIGH, w / WIDE, h / HIGH])), 4));
    this.tiles = tiles;
    const cloth = made({ map: this.map, tiles: true, lit: 'copy', skin: { colour: '#ffffff', grain: 'leather', depth: 0, gloss: 0.2 } });
    this.parts = ([[covers, cloth], [closed('pages'), made({ skin: { colour: '#d9c79c', grain: 'straight', depth: 0.4, gloss: 0 }, lit: 'copy' })]] as const).map(([shape, material]) => {
      shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(SHOWN.map((s) => s.spot)), 1));
      const it = new THREE.InstancedMesh(shape, material, SHOWN.length);
      it.frustumCulled = false;
      this.group.add(it);
      return it;
    });
  }
  private tiles: (readonly [number, number, number, number])[];

  /** Puts these on the shelves. One of them lies on the table, so its place stays empty. */
  fill(looks: readonly Look[], away: string): void {
    const same = looks.length === this.looks.length && looks.every((l, i) => l.id === this.looks[i]!.id && l.waiting === this.looks[i]!.waiting && l.title === this.looks[i]!.title);
    this.away = away;
    this.stale = true;
    if (same) return;
    this.looks = looks.slice(0, SHOWN.length);
    const g = this.canvas.getContext('2d')!;
    this.looks.forEach((look, i) => {
      const [x, y, w, h] = this.tiles[i]!;
      const spine = Math.round(w * SPINE);
      back(g, look, x, y, spine, h);
      front(g, look, x + spine, y, w - spine, h);
    });
    this.map.needsUpdate = true;
  }

  private place = new THREE.Object3D();
  private put(i: number): THREE.Object3D {
    const look = this.looks[i];
    const { at } = SHOWN[i]!;
    const { place } = this;
    const there = look && look.id !== this.away;
    const out = this.out[i]! * OUT;
    place.position.set(at[0], at[1] + out * 0.2, at[2] + out);
    place.rotation.x = LEAN * (1 - this.out[i]! * 0.55);
    if (look) place.scale.set(look.wide, look.high, look.waiting ? 0.004 : look.thick);
    if (!there) place.scale.setScalar(1e-5);
    place.updateMatrix();
    return place;
  }

  /** Which one a ray hits first. */
  hit(ray: THREE.Ray): string | null {
    const [local, box, spot] = [new THREE.Ray(), new THREE.Box3(new THREE.Vector3(-0.5, 0, -1), new THREE.Vector3(0.5, 1, 0)), new THREE.Vector3()];
    for (let i = 0; i < this.looks.length; i++) {
      if (this.looks[i]!.id === this.away) continue;
      const back = this.put(i).matrix.clone().invert();
      if (local.copy(ray).applyMatrix4(back).intersectBox(box, spot)) return this.looks[i]!.id;
    }
    return null;
  }

  /** Moves them along. False if there is nothing left to move. */
  update(dt: number): boolean {
    let busy = this.stale;
    this.looks.forEach((look, i) => {
      const goal = look.id === this.over && !look.waiting ? 1 : 0;
      const gap = goal - this.out[i]!;
      if (!gap) return;
      busy = true;
      this.out[i] = Math.abs(gap) < 0.004 ? goal : this.out[i]! + gap * (1 - Math.exp(-dt * 13));
    });
    if (!busy) return false;
    this.stale = false;
    for (let i = 0; i < SHOWN.length; i++) {
      const { matrix } = this.put(i);
      for (const it of this.parts) it.setMatrixAt(i, matrix);
    }
    for (const it of this.parts) it.instanceMatrix.needsUpdate = true;
    return true;
  }
}
