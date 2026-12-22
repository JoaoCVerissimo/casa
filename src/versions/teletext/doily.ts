/**
 * The crochet doily every Portuguese television used to wear, folded over the front edge.
 * One round pattern, drawn twice: lying flat on top of the set, and hanging down in front of it.
 */
export function doily(): string {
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

  const cloth = ring(30) + ring(62) + ring(84);
  const lines = [
    every(16, loop(6, 34)), ring(30), every(32, loop(30, 44)), ring(41), every(48, spoke(41, 52)), dots(48, 46.5, 1.7),
    ring(52), every(24, loop(52, 74)), every(24, loop(52, 64)), ring(68), every(60, spoke(68, 78)), ring(78),
    every(30, loop(78, 96)), every(30, loop(78, 88)), dots(30, 97, 1.5),
  ].join('');
  const drawing = `<path d="${cloth}" fill="#efe8f6" fill-opacity=".2"/><path d="${lines}" fill="none" stroke="#efe8f6" stroke-width="1.15"/>`;
  return (
    `<defs><g id="lace">${drawing}</g>` +
    `<clipPath id="flat"><rect x="-104" y="-104" width="208" height="104"/></clipPath>` +
    `<clipPath id="hung"><rect x="-104" y="0" width="208" height="104"/></clipPath></defs>` +
    `<g transform="scale(1 .1)" clip-path="url(#flat)" opacity=".7"><use href="#lace"/></g>` +
    `<g transform="scale(1 .29)" clip-path="url(#hung)"><use href="#lace"/></g>`
  );
}
