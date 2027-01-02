/**
 * The signs that music is written with, drawn by the house itself. One step is the space between two lines of a staff.
 * Nought is where the sign belongs: the middle of a head, the top line of the staff for a clef or a rest.
 */
type Spot = readonly [x: number, y: number, wide: number];

const text = (v: number) => String(Math.round(v * 1000) / 1000);

/** What a broad pen leaves behind that goes through some points, and is pressed harder at some of them. */
function pen(spots: readonly Spot[]): string {
  const at = (i: number) => spots[Math.min(spots.length - 1, Math.max(0, i))]!;
  const line: [number, number, number][] = [];
  for (let i = 0; i + 1 < spots.length; i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      line.push([0, 1, 2].map((n) => 0.5 * (2 * a[n]! + (b[n]! - p[n]!) * t + (2 * p[n]! - 5 * a[n]! + 4 * b[n]! - q[n]!) * t * t + (3 * a[n]! - p[n]! - 3 * b[n]! + q[n]!) * t ** 3)) as [number, number, number]);
    }
  }
  line.push([...at(spots.length - 1)]);
  const side = (s: 1 | -1) => line.map(([x, y, wide], i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (Math.max(0.03, wide) / 2) * s;
    return `${text(x - ((b[1] - a[1]) / long) * half)} ${text(y + ((b[0] - a[0]) / long) * half)}`;
  });
  return `M${[...side(1), ...side(-1).reverse()].join('L')}Z`;
}
/** An oval, leaning to one side. Drawn the other way around, it is a hole. */
function oval(x: number, y: number, rx: number, ry: number, lean = 0, hole = false): string {
  const a = (lean * Math.PI) / 180;
  const [dx, dy] = [Math.cos(a) * rx, Math.sin(a) * rx];
  const arc = `A${rx} ${ry} ${lean} 1 ${hole ? 0 : 1}`;
  return `M${text(x - dx)} ${text(y - dy)}${arc} ${text(x + dx)} ${text(y + dy)}${arc} ${text(x - dx)} ${text(y - dy)}Z`;
}
const slab = (x: number, y: number, w: number, h: number, rise = 0) => `M${text(x)} ${text(y)}L${text(x + w)} ${text(y - rise)}V${text(y - rise + h)}L${text(x)} ${text(y + h)}Z`;

export const GLYPHS = {
  treble: pen([[1.18, 3.42, 0.1], [0.98, 2.98, 0.14], [1.18, 2.48, 0.2], [1.68, 2.3, 0.3], [2.16, 2.66, 0.34], [2.2, 3.3, 0.32], [1.72, 3.88, 0.2], [1.02, 3.86, 0.24], [0.44, 3.34, 0.36], [0.4, 2.5, 0.4], [0.86, 1.62, 0.36], [1.5, 0.84, 0.32], [1.9, 0, 0.32], [1.88, -0.86, 0.26], [1.62, -1.36, 0.1], [1.34, -0.98, 0.16], [1.2, -0.2, 0.16], [1.36, 1, 0.14], [1.58, 2.6, 0.14], [1.78, 4.1, 0.14], [1.8, 4.9, 0.16], [1.46, 5.42, 0.14], [0.98, 5.34, 0.12]]) + oval(0.98, 5.02, 0.34, 0.34),
  bass: pen([[0.3, 0.98, 0.1], [0.26, 0.52, 0.12], [0.62, 0.08, 0.18], [1.2, 0.04, 0.26], [1.72, 0.44, 0.44], [1.78, 1.16, 0.46], [1.42, 2.02, 0.32], [0.78, 2.78, 0.18], [0.06, 3.26, 0.05]]) + oval(0.5, 1.02, 0.33, 0.33) + oval(2.5, 0.52, 0.19, 0.19) + oval(2.5, 1.5, 0.19, 0.19),
  black: oval(0, 0, 0.64, 0.43, -24),
  half: oval(0, 0, 0.64, 0.44, -24) + oval(0, 0, 0.53, 0.2, -32, true),
  whole: oval(0, 0, 0.86, 0.47) + oval(0, 0, 0.4, 0.33, 50, true),
  sharp: slab(-0.24, -1.28, 0.1, 2.7) + slab(0.14, -1.42, 0.1, 2.7) + slab(-0.46, -0.44, 0.92, 0.27, 0.22) + slab(-0.46, 0.42, 0.92, 0.27, 0.22),
  flat: `M-0.36 -1.75H-0.25V-0.2C0.06 -0.52 0.48 -0.42 0.48 -0.02C0.48 0.38 0.02 0.58 -0.36 0.84ZM-0.25 0.54C0.02 0.36 0.2 0.2 0.2 -0.04C0.2 -0.26 -0.08 -0.22 -0.25 0Z`,
  natural: slab(-0.34, -1.42, 0.1, 2.1) + slab(0.24, -0.76, 0.1, 2.1) + slab(-0.34, -0.5, 0.68, 0.27, 0.18) + slab(-0.34, 0.44, 0.68, 0.27, 0.18),
  /** At the end of a stem that points upwards. */
  flag: 'M0 -0.05C0.08 0.86 1.24 1.16 0.72 2.72C0.66 2.84 0.56 2.8 0.6 2.66C0.84 1.72 0.46 1.3 0 1.06Z',
  restw: slab(-0.62, 1, 1.24, 0.5),
  resth: slab(-0.62, 1.5, 1.24, 0.5),
  restq: 'M-0.26 0.42C-0.2 0.36 -0.12 0.38 -0.06 0.46L0.5 1.24C0.56 1.33 0.55 1.4 0.48 1.48C0.1 1.9 0.16 2.16 0.58 2.66C0.66 2.76 0.58 2.84 0.48 2.78C0.1 2.58 -0.16 2.84 0.16 3.36C0.22 3.46 0.14 3.54 0.04 3.48C-0.56 3.12 -0.66 2.5 -0.02 2.36L-0.5 1.78C-0.56 1.7 -0.55 1.62 -0.48 1.54C-0.14 1.2 -0.04 0.86 -0.28 0.56C-0.32 0.5 -0.32 0.46 -0.26 0.42Z',
  reste: `${oval(-0.24, 1.36, 0.23, 0.23)}M-0.3 1.52C0 1.72 0.3 1.56 0.46 1.16L0.58 1.18L0.08 3.02H-0.08L0.34 1.6C0.12 1.8 -0.14 1.82 -0.36 1.66Z`,
  rests: `${oval(-0.18, 1.36, 0.23, 0.23)}${oval(-0.42, 2.36, 0.23, 0.23)}M-0.24 1.52C0.06 1.72 0.38 1.56 0.54 1.16L0.66 1.18L-0.14 4.02H-0.3L0.14 2.56C-0.06 2.8 -0.32 2.82 -0.54 2.66L-0.48 2.52C-0.18 2.7 0.1 2.56 0.24 2.22L0.42 1.6C0.2 1.8 -0.08 1.82 -0.3 1.66Z`,
  dot: oval(0, 0, 0.2, 0.2),
} as const;
export type Glyph = keyof typeof GLYPHS;
