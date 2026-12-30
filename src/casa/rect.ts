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

/** Less than that would be hard to touch, whatever is next to it. */
const LEAST = 24;

/**
 * How much of the room for a finger around something belongs to its neighbours: from the top, the right, the bottom and the left, in
 * pixels. Where there is a thing, that is what people get, and not the one next to it. What is smaller lies on top anyway. And
 * whatever stands right in front of something, like a cat in front of a door, keeps all of its room.
 */
export function spared(one: Rect, others: Iterable<Rect>): [top: number, right: number, bottom: number, left: number] {
  const [w, h] = [finger(one.w), finger(one.h)];
  const middle = { x: one.x + one.w / 2, y: one.y + one.h / 2, w: 1e-6, h: 1e-6 };
  const [x, y] = [middle.x - w / 2, middle.y - h / 2];
  const [aside, above] = [(w - Math.max(LEAST, one.w)) / 2, (h - Math.max(LEAST, one.h)) / 2];
  const cut: [number, number, number, number] = [0, 0, 0, 0];
  for (const it of others) {
    const rest = { x: x + cut[3], y: y + cut[0], w: w - cut[1] - cut[3], h: h - cut[0] - cut[2] };
    if (it === one || size(it) < size(one) || !meet(rest, it) || meet(middle, it)) continue;
    // From the side where the least gets lost. If it does not get around the neighbour on any side, it goes as far as it can.
    const [best] = [[it.y + it.h - y, above, w], [x + w - it.x, aside, h], [y + h - it.y, above, w], [it.x + it.w - x, aside, h]]
      .map(([far, most, long], side) => ({ side, far: Math.min(far!, most!), over: Math.max(0, far! - most!), lost: far! * long! }))
      .sort((a, b) => a.over - b.over || a.lost - b.lost);
    cut[best!.side] = Math.max(cut[best!.side]!, best!.far);
  }
  return cut;
}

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
