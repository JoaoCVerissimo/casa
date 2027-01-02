/**
 * What happens to a picture of a page before anybody tries to read it: only the brightness is left, the light becomes the same
 * everywhere, and the lines get level. It is all arithmetic, so it is the same in a worker and in a test.
 *
 * Why, and how much each of these helps, is in `docs/how-it-works.md`, under “Reading what was scanned”.
 */
export interface Grey {
  wide: number;
  high: number;
  /** One byte for each dot, row by row. 0 is black. */
  dots: Uint8Array<ArrayBuffer>;
}

/** The brightness of a picture with colours. Whatever can be seen through counts as paper. */
export function grey(rgba: Uint8ClampedArray, wide: number, high: number): Grey {
  const dots = new Uint8Array(wide * high);
  for (let i = 0, j = 0; i < dots.length; i++, j += 4) {
    const value = (rgba[j]! * 77 + rgba[j + 1]! * 150 + rgba[j + 2]! * 29) >> 8;
    const a = rgba[j + 3]!;
    dots[i] = a === 255 ? value : (value * a + 255 * (255 - a)) / 255;
  }
  return { wide, high, dots };
}

/** How much one dot differs from the next where nothing is drawn, compared with how bright it is there. */
export function grain({ wide, high, dots }: Grey): number {
  const counts = new Uint32Array(256);
  let all = 0;
  for (let y = 1; y < high; y += 5) for (let x = 1; x < wide; x += 5, all++) counts[Math.min(255, (Math.abs(dots[y * wide + x]! - dots[y * wide + x - 1]!) / Math.max(8, dots[y * wide + x]!)) * 255) | 0]!++;
  // Nearly everything on a page is paper, so the one in the middle is as well.
  return level(counts, all, 0.5) / 255;
}

/** In the dark, a camera sees dots that are not there, and too many of them make a page look like a photo of something. Mixes each dot with its neighbours until they are gone. */
export function calmed(page: Grey): Grey {
  for (let n = 0; n < 3 && grain(page) > 0.035; n++) {
    const { wide, high, dots } = page;
    const [across, out] = [new Uint16Array(dots.length), new Uint8Array(dots.length)];
    for (let y = 0, i = 0; y < high; y++) for (let x = 0; x < wide; x++, i++) across[i] = (x ? dots[i - 1]! : dots[i]!) + 2 * dots[i]! + (x < wide - 1 ? dots[i + 1]! : dots[i]!);
    for (let y = 0, i = 0; y < high; y++) for (let x = 0; x < wide; x++, i++) out[i] = ((y ? across[i - wide]! : across[i]!) + 2 * across[i]! + (y < high - 1 ? across[i + wide]! : across[i]!) + 8) >> 4;
    page = { wide, high, dots: out };
  }
  return page;
}

/** The brightness that `share` of all dots do not reach. */
function level(counts: Uint32Array, all: number, share: number): number {
  let [seen, at] = [0, 0];
  while (at < 255 && (seen += counts[at]!) < all * share) at++;
  return at;
}

/**
 * The same light everywhere. Most of a page is paper, so the brightest dots around a place say how much light there is, and
 * everything gets measured against that. A shadow across the page is gone afterwards, and so is the yellow of old paper.
 */
export function evened({ wide, high, dots }: Grey): Grey {
  // About as large as a few words. Any smaller, and a fat heading would count as paper.
  const side = Math.max(16, Math.round(Math.max(wide, high) / 36));
  const [across, down] = [Math.ceil(wide / side), Math.ceil(high / side)];
  let paper = new Float32Array(across * down);
  const counts = new Uint32Array(256);
  for (let v = 0; v < down; v++) {
    for (let u = 0; u < across; u++) {
      counts.fill(0);
      let all = 0;
      for (let y = v * side; y < Math.min(high, (v + 1) * side); y += 2) for (let x = u * side; x < Math.min(wide, (u + 1) * side); x += 2, all++) counts[dots[y * wide + x]!]!++;
      paper[v * across + u] = level(counts, all, 0.85);
    }
  }
  // A place that is all ink, or a picture, asks those around it. Then the steps between them get smoothed.
  const around = (of: Float32Array, how: (near: number[]) => number) => of.map((_, i) => {
    const near: number[] = [];
    for (let v = Math.floor(i / across) - 1; v <= Math.floor(i / across) + 1; v++) for (let u = (i % across) - 1; u <= (i % across) + 1; u++) if (u >= 0 && v >= 0 && u < across && v < down) near.push(of[v * across + u]!);
    return how(near);
  });
  paper = around(paper, (near) => near.sort((a, b) => a - b)[Math.floor(near.length * 0.7)]!);
  paper = around(paper, (near) => near.reduce((a, b) => a + b, 0) / near.length);

  const out = new Uint8Array(dots.length);
  counts.fill(0);
  for (let y = 0; y < high; y++) {
    const v = Math.min(down - 1, Math.max(0, y / side - 0.5));
    const [v0, dv] = [Math.floor(v), v % 1];
    const v1 = Math.min(down - 1, v0 + 1);
    for (let x = 0; x < wide; x++) {
      const u = Math.min(across - 1, Math.max(0, x / side - 0.5));
      const u0 = u | 0;
      const [u1, du] = [Math.min(across - 1, u0 + 1), u - u0];
      const light = (paper[v0 * across + u0]! * (1 - du) + paper[v0 * across + u1]! * du) * (1 - dv) + (paper[v1 * across + u0]! * (1 - du) + paper[v1 * across + u1]! * du) * dv;
      const i = y * wide + x;
      const value = Math.min(255, (dots[i]! / Math.max(8, light)) * 235);
      out[i] = value;
      counts[value | 0]!++;
    }
  }
  // Ink becomes black, however faint it was. One dot in a hundred is ink, even on a page with hardly any text.
  const [ink, white] = [level(counts, out.length, 0.01), 225];
  if (ink < white - 20) for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, ((out[i]! - ink) / (white - ink)) * 255));
  return { wide, high, dots: out };
}

