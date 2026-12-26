import { expect, it } from 'vitest';
import { BALLS, fresh, hit, lost, Pendulum, type Score, start, tilted } from './rules';

const all = (score: Score, ...ids: string[]) => ids.reduce((s, id) => hit(s, id).score, score);
const letters = ['letter 0', 'letter 1', 'letter 2', 'letter 3', 'letter 4', 'letter 5'];

it('counts nothing before somebody plays, and nothing after the last ball', () => {
  expect(hit(fresh(), 'bumper 0').score.points).toBe(0);
  let score = start();
  for (let i = 1; i < BALLS; i++) {
    expect(score.ball).toBe(i);
    score = lost(score).score;
  }
  const end = lost(score);
  expect(end.score.over).toBe(true);
  expect(end.news).toContain('last ball');
  expect(hit(end.score, 'bumper 0').score.points).toBe(0);
});

it('makes the hills worth ten times as much while they are lit', () => {
  const dark = hit(start(), 'bumper 0');
  expect([dark.score.points, dark.bells]).toEqual([10, ['ten']]);
  const lit = all(start(), 'star');
  expect(hit(lit, 'bumper 0').score.points - lit.points).toBe(100);
  expect(all(lit, 'star').lit).toBe(false);
});

it('counts more often for whoever gets through all three lanes', () => {
  const two = all(start(), 'lane 0', 'lane 1', 'lane 2');
  expect([two.times, two.lanes]).toEqual([2, [false, false, false]]);
  expect(hit(two, 'bumper 1').bells).toEqual(['ten', 'ten']);
  let most = two;
  for (let i = 0; i < 9; i++) most = all(most, 'lane 0', 'lane 1', 'lane 2');
  expect(most.times).toBe(5);
  // The next ball begins at the beginning.
  expect(lost(most).score.times).toBe(1);
});

it('gives the same ball again to whoever finishes the word', () => {
  const five = all(start(), ...letters.slice(0, 5));
  expect(five.again).toBe(false);
  const { score, bells, news } = hit(five, letters[5]!);
  expect(score).toMatchObject({ again: true, points: 6 * 500 + 5000 });
  expect(bells.at(-1)).toBe('knock');
  expect(news).toContain('LISBOA');
  const next = lost(score).score;
  expect([next.ball, next.again]).toEqual([1, false]);
  expect(lost(next).score.ball).toBe(2);
});

it('keeps the letters from one ball to the next', () => {
  expect(lost(all(start(), 'letter 2')).score.letters[2]).toBe(true);
});

it('forgives one push, but not three in a row', () => {
  const one = new Pendulum();
  expect([one.push(0), one.push(3), one.push(6)]).toEqual([false, false, false]);
  const many = new Pendulum();
  expect([many.push(0), many.push(0.3), many.push(0.6)]).toEqual([false, false, true]);
  const score = tilted(all(start(), 'bumper 0')).score;
  expect(hit(score, 'bumper 0').score.points).toBe(10);
  // Nobody loses more than the ball for it.
  expect(lost(score).score).toMatchObject({ tilt: false, ball: 2, points: 10 });
});
