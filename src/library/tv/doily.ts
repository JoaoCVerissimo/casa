/**
 * The crochet doily every Portuguese television used to wear, folded over the front edge.
 * Drawn around the middle, 100 units to the rim: `cloth` is filled, `thread` is the crochet.
 */
export function doily(): { cloth: string; thread: string } {
  const at = (a: number, r: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  const every = (n: number, draw: (from: number, mid: number, to: number) => string) =>
    Array.from({ length: n }, (_, i) => {
      const step = (Math.PI * 2) / n;
      return draw(i * step, (i + 0.5) * step, (i + 1) * step);
    }).join('');
  const loop = (r0: number, r1: number) => (a: number, m: number, b: number) =>
    `M${at(a, r0)}C${at(a + (m - a) * 0.15, r1)} ${at(b - (b - m) * 0.15, r1)} ${at(b, r0)}`;
  const spoke = (r0: number, r1: number) => (a: number) => `M${at(a, r0)}L${at(a, r1)}`;
  const dots = (n: number, r: number, size: number) =>
    every(n, (_, m) => {
      const [x, y] = at(m, r).split(' ');
      return `M${Number(x) - size} ${y}a${size} ${size} 0 1 0 ${size * 2} 0a${size} ${size} 0 1 0 ${-size * 2} 0`;
    });
  const ring = (r: number) => `M${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;

  return {
    cloth: ring(30) + ring(62) + ring(84),
    thread: [
      every(16, loop(6, 34)), ring(30), every(32, loop(30, 44)), ring(41), every(48, spoke(41, 52)), dots(48, 46.5, 1.7),
      ring(52), every(24, loop(52, 74)), every(24, loop(52, 64)), ring(68), every(60, spoke(68, 78)), ring(78),
      every(30, loop(78, 96)), every(30, loop(78, 88)), dots(30, 97, 1.5),
    ].join(''),
  };
}
