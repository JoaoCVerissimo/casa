import * as THREE from 'three';
import { facing, type Pose } from '../casa/pose';

/** What somebody has to see in order to play, and from where. */
export interface Look {
  /** All of these have to be in the picture. */
  points: readonly THREE.Vector3[];
  /** How far around it to walk, and how far to look down, in radians. */
  turn: number;
  nod: number;
  lens: number;
}
/** A part of the window, in pixels. */
export interface Free {
  x: number;
  y: number;
  w: number;
  h: number;
}

const v = new THREE.Vector3();
const back = new THREE.Quaternion();
/** Where a point is in the window, in pixels. */
export function seenAt(pose: Pose, point: THREE.Vector3, width: number, height: number): [x: number, y: number] {
  v.copy(point).sub(pose.at).applyQuaternion(back.copy(pose.turn).invert());
  const near = pose.lens * -v.z;
  return [((v.x / (near * (width / height)) + pose.shift[0] + 1) / 2) * width, ((1 - v.y / near - pose.shift[1]) / 2) * height];
}

/** As close to it as possible, with all of it in the free part of the window. Nobody can look down from above the ceiling, so in a low room the lens gets wider instead. */
export function fitted({ points, turn, nod, lens }: Look, free: Free, width: number, height: number, ceiling: number): Pose {
  const middle = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
  let pose!: Pose;
  for (let wide = lens; wide < 2; wide *= 1.08) {
    let [scale, x, y] = [free.h / 4, free.x + free.w / 2, free.y + free.h / 2];
    for (let i = 0; i < 14; i++) {
      pose = facing(middle, turn, scale, wide, width, height, x, y, nod);
      const all = points.map((p) => seenAt(pose, p, width, height));
      const [left, right, top, low] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
      scale *= Math.min(free.w / (right - left), free.h / (low - top));
      x += free.x + free.w / 2 - (left + right) / 2;
      y += free.y + free.h / 2 - (top + low) / 2;
    }
    if (pose.at.y < ceiling) break;
  }
  return pose;
}
