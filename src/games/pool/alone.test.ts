import { expect, it } from 'vitest';
import { clear } from '../../../test/pool';
import { cleared } from './alone';

it('believes nobody who says that they have cleared the table, and plays it again', { timeout: 40_000 }, () => {
  const strokes = clear(0.0113);
  expect(cleared(strokes)).toBeGreaterThanOrEqual(strokes.length);
  // One less, one more, one that is a little different, and nothing at all.
  expect(cleared(strokes.slice(0, -1))).toBeNull();
  expect(cleared([...strokes, '0 500 0 0'])).toBeNull();
  expect(cleared(strokes.map((s, i) => (i === 2 ? '5 500 0 0' : s)))).toBeNull();
  expect(cleared(strokes.map((s, i) => (i === 2 ? 'nonsense' : s)))).toBeNull();
  expect(cleared([])).toBeNull();
});
