import * as THREE from 'three';
import { kraft } from './patterns';
import { LEAN, LOOSE, SHOWN, SLEEVE } from './plan';
import { made } from './stuff';

/** A sleeve that stands on its lower edge. */
export const sleeve = (): THREE.BufferGeometry => new THREE.BoxGeometry(SLEEVE, SLEEVE, 0.0035).translate(0, SLEEVE / 2, -0.00175);

/** How many covers there are across the picture and down, and how large each of them is. The last column is for brown card. */
const [ACROSS, DOWN, SIZE] = [5, 4, 256];

/** All the sleeves nobody can take out: those that face the room from the shelf, and the empty ones in the crates. */
export class Sleeves {
  readonly mesh: THREE.InstancedMesh;
  private map: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = ACROSS * SIZE;
    canvas.height = DOWN * SIZE;
    this.g = canvas.getContext('2d')!;
    // Brown card everywhere, until somebody puts something else there.
    for (let i = 0; i < ACROSS * DOWN; i++) kraft(this.g, (i % ACROSS) * SIZE, Math.floor(i / ACROSS) * SIZE, SIZE, i);
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;

    const all = [...SHOWN.map((s) => ({ ...s, turn: 0, lean: LEAN })), ...LOOSE];
    const shape = sleeve();
    const tiles = new Float32Array(all.length * 4);
    this.mesh = new THREE.InstancedMesh(shape, made({ map: this.map, tiles: true, lit: 'copy' }), all.length);
    const [m, turn] = [new THREE.Matrix4(), new THREE.Euler()];
    all.forEach(({ at, turn: way, lean }, i) => {
      this.mesh.setMatrixAt(i, m.makeRotationFromEuler(turn.set(-lean, way, 0, 'YXZ')).setPosition(...at));
      const k = i < SHOWN.length ? this.placeOf(i) : (i % DOWN) * ACROSS + ACROSS - 1;
      // A hair less than all of it, so that nothing of its neighbour shows up around the edge.
      const [x, y] = [k % ACROSS, DOWN - 1 - Math.floor(k / ACROSS)];
      tiles.set([(x + 0.006) / ACROSS, (y + 0.006) / DOWN, 0.988 / ACROSS, 0.988 / DOWN], i * 4);
    });
    shape.setAttribute('tile', new THREE.InstancedBufferAttribute(tiles, 4));
    shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(all.map((s) => s.spot)), 1));
    this.mesh.frustumCulled = false;
  }

  /** Where in the picture the cover of a place on the shelf is. */
  private placeOf = (i: number): number => i + Math.floor(i / (ACROSS - 1));

  /** Puts a cover on one of the places on the shelf. */
  show(i: number, cover: CanvasImageSource): void {
    if (i >= SHOWN.length) return;
    const k = this.placeOf(i);
    this.g.drawImage(cover, (k % ACROSS) * SIZE, Math.floor(k / ACROSS) * SIZE, SIZE, SIZE);
    this.map.needsUpdate = true;
  }
}
