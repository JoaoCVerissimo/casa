import { describe, expect, it } from 'vitest';
import { Game } from './rules';
import { answer, judge, LEVELS, think } from './think';

const best = (fen: string, deep = 6, nodes = 400_000) => {
  const game = new Game(fen);
  return game.write(think(game, { deep, nodes }).move);
};
/** The same numbers every time. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('whoever sits on the other side of the board', () => {
  it('sees a mate when there is one', () => {
    expect(best('6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1')).toBe('Ra8#');
    // In two moves, and only because black has to move. Paul Morphy is said to have come up with it as a boy.
    expect(best('kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1')).toBe('Ra6');
    expect(best('r1b1kb1r/pppp1ppp/5q2/4n3/3KP3/2N3PN/PPP4P/R1BQ1B1R b kq - 0 1')).toBe('Bc5+');
  });

  it('takes what is free, and leaves what is not', () => {
    expect(best('4k3/8/8/3q4/8/8/3R4/3K4 w - - 0 1')).toBe('Rxd5');
    // The pawn is guarded, and a queen is worth more than that.
    expect(best('4k3/2p5/3p4/8/8/8/3Q4/3K4 w - - 0 1')).not.toBe('Qxd6');
  });

  it('gets out of a lost game with a draw if it can', () => {
    // Black is a queen ahead. But whoever gives checks for ever does not lose, and neither does whoever takes the last rook.
    expect(think(new Game('k7/8/8/8/8/8/1r6/K7 w - - 0 1'), { deep: 5, nodes: 100_000 }).worth).toBe(0);
    expect(best('6k1/6p1/8/6Q1/8/8/1q3PPP/r5K1 w - - 0 1', 1)).toBe('Qc1');
  });

  it('thinks the same of both sides', () => {
    const [white, black] = ['r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'rnbqk2r/pppp1ppp/5n2/2b1p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R b KQkq - 4 4'];
    expect(judge(new Game(white))).toBe(judge(new Game(black)));
    expect(judge(new Game())).toBe(8);
  });

  it('never leaves anything behind on the board it thinks on', () => {
    const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
    const game = new Game(fen);
    think(game, { deep: 4, nodes: 60_000 });
    expect(game.fen()).toBe(fen);
    expect(game.past).toHaveLength(0);
  });
});

it('gets better from one level to the next', () => {
  // How much each of them gives away with a move, compared with what somebody sees who looks further. In hundredths of a pawn.
  const some = [
    'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    'r2q1rk1/pp2bppp/2n1bn2/3p4/3N4/1BN1B3/PPP2PPP/R2Q1RK1 b - - 4 11',
    'r3r1k1/pp3pbp/1qp3p1/2B5/2BP2b1/Q1n2N2/P4PPP/3R1K1R b - - 3 17',
    '2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1',
    '8/2k5/3p4/p2P1p2/P2P1P2/8/3K4/8 w - - 0 1',
  ];
  const lost = LEVELS.map(({ id }) => {
    let sum = 0;
    for (const [i, fen] of some.entries())
      for (const seed of [1, 2, 3]) {
        const game = new Game(fen);
        const most = { deep: 4, nodes: 3000 };
        const top = think(game, most).worth;
        game.play(answer(game, id, dice(seed * 100 + i), 0.1));
        sum += Math.min(900, Math.max(0, top + think(game, most).worth)) / 3 / some.length;
      }
    return Math.round(sum);
  });
  const [gentle, casual, steady, sharp] = lost as [number, number, number, number];
  expect(gentle, `${lost}`).toBeGreaterThan(casual);
  expect(casual, `${lost}`).toBeGreaterThan(steady);
  expect(sharp, `${lost}`).toBeLessThan(40);
}, 30_000);
