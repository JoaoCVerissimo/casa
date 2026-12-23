import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Make } from './material';
import { dress, together } from './shell';
import { ball, turned } from './shapes';
import { SKINS, type SkinName } from './skins';

/** A panelled door in its frame. It opens away from the room it belongs to, and hangs on one side. */
export class Door {
  readonly group = new THREE.Group();

  /** `x` is the middle of the opening, `y` the floor, `z` where the leaf hangs, and `hinge` the side it hangs on. */
  constructor(made: Make, lit: number[][], { x, y = 0, z, wide, high, hinge }: { x: number; y?: number; z: number; wide: number; high: number; hinge: 1 | -1 }) {
    const w = wide - 0.012;
    const h = high - 0.012;
    const parts: THREE.BufferGeometry[] = [];
    const board = (x0: number, y0: number, x1: number, y1: number, deep: number, skin: SkinName, along: 0 | 1, soft = 0) => {
      const size = [x1 - x0, y1 - y0, deep] as const;
      const g = soft ? new RoundedBoxGeometry(...size, 2, soft) : new THREE.BoxGeometry(...size);
      parts.push(dress((g as THREE.BufferGeometry).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), SKINS[skin], along, 0.94 + ((parts.length * 37) % 11) / 90));
    };
    const s = 0.105;
    // Uprights and rails, and what they hold in between.
    board(0, 0, s, h, 0.044, 'walnut', 1);
    board(w - s, 0, w, h, 0.044, 'walnut', 1);
    const rails = [[0, 0.2], [0.86, 0.99], [h - 0.12, h]] as const;
    for (const [a, b] of rails) board(s, a, w - s, b, 0.044, 'walnut', 0);
    const m = w / 2;
    board(m - 0.045, 0.2, m + 0.045, h - 0.12, 0.044, 'walnut', 1);
    for (const [a, b] of [[0.2, 0.86], [0.99, h - 0.12]] as const) {
      for (const [l, r] of [[s, m - 0.045], [m + 0.045, w - s]] as const) {
        board(l, a, r, b, 0.018, 'dark', 1);
        board(l + 0.035, a + 0.035, r - 0.035, b - 0.035, 0.036, 'panel', 1, 0.008);
      }
    }
    for (const side of [-1, 1]) {
      const knob = turned([[0.034, 0], [0.034, 0.004], [0.012, 0.008], [0.01, 0.026], [0.026, 0.038], [0.03, 0.05], [0.022, 0.062], [0, 0.066]], 20).rotateX((side * Math.PI) / 2);
      parts.push(dress(knob.translate(w - 0.055, 0.96, side * 0.022), SKINS.brass));
    }
    for (const up of [0.25, 1.05, h - 0.25]) parts.push(dress(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 10).translate(-0.004, up, 0.022), SKINS.brass), dress(ball(0.011, 8, 6).translate(-0.004, up + 0.06, 0.022), SKINS.brass));
    const leaf = new THREE.Mesh(together(parts, [['position', 3], ['normal', 3], ['tint', 3], ['skin', 4], ['grain', 2]]), made({ lit }));
    if (hinge > 0) {
      // The same door, the other way around.
      leaf.rotation.y = Math.PI;
    }
    leaf.castShadow = leaf.receiveShadow = true;
    this.group.position.set(x + (hinge * wide) / 2 - hinge * 0.006, y + 0.008, z);
    this.group.add(leaf);
    this.hinge = hinge;
  }

  private hinge: 1 | -1;
  private at = 0;

  /** From shut, 0, to wide open, 1. */
  get open(): number {
    return this.at;
  }
  set open(t: number) {
    this.at = t;
    this.group.rotation.y = -this.hinge * t * 1.72;
  }
}
