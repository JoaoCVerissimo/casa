/** The piece somebody wants to keep of a picture, in pixels. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The picture, after turning it by quarters. `angle` is what it takes to straighten it, in degrees. */
export interface Field {
  w: number;
  h: number;
  angle: number;
}

/** Which sides move: -1 is left or up, 1 is right or down. */
export type Grip = readonly [x: -1 | 0 | 1, y: -1 | 0 | 1];
export const GRIPS: readonly Grip[] = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

/** A hair, so that rounding never decides. */
const HAIR = 1e-6;

/** True when there is picture under all of the box. */
export function inside({ x, y, w, h }: Box, field: Field): boolean {
  if (x < -HAIR || y < -HAIR || x + w > field.w + HAIR || y + h > field.h + HAIR) return false;
  if (!field.angle) return true;
  const a = (-field.angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every(([px, py]) => {
    const [dx, dy] = [px! - field.w / 2, py! - field.h / 2];
    return Math.abs(dx * cos - dy * sin) <= field.w / 2 + HAIR && Math.abs(dx * sin + dy * cos) <= field.h / 2 + HAIR;
  });
}

/** The largest number from 0 to 1 for which something is still true. */
function most(ok: (t: number) => boolean): number {
  if (ok(1)) return 1;
  let [low, high] = [0, 1];
  for (let i = 0; i < 40; i++) {
    const t = (low + high) / 2;
    if (ok(t)) low = t;
    else high = t;
  }
  return low;
}

/** The largest box of a shape that fits, in the middle. */
export function largest(field: Field, ratio: number): Box {
  const w = Math.min(field.w, field.h * ratio);
  const at = (t: number): Box => ({ x: (field.w - w * t) / 2, y: (field.h - (w * t) / ratio) / 2, w: w * t, h: (w * t) / ratio });
  return at(most((t) => inside(at(t), field)));
}

/** Brings a box back into the picture: shrinks it around its middle, and moves it towards the middle of the picture if that is not enough. */
export function fit(box: Box, field: Field): Box {
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
  const at = (s: number, t: number): Box => {
    const [mx, my] = [cx + (field.w / 2 - cx) * t, cy + (field.h / 2 - cy) * t];
    return { x: mx - (box.w * s) / 2, y: my - (box.h * s) / 2, w: box.w * s, h: box.h * s };
  };
  // Moves as little as it takes to keep it nearly as large as it was.
  for (let t = 0; t <= 1; t += 0.02) {
    const s = most((n) => inside(at(n, t), field));
    if (s > 0.98 || t >= 0.98) return at(s, t);
  }
  return largest(field, box.w / box.h);
}

/** Moves the box, as far as there is picture. */
export function move(box: Box, dx: number, dy: number, field: Field): Box {
  let it = box;
  for (const [sx, sy] of [[dx, 0], [0, dy]] as const) {
    const from = it;
    const t = most((n) => inside({ ...from, x: from.x + sx * n, y: from.y + sy * n }, field));
    it = { ...from, x: from.x + sx * t, y: from.y + sy * t };
  }
  return it;
}

/** Pulls at one of its sides or corners. `ratio` keeps its shape, and `least` is as small as it gets. */
export function pull(box: Box, [gx, gy]: Grip, dx: number, dy: number, field: Field, ratio: number | null, least = 1): Box {
  const [right, bottom] = [box.x + box.w, box.y + box.h];
  if (ratio) {
    // What stays where it is: the other corner, or the middle of the other side.
    const [ax, ay] = [gx < 0 ? right : gx > 0 ? box.x : box.x + box.w / 2, gy < 0 ? bottom : gy > 0 ? box.y : box.y + box.h / 2];
    const wide = box.w + gx * dx;
    const high = (box.h + gy * dy) * ratio;
    const w = Math.max(least, least * ratio, gx && gy ? Math.max(wide, high) : gx ? wide : high);
    const at = (n: number): Box => ({ w: n, h: n / ratio, x: gx < 0 ? ax - n : gx > 0 ? ax : ax - n / 2, y: gy < 0 ? ay - n / ratio : gy > 0 ? ay : ay - n / ratio / 2 });
    if (w <= box.w) return at(w);
    return at(box.w + (w - box.w) * most((t) => inside(at(box.w + (w - box.w) * t), field)));
  }
  let it = box;
  if (gx) {
    const by = Math.max(least - box.w, gx * dx);
    const at = (t: number): Box => ({ ...it, x: gx < 0 ? box.x - by * t : box.x, w: box.w + by * t });
    it = at(by < 0 ? 1 : most((t) => inside(at(t), field)));
  }
  if (gy) {
    const from = it;
    const by = Math.max(least - box.h, gy * dy);
    const at = (t: number): Box => ({ ...from, y: gy < 0 ? box.y - by * t : box.y, h: box.h + by * t });
    it = at(by < 0 ? 1 : most((t) => inside(at(t), field)));
  }
  return it;
}

/** Another shape, around the same middle and about as large as before. */
export function reshape(box: Box, ratio: number, field: Field): Box {
  const area = box.w * box.h;
  const w = Math.sqrt(area * ratio);
  const h = w / ratio;
  return fit({ x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h }, field);
}

/** Whole pixels, and never one that is not there. */
export function whole({ x, y, w, h }: Box, field: Field): Box {
  const [l, t] = [Math.max(0, Math.round(x)), Math.max(0, Math.round(y))];
  const it = { x: l, y: t, w: Math.max(1, Math.min(field.w - l, Math.round(w))), h: Math.max(1, Math.min(field.h - t, Math.round(h))) };
  // Next to a slanted edge, rounding may step over it.
  if (field.angle) for (let i = 0; i < 6 && !inside(it, field) && it.w > 2 && it.h > 2; i++) Object.assign(it, { x: it.x + 1, y: it.y + 1, w: it.w - 2, h: it.h - 2 });
  return it;
}

/** Where a box goes when the picture is turned a quarter to the right, or mirrored. */
export const turned = ({ x, y, w, h }: Box, field: Field): Box => ({ x: field.h - y - h, y: x, w: h, h: w });
export const mirrored = ({ x, y, w, h }: Box, field: Field): Box => ({ x: field.w - x - w, y, w, h });
