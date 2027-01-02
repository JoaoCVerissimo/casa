import { describe, expect, it } from 'vitest';
import { type Bit, broken } from './lines';

const word = (text: string, after: Bit['after'] = 'space'): Bit & { text: string } => ({ text, wide: text.length, after });
const words = (text: string) => text.split(' ').map((w) => word(w));
const shown = (bits: readonly { text: string }[], lines: ReturnType<typeof broken>) => lines.map((l) => bits.slice(l.from, l.to).map((b) => b.text).join(' '));
const SPACE = { space: 1, hyphen: 1 };

describe('breaking a paragraph', () => {
  it('looks at all of its lines, and not only at the next one', () => {
    // Whoever takes as much as fits gets "aaa bb cc" first, and then a line with nothing but "dd" in it.
    const bits = words('aaa bb cc dd eeeeeee');
    expect(shown(bits, broken(bits, { ...SPACE, wide: 9 }))).toEqual(['aaa bb', 'cc dd', 'eeeeeee']);
  });

  it('fills every line but the last', () => {
    const bits = words('It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness');
    const lines = broken(bits, { ...SPACE, wide: 30 });
    expect(lines.length).toBeGreaterThan(3);
    for (const { wide } of lines.slice(0, -1)) expect(wide).toBeCloseTo(30);
    expect(lines.at(-1)!.space).toBe(1);
    expect(lines.at(-1)!.wide).toBeLessThanOrEqual(30);
    // Nothing gets lost, and nothing is there twice.
    expect(shown(bits, lines).join(' ')).toBe(bits.map((b) => b.text).join(' '));
  });

  it('leaves room for the first line to begin further in, and lets lines end where they want', () => {
    const bits = words('one two three four five six seven eight nine ten');
    const lines = broken(bits, { ...SPACE, wide: 16, first: 4, loose: true });
    expect(lines[0]!.wide).toBeLessThanOrEqual(12);
    for (const { wide, space } of lines) {
      expect(space).toBe(1);
      expect(wide).toBeLessThanOrEqual(16);
    }
  });

  it('only cuts a word when that helps, and then there is room for the hyphen', () => {
    const cut = [word('in'), word('extra', 'hyphen'), word('ordinary'), word('times'), word('x')];
    const narrow = broken(cut, { ...SPACE, wide: 9 });
    expect(narrow[0]).toMatchObject({ from: 0, to: 2, hyphen: true });
    expect(narrow[0]!.wide).toBeCloseTo(9);
    // With enough room there is none.
    expect(broken(cut, { ...SPACE, wide: 60 })).toMatchObject([{ from: 0, to: 5, hyphen: false }]);
  });

  it('never ends a line where something holds on to the next', () => {
    const bits = [word('see'), word('page', 'tie'), word('12'), word('of', undefined), word('it')];
    bits[3]!.after = undefined;
    for (let wide = 7; wide < 20; wide++) for (const { to } of broken(bits, { ...SPACE, wide, loose: true })) expect([2, 4]).not.toContain(to);
  });

  it('puts up with a word that is longer than a line', () => {
    const bits = words('a Donaudampfschiffahrtsgesellschaft b');
    expect(shown(bits, broken(bits, { ...SPACE, wide: 10 }))).toEqual(['a', 'Donaudampfschiffahrtsgesellschaft', 'b']);
  });

  it('takes a whole chapter in one go', () => {
    const bits = Array.from({ length: 60_000 }, (_, i) => word('x'.repeat(1 + ((i * 7) % 9))));
    const since = performance.now();
    expect(broken(bits, { ...SPACE, wide: 70 }).at(-1)!.to).toBe(bits.length);
    expect(performance.now() - since).toBeLessThan(2_000);
  });
});
