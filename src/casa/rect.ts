import * as THREE from 'three';

/** A part of the window, in pixels from the top left. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const corner = new THREE.Vector3();
const frustum = new THREE.Frustum();
const both = new THREE.Matrix4();
/** Whether any of it can be in the picture at all. */
const inView = (box: THREE.Box3, camera: THREE.Camera): boolean => frustum.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(box);

/** Where a box ends up in the window, with a small margin. Null when it is outside, or empty. */
export function outline(box: THREE.Box3, camera: THREE.Camera, width: number, height: number, margin = 3): Rect | null {
  if (box.isEmpty()) return null;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse);
    // Something that goes past you could be anywhere in the window. Something behind you is nowhere in it.
    if (corner.z > -0.05) return inView(box, camera) ? { x: 0, y: 0, w: width, h: height } : null;
    corner.applyMatrix4(camera.projectionMatrix);
    const [x, y] = [((corner.x + 1) / 2) * width, ((1 - corner.y) / 2) * height];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  }
  const [x, y] = [Math.max(0, Math.floor(left) - margin), Math.max(0, Math.floor(top) - margin)];
  const [w, h] = [Math.min(width, Math.ceil(right) + margin) - x, Math.min(height, Math.ceil(bottom) + margin) - y];
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

/** The smallest one around both. */
export function join(a: Rect | null | undefined, b: Rect | null | undefined): Rect | null {
  if (!a || !b) return a ?? b ?? null;
  const [x, y] = [Math.min(a.x, b.x), Math.min(a.y, b.y)];
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/** What is in both of them. Null when that is nothing. */
export function meet(a: Rect, b: Rect): Rect | null {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  const [w, h] = [Math.min(a.x + a.w, b.x + b.w) - x, Math.min(a.y + a.h, b.y + b.h) - y];
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

/** Whatever is small can be touched next to it as well, because nobody has a finger as thin as a mouse. `style.css` has the same numbers. */
const finger = (side: number) => Math.max(48, side + 14);

/** Whether somebody who wants to touch the middle of one thing would get hold of another one. The middle is half as wide and half as high as all of it. */
export function covers(one: Rect, other: Rect): boolean {
  const far = (a: 'x' | 'y', b: 'w' | 'h') => Math.abs(one[a] + one[b] / 2 - other[a] - other[b] / 2) - finger(one[b]) / 2 - other[b] / 4;
  return far('x', 'w') < 0 && far('y', 'h') < 0;
}

const size = (r: Rect) => r.w * r.h;

/**
 * Every part costs a look at the whole room, however small it is. So those that nearly touch become one,
 * and if all of them together take up most of the window, it is one large one. Null stands for that.
 */
export function roomy(parts: Rect[], window: number): (Rect | null)[] {
  const some = [...parts];
  for (let i = 0; i < some.length; i++) {
    for (let k = i + 1; k < some.length; k++) {
      const both = join(some[i], some[k])!;
      if (size(both) > (size(some[i]!) + size(some[k]!)) * 1.25 + window * 0.02) continue;
      some[i] = both;
      some.splice(k, 1);
      k = i;
    }
  }
  return some.reduce((sum, r) => sum + size(r), 0) > window * 0.55 ? [null] : some;
}
