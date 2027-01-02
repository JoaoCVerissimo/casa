import { describe, expect, it } from 'vitest';
import { pitch } from '../notes.ts';
import { score, type Lines } from '../score.ts';
import { accidentals, down, engrave, groups, type Mark, type Sheet } from './staff.ts';

const made = (right: string, left = '', more: Partial<Lines> = {}) => score({ key: 'C major', time: '4/4', speed: 80, right: [right], left: left ? [left] : [], ...more });
const glyphs = (sheet: Sheet, name: string) => sheet.marks.filter((m): m is Extract<Mark, { kind: 'glyph' }> => m.kind === 'glyph' && m.name === name);
const texts = (sheet: Sheet, role: string) => sheet.marks.filter((m): m is Extract<Mark, { kind: 'text' }> => m.kind === 'text' && m.role === role);

describe('where a note is', () => {
  it('puts the G on the second line from below, and the F of the other clef on the second one from above', () => {
    expect(down('right', pitch('G4'))).toBe(3);
    expect(down('left', pitch('F3'))).toBe(1);
  });
  it('puts the middle C on a line of its own, below one staff and above the other', () => {
    expect(down('right', pitch('C4'))).toBe(5);
    expect(down('left', pitch('C4'))).toBe(-1);
    const sheet = engrave(made('C4:w'), { width: 40 });
    const own = sheet.marks.filter((m) => m.kind === 'line' && m.of === 'right-0');
    expect(own).toHaveLength(1);
  });
});

describe('sharps and flats', () => {
  const signs = (right: string, key = 'C major') => {
    const it = made(right, '', { key });
    const all = accidentals(it.right, it.signs);
    return it.right.map((e) => [...(all.get(e)?.values() ?? [])]);
  };
  it('are written once in a bar, and again in the next one', () => expect(signs('F#4:q F4 F#4 F#4 | F#4 G4 F#4 F4')).toEqual([[1], [0], [1], [], [1], [], [], [0]]));
  it('are not written if they are at the beginning of the line', () => expect(signs('F#4:q F4 F#4 G4', 'G major')).toEqual([[], [0], [1], []]));
  it('only count for the same line', () => expect(signs('F#4:h F#5')).toEqual([[1], [1]]));
  it('are not written again when a note only goes on', () => expect(signs('F#4:w~ | F#4:h F#4')).toEqual([[1], [], [1]]));
});

describe('beams', () => {
  const sizes = (right: string, more: Partial<Lines> = {}) => {
    const it = made(right, '', more);
    return groups(it.right, it).map((g) => g.length);
  };
  it('hold together what is in the same beat', () => expect(sizes('C4:e D4 E4 F4 G4:q A4:e B4')).toEqual([2, 2, 1, 2]));
  it('stop at a rest', () => expect(sizes('C4:e -:e E4 F4 G4:h')).toEqual([1, 1, 2, 1]));
  it('hold three of them in three eight', () => expect(sizes('C4:s D4 E4 F4 G4 A4', { time: '3/8' })).toEqual([6]));
  it('count from the end of a bar that is only the end of one', () => expect(sizes('C4:e D4 | C4:e D4 E4:q F4', { time: '3/4', upbeat: 'q' })).toEqual([2, 2, 1, 1]));
});

describe('a page', () => {
  const long = made(Array(8).fill('C4:q=1 D4=2 E4=3 F4=4').join(' | '), Array(8).fill('C3:h=5 G3=1').join(' | '));
  it('is as wide as there is room, and not wider', () => {
    for (const width of [34, 50, 80, 120]) {
      const sheet = engrave(long, { width });
      for (const m of sheet.marks) {
        const x = m.kind === 'shape' ? Math.max(...m.points.map(([x]) => x)) : m.kind === 'line' ? m.to[0] : m.kind === 'curve' ? m.to[0] : m.x;
        expect(x).toBeLessThanOrEqual(width + 0.01);
      }
      expect(sheet.systems.at(-1)!.to).toBe(7);
      expect(sheet.bars).toHaveLength(8);
    }
  });
  it('has more lines if it is narrow', () => expect(engrave(long, { width: 34 }).systems.length).toBeGreaterThan(engrave(long, { width: 90 }).systems.length));
  it('puts what sounds together one above the other', () => {
    const sheet = engrave(long, { width: 90 });
    const heads = [...glyphs(sheet, 'black'), ...glyphs(sheet, 'half')];
    const of = (name: string) => heads.find((m) => m.of === name)!.x;
    expect(of('right-0')).toBe(of('left-0'));
    expect(of('right-16')).toBe(of('left-16'));
    expect(of('right-8')).toBeGreaterThan(of('right-0') + 1);
  });
  it('never lets one line reach into the next', () => {
    const { systems } = engrave(long, { width: 40 });
    systems.slice(1).forEach((s, i) => expect(s.top).toBeGreaterThan(systems[i]!.bottom));
  });
  it('only has the hand and the bars that are asked for', () => {
    const sheet = engrave(long, { width: 90, hands: 'left', from: 2, to: 3 });
    expect(glyphs(sheet, 'treble')).toHaveLength(0);
    expect(sheet.bars).toHaveLength(2);
    expect(sheet.moments.has(64)).toBe(true);
    expect(sheet.moments.has(0)).toBe(false);
  });
  it('has a clef on every staff, and the time only at the beginning', () => {
    const sheet = engrave(long, { width: 40 });
    expect(glyphs(sheet, 'treble')).toHaveLength(sheet.systems.length);
    expect(glyphs(sheet, 'bass')).toHaveLength(sheet.systems.length);
    expect(texts(sheet, 'time')).toHaveLength(4);
  });
  it('writes the fingers above the right hand and below the left one', () => {
    const sheet = engrave(made('C4:w=1', 'C3:w=5'), { width: 40 });
    const [one, five] = ['1', '5'].map((f) => texts(sheet, 'finger').find((t) => t.text === f)!);
    const { right, left } = sheet.systems[0]!.staves;
    expect(one!.y).toBeLessThan(right!);
    expect(five!.y).toBeGreaterThan(left! + 4);
  });
  it('writes the names if somebody wants them', () => {
    const sheet = engrave(made('C4:h D4'), { width: 40, name: (p) => 'CDEFGAB'[p.step]! });
    expect(texts(sheet, 'name').map((t) => t.text)).toEqual(['C', 'D']);
  });
  it('gives every stem the right side: up for the low ones, down for the high ones', () => {
    const sheet = engrave(made('E4:h D5'), { width: 40 });
    const stem = (of: string) => sheet.marks.find((m): m is Extract<Mark, { kind: 'line' }> => m.kind === 'line' && m.of === of && m.x === m.to[0])!;
    expect(stem('right-0').to[1]).toBeLessThan(stem('right-0').y);
    expect(stem('right-16').to[1]).toBeGreaterThan(stem('right-16').y);
  });
  it('draws a bow for every note that goes on, and half of one on each line if it goes on in the next', () => {
    const tied = made('C4:w~ | C4:w');
    const bows = (width: number) => engrave(tied, { width }).marks.filter((m) => m.kind === 'curve' && m.of);
    expect(bows(60)).toHaveLength(1);
    expect(engrave(tied, { width: 14 }).systems).toHaveLength(2);
    expect(bows(14)).toHaveLength(2);
  });
  it('puts a whole rest into the middle of the bar', () => {
    const sheet = engrave(made('-:w', 'C3:q D3 E3 F3'), { width: 60 });
    const [rest] = glyphs(sheet, 'restw');
    const [bar] = sheet.bars;
    expect(rest!.x).toBeCloseTo((bar!.from + bar!.to) / 2);
  });
});
