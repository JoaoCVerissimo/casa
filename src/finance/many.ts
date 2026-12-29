import * as THREE from 'three';
import { turned } from '../casa/shapes';

/** One of many small things that are all the same: where it is, which point it gets its light from, and how large it is. */
export interface One {
  at: readonly [number, number, number];
  spot: number;
  r?: number;
}

/** Many small things as one. Each of them can have a `tile`, its own part of a picture. */
export function many(shape: THREE.BufferGeometry, material: THREE.Material, all: readonly One[], tiles?: Float32Array): THREE.InstancedMesh {
  shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(all.map((k) => k.spot)), 1));
  if (tiles) shape.setAttribute('tile', new THREE.InstancedBufferAttribute(tiles, 4));
  const it = new THREE.InstancedMesh(shape, material, all.length);
  const m = new THREE.Matrix4();
  all.forEach(({ at: [x, y, z], r = 1 }, i) => it.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, z)));
  it.frustumCulled = false;
  return it;
}

/** The round head of a bolt, and its size is up to every `One`. */
export const stud = (): THREE.BufferGeometry => turned([[1, 0], [0.94, 0.3], [0.7, 0.54], [0.36, 0.66], [0, 0.7]], 12).rotateX(Math.PI / 2);
