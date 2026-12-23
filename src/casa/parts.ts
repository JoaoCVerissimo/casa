import * as THREE from 'three';
import type { Vec } from './plan';
import { dress, together } from './shell';
import { skinOf, type Skin, type SkinName } from './skins';

/** Puts something together out of many shapes. What moves as one ends up as one mesh. */
export class Parts {
  private list: THREE.BufferGeometry[] = [];

  /** Adds a shape in some skin. `along` is the way the grain runs: 0 for x, 1 for y, 2 for z. */
  add(shape: THREE.BufferGeometry, skin: Skin | SkinName, along: 0 | 1 | 2 = 1): this {
    this.list.push(dress(shape, skinOf(skin), along, 0.95 + ((this.list.length * 37) % 11) / 100));
    return this;
  }

  /** Adds a box between two corners. */
  box(a: Vec, b: Vec, skin: Skin | SkinName, along?: 0 | 1 | 2): this {
    const size = a.map((v, i) => Math.abs(b[i]! - v)) as Vec;
    const long = size.indexOf(Math.max(...size)) as 0 | 1 | 2;
    return this.add(new THREE.BoxGeometry(...size).translate(...(a.map((v, i) => (v + b[i]!) / 2) as Vec)), skin, along ?? long);
  }

  /** All of it, in a material that lets every corner bring its own skin. */
  mesh(material: THREE.Material): THREE.Mesh {
    const it = new THREE.Mesh(together(this.list, [['position', 3], ['normal', 3], ['tint', 3], ['skin', 4], ['grain', 2]]), material);
    it.castShadow = it.receiveShadow = true;
    this.list = [];
    return it;
  }
}
