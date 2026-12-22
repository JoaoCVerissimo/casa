/**
 * Small vocabulary for drawing cut paper as SVG.
 *
 * Every piece uses the same coordinates: x runs from -400 to 400 with the spine at 0, y is 0
 * where the piece is glued to the page and goes negative upwards. 100 units are one world unit.
 */

export const c = {
  paper: '#fffdf8',
  ink: '#1d1a2b',
  sky: '#8fcbe0',
  sun: '#f4b41a',
  amber: '#ee8a2a',
  tomato: '#e4472b',
  brick: '#b5341f',
  pink: '#f3a79c',
  sand: '#ecc98f',
  stone: '#d6a765',
  leaf: '#7db36a',
  green: '#3f8a5c',
  pine: '#1f5a47',
  teal: '#1f8a94',
  sea: '#17657f',
  deep: '#124a66',
  navy: '#1b2a55',
  night: '#141d3f',
  plum: '#54285a',
  lilac: '#b9a5dc',
} as const;

type Attr = Record<string, string | number>;
const attrs = (a: Attr = {}) => Object.entries(a).map(([k, v]) => ` ${k}="${v}"`).join('');

export const rect = (x: number, y: number, w: number, h: number, fill: string, a?: Attr) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${attrs(a)}/>`;
export const circle = (x: number, y: number, r: number, fill: string, a?: Attr) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${attrs(a)}/>`;
export const ellipse = (x: number, y: number, rx: number, ry: number, fill: string, a?: Attr) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${attrs(a)}/>`;
export const path = (d: string, fill: string, a?: Attr) => `<path d="${d}" fill="${fill}"${attrs(a)}/>`;
export const line = (d: string, stroke: string, width: number, a?: Attr) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${attrs(a)}/>`;
export const at = (x: number, y: number, body: string, more = '') =>
  `<g transform="translate(${x} ${y})${more ? ` ${more}` : ''}">${body}</g>`;
export const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
export const each = (n: number, f: (i: number) => string) => times(n, f).join('');

/** Repeatable "random" so the art is the same on every visit. */
export function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------------- things */

export function house(x: number, w: number, h: number, wall: string, band: string, roof: string = c.tomato) {
  const door = w * 0.2;
  return (
    rect(x, -h, w, h, wall) +
    rect(x, -16, w, 16, band) +
    rect(x, -h, 6, h, band) +
    path(`M${x - 7} ${-h + 1}L${x + 16} ${-h - 27}H${x + w - 16}L${x + w + 7} ${-h + 1}Z`, roof) +
    path(`M${x + w * 0.5} ${-h + 1}L${x + w * 0.5} ${-h - 27}H${x + w - 16}L${x + w + 7} ${-h + 1}Z`, c.brick) +
    rect(x + w * 0.62, -h * 0.55, door, h * 0.55, band) +
    rect(x + w * 0.2, -h * 0.66, w * 0.22, h * 0.28, band) +
    rect(x + w * 0.2 + 3, -h * 0.66 + 3, w * 0.22 - 6, h * 0.28 - 6, c.sky)
  );
}

/** Stone pine: the flat umbrella of the Ribatejo plain. */
export const pine = (x: number, h: number, w: number, dark: string = c.pine, light: string = c.green) =>
  line(`M${x} 0V${-h + 8}M${x} ${-h * 0.62}L${x - w * 0.22} ${-h * 0.92}M${x} ${-h * 0.68}L${x + w * 0.24} ${-h * 0.92}`, '#6e4630', 7) +
  ellipse(x, -h, w * 0.5, w * 0.17, dark) +
  ellipse(x - w * 0.09, -h - w * 0.06, w * 0.34, w * 0.1, light);

export const cypress = (x: number, h: number, dark: string = c.pine, light: string = c.green) =>
  path(`M${x} ${-h}C${x + h * 0.17} ${-h * 0.55} ${x + h * 0.13} -6 ${x} 0C${x - h * 0.13} -6 ${x - h * 0.17} ${-h * 0.55} ${x} ${-h}Z`, dark) +
  path(`M${x} ${-h}C${x - h * 0.17} ${-h * 0.55} ${x - h * 0.13} -6 ${x} 0C${x - h * 0.02} ${-h * 0.4} ${x - h * 0.03} ${-h * 0.7} ${x} ${-h}Z`, light);

export const tree = (x: number, h: number, r: number, dark: string = c.pine, light: string = c.green) =>
  rect(x - 4, -h, 8, h, '#6e4630') + circle(x, -h, r, dark) + circle(x - r * 0.22, -h - r * 0.2, r * 0.68, light);

/** A wall with battlements. */
export const battlements = (x: number, y: number, w: number, h: number, n: number, fill: string) => {
  const step = w / (n * 2 - 1);
  return rect(x, y, w, h, fill) + each(n, (i) => rect(x + i * 2 * step, y - 13, step, 14, fill));
};

/** A row of round arches with real holes through the paper. */
export function arches(x: number, y: number, w: number, h: number, n: number, pier: number, fill: string) {
  const step = w / n;
  const r = (step - pier) / 2;
  let d = `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
  for (let i = 0; i < n; i++) {
    const cx = x + step * (i + 0.5);
    d += `M${cx - r} ${y + h}V${y + 18 + r}A${r} ${r} 0 0 1 ${cx + r} ${y + 18 + r}V${y + h}Z`;
  }
  return path(d, fill, { 'fill-rule': 'evenodd' });
}

/** An app window, which is also a floor of a building. */
export function pane(x: number, y: number, w: number, h: number, body: string, bar: string, kind: number) {
  const inner = w - 20;
  const rows: Record<number, string> = {
    0: each(Math.max(1, Math.floor((h - 34) / 16)), (i) => rect(x + 10, y + 28 + i * 16, inner * (0.95 - ((i * 7) % 5) * 0.1), 7, bar, { rx: 3 })),
    1: each(3, (i) => rect(x + 10 + i * (inner / 3), y + 28, inner / 3 - 6, h - 40, bar, { rx: 3 })),
    2: circle(x + w * 0.3, y + 22 + (h - 22) / 2, Math.min(w, h) * 0.2, bar) + rect(x + w * 0.55, y + 32, w * 0.33, 7, bar, { rx: 3 }) + rect(x + w * 0.55, y + 46, w * 0.24, 7, bar, { rx: 3 }),
    3: each(5, (i) => star(x + 18 + i * (inner / 5), y + 22 + (h - 22) / 2, Math.min(9, inner / 13), bar)),
  };
  return (
    rect(x, y, w, h, body) +
    rect(x, y, w, 17, bar) +
    each(3, (i) => circle(x + 11 + i * 11, y + 8.5, 3.2, body)) +
    (rows[kind % 4] ?? '')
  );
}

export const star = (x: number, y: number, r: number, fill: string) =>
  path(
    'M' + times(10, (i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? r * 0.45 : r;
      return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`;
    }).join('L') + 'Z',
    fill,
  );

/** One strip of sea. Repeats every 200 units so it can roll for ever. */
export function waves(crest: number, depth: string, foam: string) {
  let d = `M-800 ${-crest * 0.55}`;
  for (let x = -800; x < 800; x += 100) {
    d += `C${x + 34} ${-crest * 0.52} ${x + 38} ${-crest} ${x + 62} ${-crest}C${x + 82} ${-crest} ${x + 84} ${-crest * 0.55} ${x + 100} ${-crest * 0.55}`;
  }
  return path(`${d}V40H-800Z`, depth) + line(d, foam, 7);
}
