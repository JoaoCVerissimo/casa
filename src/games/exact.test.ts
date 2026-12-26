import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dice } from '../lib/dice';
import { fading, far, fifth, seedOf, towards } from './exact';

describe('arithmetic that comes out the same everywhere', () => {
  it('knows sines and cosines about as well as the browser does', () => {
    for (let a = -20; a < 20; a += 0.0137) {
      const [x, y] = towards(a);
      expect(Math.abs(x - Math.cos(a)), `the cosine of ${a}`).toBeLessThan(5e-15);
      expect(Math.abs(y - Math.sin(a)), `the sine of ${a}`).toBeLessThan(5e-15);
    }
    expect(towards(0)).toEqual([1, 0]);
    expect(far(3, 4)).toBe(5);
    for (let x = 0; x <= 1; x += 0.01) expect(fifth(x)).toBeCloseTo(x ** 0.2, 12);
    for (let x = 0; x < 12; x += 0.1) expect(fading(x)).toBeCloseTo(Math.exp(-x), 12);
  });

  it('makes a seed out of a word, and always the same one', () => {
    const [a, b, c] = [dice(seedOf('ana')), dice(seedOf('ana')), dice(seedOf('rui'))];
    const [one, two, three] = [a, b, c].map((d) => Array.from({ length: 200 }, d));
    expect(one).toEqual(two);
    expect(one).not.toEqual(three);
    expect(one!.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(one!.reduce((s, v) => s + v, 0) / 200).toBeCloseTo(0.5, 1);
  });

  // Whoever changes one of these files and reaches for a cosine would not notice anything on their own computer.
  it.each(['pool/physics.ts', 'pool/eight.ts', 'pool/alone.ts', 'pinball/physics.ts', 'pinball/board.ts', 'pinball/rules.ts', 'pinball/machine.ts'])('is the only kind there is in %s', (file) => {
    const code = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    // `aimed` only draws a line for whoever is looking.
    const shared = code.replace(/export function aimed[\s\S]*?\n}\n/, '');
    expect(shared.match(/Math\.(?!sqrt|abs|min|max|sign|floor|round|PI|imul|random)\w+|\*\*/g) ?? []).toEqual([]);
  });
});
