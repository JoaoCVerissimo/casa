import type { Vector3 } from 'three';
import { HALL, plan } from '../plan';

/** Whatever can hide an animal. The wall behind the visitor cannot, whoever stands outside looks right through it. */
const screens = plan.boxes.filter(({ at, size, tag }) => tag !== 'floor' && size[1] > 0.02 && at[2] > HALL.north + 0.8 && at[2] < HALL.south);

/** Whether somebody at `eye` can see `p`, with nothing in the way within `gap` metres. */
export function sees(eye: Vector3, p: Vector3, gap = 0): boolean {
  const way = p.clone().sub(eye);
  return !screens.some(({ at, size, turn }) => {
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const from = [(eye.x - at[0]) * c - (eye.z - at[2]) * s, eye.y - at[1], (eye.x - at[0]) * s + (eye.z - at[2]) * c];
    const d = [way.x * c - way.z * s, way.y, way.x * s + way.z * c];
    let [near, far] = [0, 0.985];
    for (let k = 0; k < 3; k++) {
      const half = size[k]! / 2 + gap;
      const [a, b] = [(-half - from[k]!) / (d[k]! || 1e-9), (half - from[k]!) / (d[k]! || 1e-9)];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    return near < far;
  });
}
