export interface Swatch {
  hex: string;
  /** How much of the picture has about this colour, from 0 to 1. */
  share: number;
}

type Three = [number, number, number];

/** A colour the way eyes see it (OKLab), so that distances mean something. */
function seen(r: number, g: number, b: number): Three {
  const [x, y, z] = [r, g, b].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Three;
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z);
  const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z);
  const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const far = (a: Three, b: Three) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** The colours a picture is mostly made of, the largest first. */
export function mainColours(rgba: Uint8Array | Uint8ClampedArray, many = 6): Swatch[] {
  const list: { rgb: Three; lab: Three }[] = [];
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3]! > 127) list.push({ rgb: [rgba[i]!, rgba[i + 1]!, rgba[i + 2]!], lab: seen(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!) });
  if (!list.length) return [];
  // Starts with colours that are far from each other.
  const mean = [0, 1, 2].map((k) => list.reduce((sum, p) => sum + p.lab[k]!, 0) / list.length) as Three;
  const middles: Three[] = [list.reduce((a, b) => (far(b.lab, mean) < far(a.lab, mean) ? b : a)).lab];
  while (middles.length < many) {
    let best = list[0]!;
    let most = 0;
    for (const p of list) {
      const d = Math.min(...middles.map((m) => far(m, p.lab)));
      if (d > most) [most, best] = [d, p];
    }
    // Anything closer than this is the same colour to most people.
    if (most < 0.0009) break;
    middles.push(best.lab);
  }
  let groups: (typeof list)[] = [];
  for (let round = 0; round < 12; round++) {
    groups = middles.map(() => []);
    for (const p of list) groups[middles.reduce((best, m, i) => (far(m, p.lab) < far(middles[best]!, p.lab) ? i : best), 0)]!.push(p);
    groups.forEach((g, i) => {
      if (g.length) middles[i] = [0, 1, 2].map((k) => g.reduce((sum, p) => sum + p.lab[k]!, 0) / g.length) as Three;
    });
  }
  return groups
    .filter((g) => g.length)
    .map((g) => ({ hex: `#${[0, 1, 2].map((k) => Math.round(g.reduce((sum, p) => sum + p.rgb[k]!, 0) / g.length).toString(16).padStart(2, '0')).join('')}`, share: g.length / list.length }))
    .sort((a, b) => b.share - a.share);
}
