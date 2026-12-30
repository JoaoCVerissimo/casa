import * as THREE from 'three';
import type { Make } from './material';
import type { Vec } from './plan';
import { knob } from './shapes';
import type { Stage } from './stage';

/** Small brass knobs on all the doors of a room. Where they are comes from its plan, see `joinery.ts`. */
export function handles(stage: Stage, made: Make, knobs: readonly { at: Vec; spot: number }[]): void {
  const shape = knob();
  shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(knobs.map((k) => k.spot)), 1));
  const all = new THREE.InstancedMesh(shape, made({ skin: 'brass', lit: 'copy' }), knobs.length);
  const m = new THREE.Matrix4();
  knobs.forEach(({ at }, i) => all.setMatrixAt(i, m.makeTranslation(...at)));
  all.frustumCulled = false;
  stage.solid(all);
}
