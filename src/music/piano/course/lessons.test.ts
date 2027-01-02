import { describe, expect, it } from 'vitest';
import { tooMuch } from '../reach.ts';
import { PIECES } from '../pieces/index';
import { score, strokes } from '../score.ts';
import { named, spoken } from '../words.ts';
import { LESSONS } from './lessons.ts';

describe('the course', () => {
  it('has an address for every lesson that no piece has', () => expect(new Set([...LESSONS, ...PIECES].map((l) => l.id)).size).toBe(LESSONS.length + PIECES.length));
  it('only sends people to pieces that exist, and to harder ones later', () => {
    const level = LESSONS.flatMap((l) => (l.then ? [PIECES.find((p) => p.id === l.then)!.level] : []));
    expect(level.length).toBeGreaterThan(3);
    expect(level[0]).toBe(1);
    expect(Math.max(...level)).toBe(level.at(-1));
  });
  it('begins with one hand, and ends with both', () => {
    expect(LESSONS[0]!.tasks.every((t) => !t.left.length || !t.right.length)).toBe(true);
    expect(LESSONS.at(-1)!.tasks.every((t) => t.left.length && t.right.length)).toBe(true);
  });
});

describe.each(LESSONS.map((l) => [l.title, l] as const))('%s', (_, lesson) => {
  const all = lesson.tasks.map(score);
  it('has something to play that adds up', () => expect(all.length).toBeGreaterThan(0));
  it('asks no hand for something impossible', () => expect(all.flatMap((s) => [...tooMuch(s, 'right'), ...tooMuch(s, 'left')])).toEqual([]));
  it('is short: a few sentences, and a few minutes', () => {
    expect(lesson.text.join(' ').split(/\s+/).length).toBeLessThan(130);
    const seconds = all.reduce((sum, s) => sum + (s.bars.at(-1)!.at + s.bars.at(-1)!.long) / 8 / s.speed * 60, 0);
    expect(seconds).toBeLessThan(60);
    for (const s of all) expect(strokes(s).length).toBeGreaterThan(3);
  });
  it('is written without shouting, and names its notes in a way that can be changed', () => {
    for (const text of [...lesson.text, ...lesson.tasks.map((t) => t.says)]) {
      expect(text).not.toContain('!');
      expect(named(text, 'sung')).not.toMatch(/[{}]/);
    }
  });
});

describe('music in words', () => {
  it('writes notes the way somebody wants them', () => {
    expect(named('From {C} to {F#}.', 'letters')).toBe('From C to F\u00a0sharp.');
    expect(named('From {C} to {F#}.', 'sung')).toBe('From dó to fá\u00a0sharp.');
  });
  it('reads every bar aloud, with fingers, lengths and rests', () => {
    const it = score({ key: 'C major', time: '4/4', speed: 60, right: ['C4+E4:h=1.3 -:q G4=5~ | G4:w'], left: ['C3:w=5 | C3:w=5'] });
    expect(spoken(it, 'letters')).toEqual([
      { bar: 1, lines: ['Right hand: C with 1 and E with 3, two beats; rest, one beat; G with 5, one beat.', 'Left hand: low C with 5, four beats.'] },
      { bar: 2, lines: ['Right hand: hold on, four beats.', 'Left hand: low C with 5, four beats.'] },
    ]);
    expect(spoken(it, 'letters', 'left')[0]!.lines).toHaveLength(1);
  });
});
