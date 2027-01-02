import { describe, expect, it } from 'vitest';
import { Patient, remark, Timed, verdict, wants, windows } from './follow';
import { keyOf, pitch } from './notes';
import { score, steps, strokes } from './score';

const want = (...names: string[]) => names.map((name) => ({ pitch: pitch(name), key: keyOf(pitch(name)) }));
const key = (name: string) => keyOf(pitch(name));
const piece = score({ key: 'C major', time: '4/4', speed: 60, right: ['C4:q=1 D4 E4 F4 | C4+E4:h=1.3 G4:h=5'], left: ['C3:w=5 | G3:w=1'] });

describe('what the house says about a wrong note', () => {
  it.each([
    ['D4', ['C4'], 'That was D. C is the next white key to the left.'],
    ['G4', ['D4'], 'That was G. D is three white keys further to the left.'],
    ['F4', ['F#4'], 'That was F. F\u00a0sharp is the black key right next to it, on the right.'],
    ['Bb4', ['B4'], 'That was A\u00a0sharp, a black key. B is the white one right next to it, on the right.'],
    ['C3', ['C4'], 'That is C as well, but an octave too low. The right one is further to the right.'],
    ['C6', ['C4'], 'That is C as well, but two octaves too high. The right one is further to the left.'],
    ['A4', ['C4', 'E4', 'G4'], 'That was A. G is the next white key to the left.'],
    ['C4', ['Bb4'], 'That was C. B\u00a0flat is further to the right.'],
  ])('%s instead of %s', (played, wanted, says) => expect(remark(key(played), want(...wanted))).toBe(says));

  it('uses the names somebody knows', () => expect(remark(62, want('C4'), 'sung')).toBe('That was ré. dó is the next white key to the left.'));
});

it('says what comes next, with the hand and the finger', () => {
  expect(wants(steps(piece)[0]!)).toBe('left hand C, finger 5; right hand C, finger 1');
  expect(wants(steps(piece, 'right')[4]!, 'letters', false)).toBe('C and E, fingers 1 and 3');
});

describe('somebody who waits', () => {
  it('waits for the right note, and goes on with it', () => {
    const it = new Patient(steps(piece, 'right'));
    expect(it.press(key('E4'))).toEqual({ how: 'wrong', key: 64 });
    expect(it.at).toBe(0);
    expect(it.press(key('C4'))).toMatchObject({ how: 'right', done: true });
    expect([it.press(key('D4')), it.press(key('E4')), it.press(key('F4'))].every((r) => r.how === 'right')).toBe(true);
    // Two at once may come one after the other, in any order, and the one that is there already is no mistake.
    expect(it.press(key('E4'))).toMatchObject({ how: 'right', done: false });
    expect(it.press(key('E4'))).toEqual({ how: 'again' });
    expect(it.missing.map((s) => s.key)).toEqual([60]);
    expect(it.press(key('C4'))).toMatchObject({ how: 'right', done: true });
    expect(it.press(key('G4'))).toMatchObject({ done: true });
    expect(it.over).toBe(true);
    expect(it.press(60)).toEqual({ how: 'over' });
  });

  it('counts somebody who looks for a note as wrong once, and remembers the bar', () => {
    const it = new Patient(steps(piece, 'right'));
    for (const name of ['D4', 'E4', 'G4', 'C4']) it.press(key(name));
    it.press(key('E4'));
    expect([...it.slips]).toEqual([[0, 2]]);
  });

  it('is content with one note of a chord if it can only hear one', () => {
    const it = new Patient(steps(piece));
    expect(it.press(key('C3'), true)).toMatchObject({ done: true });
    expect(it.at).toBe(1);
  });
});

describe('somebody who goes on with the beat', () => {
  const beat = 1000;
  const mine = (hands: 'right' | 'left' | 'both' = 'right') => new Timed(strokes(piece, hands).map((s) => ({ ...s, time: (s.at / 8) * beat })), beat);
  const name = (bar: number) => bar + 1;

  it('is happy when everything is there and in time', () => {
    const it = mine();
    for (const s of it.strokes) expect(it.press(s.key, s.time + 40)!.how).toBe('right');
    expect(it.count).toMatchObject({ right: 7, missed: 0, wrong: 0 });
    expect(it.weak).toEqual([]);
    expect(verdict(it, name)).toEqual(['All 7 notes, and all of them in time.']);
  });

  it('knows early from late, and where', () => {
    const it = mine();
    it.strokes.forEach((s, i) => it.press(s.key, s.time + (i < 3 ? -200 : 10)));
    expect(it.results.slice(0, 4).map((r) => r.how)).toEqual(['early', 'early', 'early', 'right']);
    expect(verdict(it, name)).toEqual(['All 7 notes were there.', 'You were ahead of the beat three times, most of all in bar 1. Count aloud, and let the click come first.', 'Have another look at bar 1.']);
  });

  it('knows what was missing and what was something else', () => {
    const it = mine();
    it.press(key('C4'), 0);
    it.press(key('F#4'), 1000);
    it.press(key('E4'), 2000);
    it.press(key('F4'), 3000);
    expect(it.count).toMatchObject({ right: 3, missed: 4, wrong: 1 });
    expect(it.wrong).toEqual([{ key: 66, bar: 0 }]);
    expect(it.weak).toEqual([0, 1]);
    expect(verdict(it, name)[1]).toBe('One other key got in the way.');
  });

  it('gives every note only once, to the one it was closest to', () => {
    const it = new Timed([0, 500].map((time, i) => ({ ...strokes(piece, 'right')[0]!, at: i * 4, time })), 1000);
    expect(it.press(60, 300)!.stroke.at).toBe(4);
    expect(it.press(60, 310)!.stroke.at).toBe(0);
    expect(it.press(60, 320)).toBeNull();
  });

  it('hears nothing when nobody plays', () => expect(verdict(mine(), name)).toEqual(['I did not hear any of the notes. The first one comes after the clicks.']));

  it('is not stricter than people are, and not blind either', () => {
    // At a slow speed a tenth of a second is fine. At a fast one, the next note must not count for this one.
    expect(windows(1000)).toEqual({ good: 120, most: 360 });
    expect(windows(400).most).toBeLessThan(200);
  });
});
