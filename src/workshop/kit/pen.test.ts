import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { drawing, lift, path, Pen, TICK, type Bit } from './pen';

/** Draws a line through these points, with so many milliseconds between them. */
function draw(points: [number, number, number?][], ms: number): Bit[] {
  const pen = new Pen(3);
  const out: Bit[] = [];
  points.forEach(([x, y, press], i) => (i ? out.push(...pen.move({ x, y, at: i * ms, press })) : pen.down({ x, y, at: 0, press })));
  return [...out, ...pen.up()];
}
const line = Array.from({ length: 30 }, (_, i): [number, number] => [20 + i * 6, 50 + Math.sin(i / 3) * 12]);
const thickest = (bits: Bit[]) => Math.max(...bits.map((b) => b[4]));

describe('the pen', () => {
  it('goes from the first point to the last, without a gap', () => {
    const bits = draw(line, 16);
    expect(bits[0]!.slice(0, 2)).toEqual(line[0]);
    expect(bits.at(-1)!.slice(2, 4)).toEqual(line.at(-1));
    bits.slice(1).forEach((bit, i) => expect(bit.slice(0, 2)).toEqual(bits[i]!.slice(2, 4)));
  });

  it('is thin when the hand is fast, and thick when somebody presses', () => {
    expect(thickest(draw(line, 4))).toBeLessThan(thickest(draw(line, 40)));
    const pressed = (press: number) => thickest(draw(line.map(([x, y]) => [x, y, press]), 16));
    expect(pressed(0.2)).toBeLessThan(pressed(0.9));
  });

  it('makes a dot where somebody only makes a dot', () => {
    const it = drawing(draw([[40, 40]], 16))!;
    expect(it.w).toBeCloseTo(3.75, 0);
    expect(it.h).toBeCloseTo(3.75, 0);
  });

  it('cuts away the paper around it, and loses nothing of the line', () => {
    const it = drawing(draw(line, 16))!;
    const all = it.strokes.flatMap((s) => s.lines.flatMap((l) => l.flatMap((n, i) => (i % 2 ? [] : [[n - s.wide / 2, n + s.wide / 2]])))).flat();
    expect(Math.min(...all)).toBeCloseTo(0, 0);
    expect(Math.max(...all)).toBeCloseTo(it.w, 0);
    expect(it.w).toBeGreaterThan(29 * 6);
    expect(it.strokes.length).toBeLessThan(10);
    expect(drawing([])).toBeNull();
  });

  it('says the same thing to the screen', () => {
    expect(path(TICK.strokes[0]!.lines)).toBe('M1.6 6.8L4.6 10 10.4 1.8');
  });
});

describe('a signature from a photo', () => {
  const photo = async (drawn: string, shade = '') => {
    const { data, info } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><defs><linearGradient id="s"><stop stop-color="#e8e2d6"/><stop offset="1" stop-color="#8d877b"/></linearGradient></defs>${shade}${drawn}</svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return lift(new Uint8ClampedArray(data), info.width, info.height);
  };
  const name = '<path d="M150 220 C200 120 230 300 290 200 S400 260 450 180" fill="none" stroke="#1c2b66" stroke-width="7"/>';

  it('comes off paper that is darker on one side, and nothing else does', async () => {
    const it = (await photo(name, '<rect width="600" height="400" fill="url(#s)"/>'))!;
    // As large as the line, and a little edge.
    expect(it.w).toBeGreaterThan(295);
    expect(it.w).toBeLessThan(320);
    expect(it.h).toBeLessThan(110);
    const share = it.mask.filter((v) => v > 128).length / it.mask.length;
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.2);
    expect(Math.max(...it.mask)).toBe(255);
  });

  it('comes out of a picture that is see-through already', async () => {
    const it = (await photo(name))!;
    expect(it.w).toBeGreaterThan(295);
    expect(it.w).toBeLessThan(320);
  });

  it('is not there when there is no ink, or nothing but ink', async () => {
    expect(await photo('', '<rect width="600" height="400" fill="url(#s)"/>')).toBeNull();
    expect(await photo('<path d="M0 0H600V400H0Z" fill="#fff"/><path d="M10 10H590V390H10Z" fill="#111"/>')).toBeNull();
  });
});
