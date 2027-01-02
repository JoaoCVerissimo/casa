import { describe, expect, it } from 'vitest';
import { clicks, countIn, numberOf, score, steps, strokes, tickOf, type Lines } from './score';

const lines = (more: Partial<Lines> = {}): Lines => ({ key: 'C major', time: '4/4', speed: 120, right: ['E4:q=3 E4 F4:h | G4:w'], left: ['C3+G3:w=5.1 | -:w'], ...more });

describe('a piece that is written down', () => {
  it('becomes notes that begin somewhere and last for a while', () => {
    const it = score(lines());
    expect(it.bars).toEqual([{ at: 0, long: 32 }, { at: 32, long: 32 }]);
    expect(it.right.map((e) => [e.at, e.long, e.notes[0]?.key, e.notes[0]?.finger])).toEqual([[0, 8, 64, 3], [8, 8, 64, undefined], [16, 16, 65, undefined], [32, 32, 67, undefined]]);
    expect(it.left[0]!.notes.map((n) => [n.key, n.finger])).toEqual([[48, 5], [55, 1]]);
    expect(it.left[1]!.notes).toEqual([]);
  });

  it('is played in steps: what is pressed together, and what comes after that', () => {
    const it = score(lines());
    expect(steps(it).map((s) => [s.at, s.strokes.map((n) => n.key)])).toEqual([[0, [48, 55, 64]], [8, [64]], [16, [65]], [32, [67]]]);
    expect(steps(it, 'left')).toHaveLength(1);
  });

  it('has one long note where two are tied, and nobody presses it twice', () => {
    const it = score(lines({ right: ['C4:h D4~ | D4:w'], left: [] }));
    expect(strokes(it).map((s) => [s.key, s.at, s.long])).toEqual([[60, 0, 16], [62, 16, 48]]);
  });

  it('may begin in the middle of a bar, and then its last one is shorter', () => {
    const it = score(lines({ time: '3/4', upbeat: 'q', right: ['G4:q | C5:h. | C5:h'], left: [] }));
    expect(it.bars.map((b) => b.long)).toEqual([8, 24, 16]);
    expect([0, 1, 2].map((i) => numberOf(it, i))).toEqual([0, 1, 2]);
    // One, two, three, one, two, and then the first note is on three.
    expect(countIn(it)).toBe(5);
    expect(clicks(it).map((c) => c.first)).toEqual([false, true, false, false, true, false]);
  });

  it('knows how long the foot stays down', () => {
    expect(score(lines({ pedal: ['h h | -h h'] })).pedal).toEqual([{ from: 0, to: 16 }, { from: 16, to: 32 }, { from: 48, to: 64 }]);
  });

  it.each<[string, Partial<Lines>]>([
    ['Bar 2, right hand: it is 3 quarters long', { right: ['C4:w | C4:h.'] }],
    ['Bar 1, left hand: it is 2 quarters long', { left: ['C3:h | C3:w'] }],
    ['The right hand has 2 bars, and the left one 1', { left: ['C3:w'] }],
    ['cannot be read', { right: ['C4:x | C4:w'] }],
    ['has 2 notes and 1 fingers', { right: ['C4+E4:w=1 | C4:w'] }],
    ['is not a key', { key: 'H major' }],
    ['is not a time', { time: '4/5' }],
    ['The foot has 4 quarters to do', { pedal: ['w'] }],
  ])('says so when something is wrong: %s', (what, wrong) => expect(() => score(lines(wrong))).toThrow(what));
});

it('a beat takes as long as the metronome says', () => {
  // 120 beats a minute are two a second, and a quarter has eight steps.
  expect(tickOf(score(lines())) * 8).toBeCloseTo(0.5);
  expect(tickOf(score(lines()), 0.5) * 8).toBeCloseTo(1);
  // In three eight, a beat is an eighth.
  expect(tickOf(score(lines({ time: '3/8', right: ['C4:q.'], left: [] }))) * 4).toBeCloseTo(0.5);
});

describe('one hand alone', () => {
  it('can be either of them', () => {
    const it_ = score({ key: 'C major', time: '4/4', speed: 60, right: [], left: ['C3:w | G3:w'] });
    expect(it_.bars).toHaveLength(2);
    expect(it_.right).toEqual([]);
    expect(strokes(it_).map((s) => s.hand)).toEqual(['left', 'left']);
  });
  it('still has to add up', () => expect(() => score({ key: 'C major', time: '4/4', speed: 60, right: [], left: ['C3:w | G3:h'] })).toThrow(/Bar 2, left hand/));
});
