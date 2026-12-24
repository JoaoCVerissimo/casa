import { expect, test } from 'vitest';
import { format, pane, pitch } from './format';

const WINDOWS = [[1280, 800], [1600, 1000], [1440, 900], [2560, 1440], [1024, 768], [768, 1024], [390, 844], [360, 640], [844, 390], [932, 430], [920, 1200], [3440, 1440], [700, 500], [320, 568]] as const;

test('in every window the book fits, and so does the text on it', () => {
  for (const [w, h] of WINDOWS)
    for (const zoom of [0.8, 1, 1.5]) {
      const f = format(w, h, zoom);
      const name = `${w}×${h}, ${zoom} times as large`;
      const [left, right] = [f.two ? f.x - f.wide : f.x, f.x + f.wide];
      expect(left, name).toBeGreaterThanOrEqual(0);
      expect(right, name).toBeLessThanOrEqual(w);
      expect(f.y + f.high, name).toBeLessThanOrEqual(h - f.bar);
      const { x, y, w: wide, h: high } = pane(f);
      expect(x, name).toBeGreaterThan(left + 15);
      expect(x + wide, name).toBeLessThan(right - 15);
      expect(y, name).toBeGreaterThan(f.y + 20);
      expect(y + high, name).toBeLessThan(f.y + f.high - 15);
      for (const v of [f.wide, f.high, f.x, f.y, f.outer, f.inner, f.above, f.text, f.tall, f.line, x, y, wide, high, pitch(f)]) expect(Number.isInteger(v), `${name}: ${v}`).toBe(true);
    }
});

test('lines are neither too long nor too short to read', () => {
  for (const [w, h] of WINDOWS) {
    const f = format(w, h);
    // A letter of this typeface takes about four tenths of its size.
    const letters = f.text / (f.size * 0.4);
    expect(letters, `${w}×${h}`).toBeGreaterThan(36);
    expect(letters, `${w}×${h}`).toBeLessThan(78);
  }
});

test('there are two pages wherever there is room for them', () => {
  expect(WINDOWS.map(([w, h]) => format(w, h).two)).toEqual([true, true, true, true, true, false, false, false, true, true, false, true, true, false]);
});
