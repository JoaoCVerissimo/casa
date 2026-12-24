export interface Face {
  font: string;
  /** How far the line is below the upper edge of its box. */
  rise: number;
  colour: string;
}
/** A word, or as much of it as there is in one line. */
export interface Word {
  text: string;
  /** A hyphen that is only there because the line ends. */
  more: string;
  left: number;
  right: number;
  top: number;
  face: Face;
  /** There is a space before it. */
  gap: boolean;
}

/**
 * If all one knows is between which pixels each word is, the letters would jump as soon as a page begins to turn. But it is
 * clear how wide a word is, and all the gaps in a line are equally wide. That is enough to find out where it really is.
 */
export function settle(words: Word[], wide: (text: string, font: string) => number): void {
  const line = (some: Word[]) => {
    let [at, gaps] = [0, 0];
    const all = some.map((it, i) => {
      if (i && it.gap) {
        at += wide(' ', it.face.font);
        gaps++;
      }
      const w = wide(it.text, it.face.font);
      // It begins somewhere in its first pixel, and ends somewhere in its last one. Where a line ends is known exactly.
      const [from, to] = [Math.max(it.left, it.right - (it.right % 1 ? 0 : 1) - w), Math.min(it.left + (it.left % 1 ? 0 : 1), it.right - w)];
      const middle = from <= to ? (from + to) / 2 : Math.abs(from - to) < 0.1 ? from : it.left + 0.5;
      const one = { it, middle, before: at, gaps };
      at += w;
      return one;
    });
    // Where the line begins, and by how much its gaps are wider than usual: the two numbers that fit best.
    const mean = (of: (one: (typeof all)[number]) => number) => all.reduce((sum, one) => sum + of(one), 0) / all.length;
    const [x, y] = [mean((o) => o.gaps), mean((o) => o.middle - o.before)];
    const spread = mean((o) => (o.gaps - x) ** 2);
    const more = spread ? mean((o) => (o.gaps - x) * (o.middle - o.before - y)) / spread : 0;
    const place = (o: (typeof all)[number]) => o.before + y + (o.gaps - x) * more;
    // The cells of a table do not share their gaps.
    const fits = all.every((o) => Math.abs(place(o) - o.middle) < 0.8);
    for (const o of all) o.it.left = fits ? place(o) : o.middle;
  };
  let some: Word[] = [];
  for (const it of words) {
    const last = some.at(-1);
    if (last && (it.left < last.left || Math.abs(it.top - last.top) > 12)) {
      line(some);
      some = [];
    }
    some.push(it);
  }
  if (some.length) line(some);
}
