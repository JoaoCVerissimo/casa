import { type Draws, LEFTWARD } from './case';

/** Draws letters that no font in the house has: Chinese, Arabic, little pictures of cats. The browser always knows somebody who can. */

/** How many pixels a letter is high. Printed as large as in a book, that is 800 to an inch. */
const EM = 128;
/** Letters reach beyond their own line: accents above, tails below, and some to the side. */
const AROUND = EM * 0.6;

export function drawing(): Draws {
  let canvas: OffscreenCanvas | null = null;
  const LOOKS = { plain: '', italic: 'italic ', bold: 'bold ', both: 'italic bold ', code: '' };
  return (text, face) => {
    const font = `${LOOKS[face]}${EM}px ${face === 'code' ? 'monospace' : 'serif'}`;
    canvas ??= new OffscreenCanvas(EM * 2, EM * 2);
    let pen = canvas.getContext('2d', { willReadFrequently: true })!;
    pen.font = font;
    const wide = pen.measureText(text).width;
    if (!wide) return null;
    const [w, h] = [Math.ceil(wide + AROUND * 2), Math.ceil(EM + AROUND * 2)];
    if (canvas.width < w || canvas.height < h) [canvas.width, canvas.height] = [Math.max(canvas.width, w), Math.max(canvas.height, h)];
    pen = canvas.getContext('2d', { willReadFrequently: true })!;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.font = font;
    pen.textBaseline = 'alphabetic';
    // The full stop of an Arabic sentence is on its left. But this always begins to draw at the left.
    pen.direction = LEFTWARD.test(text) ? 'rtl' : 'ltr';
    pen.textAlign = 'left';
    pen.fillStyle = '#000';
    const foot = Math.round(AROUND + EM * 0.8);
    pen.fillText(text, AROUND, foot);
    const { data } = pen.getImageData(0, 0, w, h);

    let [left, top, right, bottom] = [w, h, 0, 0];
    let coloured = false;
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        if (data[i + 3]! < 24) continue;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
        coloured ||= data[i + 3]! > 200 && data[i]! + data[i + 1]! + data[i + 2]! > 60;
      }
    // Only a space, of whatever kind.
    if (right <= left) [left, top, right, bottom] = [AROUND, foot - 1, AROUND + 1, foot];
    const [pw, ph] = [right - left, bottom - top];
    const row = Math.ceil(pw / 8);
    const ink = new Uint8Array(row * ph);
    const colours = coloured ? new Uint8ClampedArray(pw * ph * 4) : undefined;
    for (let y = 0; y < ph; y++) {
      const from = ((y + top) * w + left) * 4;
      colours?.set(data.subarray(from, from + pw * 4), y * pw * 4);
      for (let x = 0; x < pw; x++) if (data[from + x * 4 + 3]! > 110) ink[y * row + (x >> 3)]! |= 0x80 >> (x & 7);
    }
    const share = (n: number) => (n * 1000) / EM;
    return { wide: share(wide), left: share(left - AROUND), right: share(right - AROUND), top: share(foot - top), bottom: share(foot - bottom), w: pw, h: ph, ink, colours };
  };
}
