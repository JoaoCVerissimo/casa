import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const src = join(import.meta.dirname, '../src');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));

it('draws no glow on a canvas, because Safari puts red and green dots into it', () => {
  // White that thins out in several steps is a glow, and `spot` in casa/spot.ts works those out by itself.
  const drawn = files.filter((f) => /addColorStop\([^\n]*rgb\(255 255 255 \/ \$\{/.test(readFileSync(join(src, f), 'utf8')));
  expect(files.length).toBeGreaterThan(200);
  expect(drawn).toEqual([]);
});
