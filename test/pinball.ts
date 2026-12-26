import { LANE } from '../src/games/pinball/board.ts';
import type { Play } from '../src/games/pinball/play.ts';

export const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** A whole game of pinball, by somebody who is not very good at it, and whose browser is sometimes slow. */
export function game(it: Play, seed: number): Play {
  const random = dice(seed);
  it.fresh();
  for (let seconds = 0; !it.score.over && seconds < 1500;) {
    const dt = 0.006 + random() * 0.03;
    seconds += dt;
    it.run(dt);
    const { ball, flippers } = it.board;
    if (it.waits) {
      if (it.pull < 0) it.plunge(true);
      else if (it.pull > 0.3 + random() * 0.7) it.plunge(false);
    }
    const near = !!ball && ball.x < LANE && ball.y < 0.22 && ball.y > 0.12 && seconds % 0.5 < 0.3;
    for (const side of [0, 1] as const) {
      const up = near && ball.x < LANE / 2 === !side;
      if (flippers[side]!.held !== up) it.flip(side, up);
    }
    if (random() < 0.002) it.push(random() < 0.5 ? 0 : 1);
    // Somebody rings the bell.
    if (random() < 0.0004) {
      it.rest();
      it.flip(0, true);
      it.flip(0, false);
    }
  }
  return it;
}
