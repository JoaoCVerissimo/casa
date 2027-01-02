import { describe, expect, it } from 'vitest';
import { FIRST, lookBack, mateIn, scales, type Hindsight } from './hindsight';
import { long, replayed } from './names';
import { BISHOP, Game, KNIGHT, QUEEN } from './rules';
import { answer, MATE, think } from './think';

/** A game the way it is printed in a book, as the list of moves that is kept. */
const moves = (text: string): string[] => {
  const game = new Game();
  return text.split(' ').map((it) => {
    const m = game.read(it);
    if (m === null) throw new Error(`${it} is not allowed in ${game.fen()}`);
    game.play(m);
    return long(m);
  });
};
/** What was called a mistake, with who made it and what would have been better. */
const turns = (text: string, { moments }: Hindsight) => moments.map(({ at, better, why }) => {
  const game = replayed(moves(text).slice(0, at));
  return { move: text.split(' ')[at], white: at % 2 === 0, better: game.write(game.read(better)!), why };
});

/** With a clock that always says it takes far too long. So this is the least that anybody gets, on the slowest phone there is, and it still has to be right. */
const slowly = (text: string): Hindsight => {
  let now = 0;
  return lookBack(moves(text), undefined, () => (now += 1e7));
};

describe('looking back at a game', () => {
  it('finds the move that let somebody be mated', () => {
    // The shortest game there is, and the one that everybody loses once.
    const fool = 'f3 e5 g4 Qh4#';
    expect(turns(fool, slowly(fool))).toMatchObject([{ move: 'g4', white: true, why: { how: 'mated', moves: 1 } }]);
    const scholar = 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#';
    expect(turns(scholar, slowly(scholar))).toMatchObject([{ move: 'Nf6', white: false, why: { how: 'mated', moves: 1 } }]);
    // Légal took this from somebody around 1750. The queen looks free, and taking her is the mistake. Giving her away was none.
    const legal = 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#';
    expect(turns(legal, slowly(legal))).toMatchObject([{ move: 'Bxd1', better: 'dxe5', why: { how: 'mated', moves: 2 } }]);
  });

  it('finds a mate that nobody has seen', () => {
    // Everybody is ready for the mate on f7, and then the queen goes for a walk.
    const text = 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qe2 Be7';
    expect(turns(text, slowly(text))).toMatchObject([{ move: 'Nf6', why: { how: 'mated', moves: 1 } }, { move: 'Qe2', better: 'Qxf7#', why: { how: 'missed', moves: 1 } }]);
  });

  it('says which piece was lost, and which one was left standing', () => {
    const queen = 'e4 e5 Nf3 Nc6 Bc4 Qg5 Nxg5';
    expect(turns(queen, slowly(queen))).toMatchObject([{ move: 'Qg5', why: { how: 'lost', what: QUEEN } }]);
    // A bishop for a pawn is a bishop lost, even if it is not worth quite as much.
    const bishop = 'e4 b6 Nf3 Bb7 d3 Bxe4 dxe4 h6 h3 a6';
    expect(turns(bishop, slowly(bishop))).toMatchObject([{ move: 'Bxe4', why: { how: 'lost', what: BISHOP } }]);
    // The knight on d4 would have been taken back, so going there was fine. Forgetting to do so was not.
    const knight = 'e4 e5 Nf3 d6 Bc4 Nc6 O-O Nd4 Nxd4 h6 Nb3';
    expect(turns(knight, slowly(knight))).toMatchObject([{ move: 'h6', better: 'exd4', why: { how: 'left', what: KNIGHT } }]);
  });

  it('calls nothing a mistake that was the best part of a famous game', () => {
    // Byrne against Fischer, New York 1956. He gives his queen away at move 17, and wins. Donald Byrne did make mistakes.
    const fischer = 'Nf3 Nf6 c4 g6 Nc3 Bg7 d4 O-O Bf4 d5 Qb3 dxc4 Qxc4 c6 e4 Nbd7 Rd1 Nb6 Qc5 Bg4 Bg5 Na4 Qa3 Nxc3 bxc3 Nxe4 Bxe7 Qb6 Bc4 Nxc3 Bc5 Rfe8+ Kf1 Be6 Bxb6 Bxc4+ Kg1 Ne2+ Kf1 Nxd4+ Kg1 Ne2+ Kf1 Nc3+ Kg1 axb6 Qb4 Ra4 Qxb6 Nxd1';
    const it = slowly(fischer);
    expect(turns(fischer, it).filter(({ white }) => !white)).toEqual([]);
    // On a slow computer there is a lot less to it: half of what it would take is the first look alone, if there was time.
    expect(it.nodes).toBeLessThan(it.worth.length * FIRST.nodes * 2);
    // Morphy against two noblemen in the opera, Paris 1858. Both rooks, a knight and the queen go, and none of that was wrong.
    const morphy = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#';
    const found = turns(morphy, slowly(morphy)).map((it) => it.move);
    for (const given of ['Nxb5', 'Rxd7', 'Qb8+']) expect(found).not.toContain(given);
  }, 90_000);

  it('is still right when somebody looks a lot further', () => {
    // Two beginners who make mistakes all the time, always the same ones.
    let seed = 4242;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const game = new Game();
    const all: string[] = [];
    while (!game.over() && all.length < 26) {
      const m = answer(game, all.length % 2 ? 'gentle' : 'casual', random, 0.1);
      all.push(long(m));
      game.play(m);
    }
    let now = 0;
    const { moments } = lookBack(all, undefined, () => (now += 1e7));
    expect(moments.length).toBeGreaterThan(0);
    for (const { at, played, better, harmless } of moments) {
      const then = (text: string) => {
        const it = replayed([...all.slice(0, at), text]);
        return it.over() === 'mate' ? MATE : -think(it, { deep: 20, nodes: 120_000 }).worth;
      };
      if (!harmless) expect(scales(then(better)) - scales(then(played)), `${played} instead of ${better} at ${at}`).toBeGreaterThan(0.15);
    }
  }, 90_000);

  it('says how every position was, one more than there are moves, and how far it is', () => {
    const shares: number[] = [];
    const text = 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#';
    let now = 0;
    const { worth } = lookBack(moves(text), (share) => shares.push(share), () => (now += 1e7));
    expect(worth).toHaveLength(8);
    expect(worth.slice(-2).map(mateIn)).toEqual([1, 0]);
    // For black, the same is a number below zero.
    expect(slowly('f3 e5 g4 Qh4#').worth.at(-1)).toBe(-MATE);
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
    expect(shares.at(-1)).toBe(1);
    expect(shares[0]).toBeGreaterThan(0);
  });

  it('has nothing against one of the oldest openings there is', () => {
    expect(slowly('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5').moments).toEqual([]);
  });

  it('has nothing to say about a game that has hardly begun, and stops where a list makes no sense', () => {
    expect(lookBack([])).toMatchObject({ moments: [], worth: [expect.any(Number)] });
    expect(lookBack(['e2e4', 'e2e4', 'd7d5']).worth).toHaveLength(2);
  });
});
