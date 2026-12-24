/**
 * How a leaf bends while it gets turned. It is an arc: it leaves the spine at one angle and ends at another, and in between
 * it bends everywhere the same. 0 is flat on the right, 1 is flat on the left.
 */

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/** The edge sets off first, because that is where the hand is, and the part at the spine comes after it. */
const AHEAD = 0.24;

/** The angles at the spine and at the edge, in radians. */
export const bend = (share: number): [spine: number, edge: number] => [Math.PI * smooth((share - AHEAD) / (1 - AHEAD)), Math.PI * smooth(share / (1 - AHEAD))];

/** Where a point of the leaf is, so far along it from the spine. The leaf is 1 wide. */
export function along(share: number, s: number): [across: number, up: number] {
  const [a, b] = bend(share);
  const k = b - a;
  // An arc that hardly bends is a line.
  if (Math.abs(k * s) < 1e-3) return [s * Math.cos(a + (k * s) / 2), s * Math.sin(a + (k * s) / 2)];
  return [(Math.sin(a + k * s) - Math.sin(a)) / k, (Math.cos(a) - Math.cos(a + k * s)) / k];
}

/** How far a leaf has to be turned until its edge is there: 1 is on the right, -1 on the left. */
export function reach(across: number): number {
  let [low, high] = [0, 1];
  for (let i = 0; i < 22; i++) {
    const m = (low + high) / 2;
    if (along(m, 1)[0] > across) low = m;
    else high = m;
  }
  return (low + high) / 2;
}