/** The lower edges of everything dark, on a small copy of the page. Letters stand on their line, so most of these are on it. */
function feet({ wide, high, dots }: Grey, sideways: boolean): { x: Float32Array; y: Float32Array; size: number } {
  const step = Math.max(1, Math.round(Math.max(wide, high) / 1100));
  const [w, h] = [Math.floor(wide / step), Math.floor(high / step)];
  const small = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let b = 0; b < step; b++) for (let a = 0; a < step; a++) sum += dots[(y * step + b) * wide + x * step + a]!;
      small[y * w + x] = sum / (step * step) < 150 ? 1 : 0;
    }
  }
  const [xs, ys]: [number[], number[]] = [[], []];
  // What touches the edge of the picture is a table or a shadow, and not a line of text.
  const edge = Math.round(Math.min(w, h) * 0.03);
  for (let y = edge; y < h - edge - 1; y++) for (let x = edge; x < w - edge - 1; x++) {
    if (!small[y * w + x] || small[sideways ? y * w + x + 1 : (y + 1) * w + x]) continue;
    xs.push(sideways ? y : x);
    ys.push(sideways ? x : y);
  }
  return { x: Float32Array.from(xs), y: Float32Array.from(ys), size: Math.max(w, h) };
}

/** How neatly these lie in rows, if the page gets turned by that much. */
function rows({ x, y, size }: ReturnType<typeof feet>, rad: number): number {
  const [s, c] = [Math.sin(rad), Math.cos(rad)];
  const counts = new Float32Array(size * 3);
  for (let i = 0; i < x.length; i++) counts[Math.round(y[i]! * c - x[i]! * s) + size]!++;
  let sum = 0;
  for (let i = 1; i < counts.length; i++) sum += (counts[i]! - counts[i - 1]!) ** 2;
  return sum / Math.max(1, x.length);
}

const DEG = Math.PI / 180;
/** Nobody takes a photo more crooked than that by accident. Any further, and it lies on its side. */
export const MOST = 20;

/** How far the lines go down to the right, in radians, and how neatly they lie in rows after that is mended. */
function slope(page: Grey, sideways: boolean): { rad: number; neat: number } {
  const at = feet(page, sideways);
  let best = { rad: 0, neat: rows(at, 0) };
  const look = (from: number, to: number, step: number) => {
    for (let deg = from; deg <= to + 1e-9; deg += step) {
      const neat = rows(at, deg * DEG);
      if (neat > best.neat) best = { rad: deg * DEG, neat };
    }
  };
  look(-MOST, MOST, 0.5);
  const near = best.rad / DEG;
  look(near - 0.5, near + 0.5, 0.05);
  return best;
}

/**
 * How crooked a page is, in radians, clockwise. If its lines go up and down, there is a quarter of a turn in that as well. It
 * can't tell whether the page is upside down: to rows of dots that is the same. Somebody has to try and read it.
 */
export function slant(page: Grey): number {
  const [level, sideways] = [slope(page, false), slope(page, true)];
  // Columns of letters lie below each other now and then, so a page on its side has to be a good deal neater that way.
  return sideways.neat > level.neat * 1.6 ? Math.PI / 2 - sideways.rad : level.rad;
}

/** Turned back by `rad`, and `scale` times as large. What was not in the picture before becomes paper. */
export function turned({ wide, high, dots }: Grey, rad: number, scale = 1): Grey {
  const [s, c] = [Math.sin(rad), Math.cos(rad)];
  if (Math.abs(s) < 1e-4 && c > 0 && scale === 1) return { wide, high, dots };
  const w = Math.round((wide * Math.abs(c) + high * Math.abs(s)) * scale);
  const h = Math.round((wide * Math.abs(s) + high * Math.abs(c)) * scale);
  const out = new Uint8Array(w * h).fill(255);
  for (let y = 0; y < h; y++) {
    const b = (y + 0.5 - h / 2) / scale;
    for (let x = 0; x < w; x++) {
      const a = (x + 0.5 - w / 2) / scale;
      const u = a * c - b * s + wide / 2 - 0.5;
      const v = a * s + b * c + high / 2 - 0.5;
      if (u < -0.5 || v < -0.5 || u > wide - 0.5 || v > high - 0.5) continue;
      const u0 = Math.max(0, Math.min(wide - 1, Math.floor(u)));
      const v0 = Math.max(0, Math.min(high - 1, Math.floor(v)));
      const [u1, v1] = [Math.min(wide - 1, u0 + 1), Math.min(high - 1, v0 + 1)];
      const [du, dv] = [Math.max(0, u - u0), Math.max(0, v - v0)];
      const top = dots[v0 * wide + u0]! * (1 - du) + dots[v0 * wide + u1]! * du;
      const low = dots[v1 * wide + u0]! * (1 - du) + dots[v1 * wide + u1]! * du;
      out[y * w + x] = top * (1 - dv) + low * dv + 0.5;
    }
  }
  return { wide: w, high: h, dots: out };
}
