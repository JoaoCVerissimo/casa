/** What is printed on the glass of the radio: a book as a scale, with its chapters as stations. */

/** A chapter. `at` is where it begins, from 0 to 1. */
export interface Station {
  name: string;
  at: number;
}

/** What a station is called where there is little room: `Stave I: Marley’s Ghost` is Stave I. */
const brief = (name: string) => /^(.{3,}?)[:.]\s/.exec(name)?.[1] ?? name;
/** No name is longer than that, in hundredths of the dial. */
const LONG = 24;

/** Where the scale begins, and how long it is, as shares of the width of the dial. */
export const SCALE = { from: 0.06, long: 0.88 } as const;

/** Prints the dial onto a canvas. The radio in the room and the one on its sheet have the same. For a small one, the letters are `large` times as large. */
export function dial(it: HTMLCanvasElement, title: string, stations: readonly Station[], large = 1): void {
  const g = it.getContext('2d')!;
  const [W, H] = [it.width, it.height];
  const u = W / 100;
  const FACE = '"EB Garamond Variable", Garamond, serif';
  const back = g.createLinearGradient(0, 0, 0, H);
  for (const [at, c] of [[0, '#c98f3e'], [0.3, '#f2d48c'], [0.6, '#f9e3a8'], [1, '#c4883a']] as const) back.addColorStop(at, c);
  g.fillStyle = back;
  g.fillRect(0, 0, W, H);
  const ends = g.createLinearGradient(0, 0, W, 0);
  for (const [at, a] of [[0, 0.62], [0.16, 0], [0.84, 0], [1, 0.62]] as const) ends.addColorStop(at, `rgb(94 44 8 / ${a})`);
  g.fillStyle = ends;
  g.fillRect(0, 0, W, H);
  const [from, long, line] = [W * SCALE.from, W * SCALE.long, H * 0.46];
  g.fillStyle = '#3a1c0a';
  g.fillRect(from, line, long, u * 0.16);
  for (let i = 0; i <= 80; i++) g.fillRect(from + (i * long) / 80 - u * 0.06, line, u * 0.12, u * (i % 10 ? 0.8 : 1.4));
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  // Chapters above the line. There is no room for the names of all of them, so the long ones go first.
  g.font = `600 ${u * 2.7 * large}px ${FACE}`;
  const cut = (text: string, room: number): string => {
    let out = text;
    while (out.length > 4 && g.measureText(out).width > room) out = `${out.slice(0, -2).trimEnd()}…`;
    return out;
  };
  const taken: { from: number; to: number; text: string }[] = [];
  const longest = stations.map(({ name, at }, i) => ({ name: brief(name), at, long: (stations[i + 1]?.at ?? 1) - at }));
  for (const { at } of longest) g.fillRect(from + at * long - u * 0.13, line - u * 1.5, u * 0.26, u * 1.5);
  for (const { name, at } of longest.sort((p, q) => q.long - p.long)) {
    const text = cut(name, u * LONG);
    const half = g.measureText(text).width / 2;
    // The glass is round at both ends.
    const x = Math.min(W - half - u * 5.5, Math.max(half + u * 5.5, from + at * long));
    if (taken.some((t) => t.text === text || (x - half < t.to && x + half > t.from))) continue;
    taken.push({ from: x - half - u * 1.6, to: x + half + u * 1.6, text });
    g.fillText(text, x, line - u * 2.5);
  }
  g.font = `italic 500 ${u * 3.6 * Math.sqrt(large)}px ${FACE}`;
  g.fillText(cut(title, W * 0.7), W / 2, H * 0.8);
}
