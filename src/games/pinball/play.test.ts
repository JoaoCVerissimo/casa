import { expect, test } from 'vitest';
import { LANE } from './board';
import { Play } from './play';

test('A whole game: five balls go up the lane, somebody flips whenever one comes down, and the best score stays.', { timeout: 30_000 }, () => {
  const it = new Play();
  it.plunge(true);
  expect(it.pull).toBe(-1);
  for (let game = 0; game < 2; game++) {
    it.fresh();
    let [served, seconds] = [0, 0];
    for (; !it.score.over && seconds < 1200; seconds += 1 / 60) {
      it.run(1 / 60);
      const { ball, flippers } = it.board;
      if (it.waits) {
        if (it.pull < 0) {
          served++;
          it.plunge(true);
        } else if (it.pull > 0.55) it.plunge(false);
      }
      // Whoever never lets go can keep the ball on a flipper for as long as they like.
      const near = !!ball && ball.x < LANE && ball.y < 0.22 && ball.y > 0.12 && seconds % 0.5 < 0.3;
      for (const side of [0, 1] as const) {
        const up = near && ball.x < LANE / 2 === !side;
        if (flippers[side]!.held !== up) it.flip(side, up);
      }
    }
    expect(it.score.over).toBe(true);
    // Whoever finishes the word gets the same ball again, so there may be more than five.
    expect(served).toBeGreaterThanOrEqual(5);
    expect(it.score.points).toBeGreaterThan(300);
    expect(it.best).toBeGreaterThanOrEqual(it.score.points);
    expect(it.news).toContain('That was the last ball');
  }
});

test('Whoever leaves finds the ball where it was, and whoever pushes too hard loses it.', () => {
  const it = new Play();
  it.fresh();
  // Nobody has to hurry before the ball is played.
  it.rest();
  expect(it.paused).toBe(false);
  it.plunge(true);
  for (let i = 0; i < 60; i++) it.run(1 / 60);
  it.plunge(false);
  for (let i = 0; i < 40; i++) it.run(1 / 60);
  it.rest();
  const { x, y } = it.board.ball!;
  expect(it.run(1 / 60)).toBe(false);
  expect(it.board.ball).toMatchObject({ x, y });
  it.flip(0, true);
  expect(it.run(1 / 60)).toBe(true);
  expect(it.board.ball!.x === x && it.board.ball!.y === y).toBe(false);

  for (let i = 0; i < 4; i++) it.push(1);
  expect(it.score.tilt).toBe(true);
  it.flip(1, true);
  expect(it.board.flippers[1]!.held).toBe(false);
});

test('Nobody has to pull twice, however soon after the ball has come up they begin.', () => {
  // It bounces a little at first, and whoever pulled in the middle of that used to be ignored.
  for (let early = 0; early < 0.2; early += 0.01) {
    const it = new Play();
    it.fresh();
    for (let t = 0; t < early; t += 1 / 100) it.run(1 / 100);
    it.plunge(true);
    for (let i = 0; i < 60; i++) it.run(1 / 60);
    expect(it.pull, `after ${early.toFixed(2)} seconds`).toBeGreaterThan(0.7);
    it.plunge(false);
    for (let i = 0; i < 20; i++) it.run(1 / 60);
    expect(it.board.ball!.y).toBeGreaterThan(0.4);
  }
  // And whoever has let go in the meantime does not play it by accident.
  const it = new Play();
  it.fresh();
  it.run(0.09);
  it.plunge(true);
  it.plunge(false);
  for (let i = 0; i < 60; i++) it.run(1 / 60);
  expect(it.pull).toBe(-1);
  expect(it.waits).toBe(true);
});
