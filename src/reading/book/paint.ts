import type { Laid } from './laid';
import { type Face, settle, type Word } from './settle';

/**
 * Draws a page that the browser has already laid out, so that it can be turned: every word where it is, in the same
 * typeface. Once the page lies flat, the real letters take over again, and nobody should notice.
 */

const probe = document.createElement('canvas').getContext('2d')!;
const rises = new Map<string, number>();
function riseOf(font: string): number {
  let rise = rises.get(font);
  if (rise === undefined) {
    probe.font = font;
    rises.set(font, (rise = probe.measureText('x').fontBoundingBoxAscent));
  }
  return rise;
}

/**
 * Where it is. The hyphen at the end of a line, which nobody has written, counts as a part of what comes after it. So the
 * first letter of a new line has two boxes, and the last one is right.
 */
function boxOf(range: Range): DOMRect | null {
  let it: DOMRect | null = null;
  for (const box of range.getClientRects()) if (box.width) it = box;
  return it;
}

const WORDS = /\S+/g;
/** Where a word may be broken without a hyphen that nobody has written. */
const BREAKS = /[-\u2010\u2013\u2014/\u00ad]/;

let rough: boolean | null = null;
/** Safari only says between which whole pixels a word is. */
function vague(): boolean {
  if (rough !== null) return rough;
  const it = Object.assign(document.createElement('span'), { textContent: 'iii iii iii' });
  it.style.cssText = 'position: fixed; font: 17.3px serif; visibility: hidden';
  document.body.append(it);
  const range = document.createRange();
  range.setStart(it.firstChild!, 1);
  range.setEnd(it.firstChild!, 6);
  const { left, right } = range.getBoundingClientRect();
  it.remove();
  return (rough = left % 1 === 0 && right % 1 === 0);
}

/** Draws everything inside an element, as far as it is between two edges of the window. */
export function paint(g: CanvasRenderingContext2D, root: HTMLElement, left: number, right: number): void {
  const faces = new Map<Element, Face>();
  const faceOf = (el: Element): Face => {
    let face = faces.get(el);
    if (!face) {
      const { fontStyle, fontWeight, fontSize, fontFamily, color } = getComputedStyle(el);
      const font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
      faces.set(el, (face = { font, rise: riseOf(font), colour: color }));
    }
    return face;
  };
  const range = document.createRange();
  const words: Word[] = [];
  /** Whether there was a space at the end of the piece before. */
  let space = true;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
    const { data } = node;
    const before = space;
    space = data ? /\s$/.test(data) : space;
    if (!data.trim()) continue;
    range.selectNodeContents(node);
    const all = range.getBoundingClientRect();
    if (all.right < left || all.left > right) continue;
    const face = faceOf(node.parentElement!);
    const put = (r: DOMRect | undefined, from: number, to: number, more = '') => {
      if (r && r.right > left && r.left < right) words.push({ text: data.slice(from, to), more, left: r.left, right: r.right, top: r.top, face, gap: from ? /\s/.test(data[from - 1]!) : before });
    };
    /** A part of a word, in the line that begins at `top`. */
    const part = (from: number, to: number, top: number, more = '') => {
      range.setStart(node, from);
      range.setEnd(node, to);
      put([...range.getClientRects()].find((box) => box.width && Math.abs(box.top - top) < 2), from, to, more);
    };
    WORDS.lastIndex = 0;
    for (let word = WORDS.exec(data); word; word = WORDS.exec(data)) {
      let from = word.index;
      const to = from + word[0].length;
      range.setStart(node, from);
      range.setEnd(node, to);
      const rects = range.getClientRects();
      if (rects.length < 2) {
        put(rects[0], from, to);
        continue;
      }
      // It goes on in the next line. Somebody has to find out where, letter by letter.
      const topOf = (i: number, was: number) => {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        // Some letters are only there for the computer, and nowhere on the page.
        return boxOf(range)?.top ?? was;
      };
      let top = topOf(from, rects[0]!.top);
      for (let i = from + 1; i < to; i++) {
        const next = topOf(i, top);
        if (Math.abs(next - top) < 2) continue;
        part(from, i, top, BREAKS.test(data[i - 1]!) && data[i - 1] !== '\u00ad' ? '' : '-');
        [from, top] = [i, next];
      }
      part(from, to, top);
    }
  }
  if (vague()) settle(words, (text, font) => {
    probe.font = font;
    return probe.measureText(text).width;
  });
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  for (const { text, more, left: x, top, face } of words) {
    g.font = face.font;
    g.fillStyle = face.colour;
    g.fillText(text + more, x, top + face.rise);
  }
  for (const img of root.querySelectorAll('img')) {
    const box = img.getBoundingClientRect();
    if (!img.complete || !img.naturalWidth || box.right < left || box.left > right || !box.width) continue;
    const k = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
    g.drawImage(img, box.left + (box.width - w) / 2, box.top + (box.height - h) / 2, w, h);
  }
  for (const it of root.querySelectorAll<HTMLElement>('td')) {
    const box = it.getBoundingClientRect();
    if (box.right < left || box.left > right) continue;
    g.fillStyle = 'rgb(35 22 13 / 0.3)';
    g.fillRect(box.left, box.bottom - 1, box.width, 1);
  }
}

/** One page of a chapter, with what is above and below it. The canvas is as large as the page, so many dots to a pixel. */
export function page(canvas: HTMLCanvasElement, laid: Laid, n: number, at: { x: number; y: number; wide: number; high: number; dots: number }, around: HTMLElement | null): void {
  const { x, y, wide, high, dots } = at;
  const [w, h] = [Math.round(wide * dots), Math.round(high * dots)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  const g = canvas.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  delete canvas.dataset.white;
  if (n >= 0 && n < laid.pages) {
    const box = laid.text.getBoundingClientRect();
    const left = box.left + laid.edge(n);
    // Pictures have white in them that is not there on real paper. So the whole page becomes one that is printed on white.
    if ([...laid.text.querySelectorAll('img')].some((img) => img.naturalWidth && Math.abs(img.getBoundingClientRect().left - left - laid.width / 2 + img.offsetWidth / 2) < laid.width / 2)) {
      canvas.dataset.white = 'yes';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
    }
    // From where it is in the window to where it is on this page.
    g.setTransform(dots, 0, 0, dots, (x - left) * dots, (y - box.top) * dots);
    paint(g, laid.text, left - 4, left + laid.width + 4);
  }
  if (around) {
    const box = around.getBoundingClientRect();
    g.setTransform(dots, 0, 0, dots, -box.left * dots, -box.top * dots);
    paint(g, around, box.left, box.right);
  }
}
