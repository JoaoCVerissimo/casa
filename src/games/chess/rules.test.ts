import { describe, expect, it } from 'vitest';
import { Game, square } from './rules';

/** How many ways there are to go on, so many moves deep. */
function ways(game: Game, deep: number): number {
  if (!deep) return 1;
  let n = 0;
  for (const m of game.rough()) {
    if (game.play(m)) n += ways(game, deep - 1);
    game.back();
  }
  return n;
}
const after = (moves: string, fen?: string): Game => {
  const game = new Game(fen);
  for (const text of moves.split(' ')) {
    const m = game.read(text);
    if (m === null) throw new Error(`${text} is not a move in ${game.fen()}`);
    game.play(m);
  }
  return game;
};

/**
 * Whoever writes a chess program counts these positions, because every rule that is a little bit wrong shows. The numbers
 * are the ones everybody else gets as well: https://www.chessprogramming.org/Perft_Results
 */
describe('knows every rule there is', () => {
  for (const [name, fen, counts] of [
    ['from the beginning', undefined, [20, 400, 8902, 197281]],
    ['with everybody in the way of everybody', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
    ['with pawns that take in passing', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
    ['with pawns that become something', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
    ['with a mistake many programs have made', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ] as const)
    it(name, () => {
      const game = new Game(fen);
      const before = game.fen();
      expect(counts.map((_, i) => ways(game, i + 1))).toEqual(counts);
      expect(game.fen()).toBe(before);
    });
});

it('writes a position down, and reads it again', () => {
  expect(new Game().fen()).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  expect(after('e4 c5 Nf3').fen()).toBe('rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2');
  const some = 'r3k2r/8/8/3pP3/8/8/8/R3K2R w Kq d6 0 14';
  expect(new Game(some).fen()).toBe(some);
});

it('knows the same position again, however somebody got there', () => {
  const [a, b] = [after('e4 e5 Nf3 Nc6 Bc4'), after('Nf3 Nc6 e4 e5 Bc4')];
  expect([a.mark, a.spare]).toEqual([b.mark, b.spare]);
  const c = new Game(a.fen());
  expect([c.mark, c.spare]).toEqual([a.mark, a.spare]);
});

it('writes moves the way people do', () => {
  const game = after('e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O');
  expect(game.fen()).toBe('r1bqkbnr/1pp2ppp/p1p5/4p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 1 5');
  const write = (fen: string, a: string, b: string, into?: number) => {
    const it = new Game(fen);
    return it.write(it.find(square(a), square(b), into)!);
  };
  expect(write('4k3/8/8/8/8/8/4K3/R6R w - - 0 1', 'a1', 'd1')).toBe('Rad1');
  expect(write('4k3/8/8/R7/8/8/4K3/R7 w - - 0 1', 'a1', 'a3')).toBe('R1a3');
  expect(write('3k4/8/8/8/Q6Q/8/8/4K2Q w - - 0 1', 'h4', 'e4')).toBe('Qh4e4');
  expect(write('8/P6k/8/8/8/8/8/K7 w - - 0 1', 'a7', 'a8', 2)).toBe('a8=N');
  expect(write('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', 'e5', 'd6')).toBe('exd6');
  expect(write('6k1/5ppp/8/8/8/8/8/R3K3 w Q - 0 1', 'a1', 'a8')).toBe('Ra8#');
});

it('knows when it is over, and why', () => {
  expect(after('f3 e5 g4 Qh4').over()).toBe('mate');
  expect(new Game('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').over()).toBe('stalemate');
  expect(new Game('8/8/4k3/8/8/3BK3/8/8 w - - 0 1').over()).toBe('material');
  expect(new Game('8/8/4k3/8/8/2NBK3/8/8 w - - 0 1').over()).toBeNull();
  expect(new Game('4k3/8/8/8/8/8/8/R3K3 w - - 100 90').over()).toBe('fifty');
  const twice = 'Nf3 Nf6 Ng1 Ng8';
  expect(after(twice).over()).toBeNull();
  expect(after(`${twice} ${twice}`).over()).toBe('repetition');
});

it('does not let anybody do what is not allowed', () => {
  // Out of check, through check, and with a king who has moved before.
  for (const fen of ['4k3/8/8/8/4r3/8/8/4K2R w K - 0 1', '4k3/8/8/8/5r2/8/8/4K2R w K - 0 1', '4k3/8/8/8/8/8/8/4K2R w - - 0 1']) expect(new Game(fen).find(square('e1'), square('g1')), fen).toBeNull();
  // A piece that stands in front of its king stays there.
  expect(new Game('4k3/8/8/8/4r3/8/4B3/4K3 w - - 0 1').find(square('e2'), square('d3'))).toBeNull();
  expect(new Game().read('e5')).toBeNull();
});
