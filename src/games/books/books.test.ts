import { describe, expect, test } from 'vitest';
import { anyWay, circles } from '../../../test/patience';
import { LANE, START, TARGETS } from '../pinball/board';
import { BALL } from '../pool/physics';
import { from, Game, KING, nameOf, square, to } from '../chess/rules';
import { DEALS } from '../patience/deals';
import { deal, open, won } from '../patience/rules';
import { solve } from '../patience/solve';
import { WEEK } from '../together/store';
import { games, TITLES } from '../pages';
import { pages as chess } from './chess';
import { printed } from './film';
import { played as playChess, type ChessFrame } from './films/chess';
import { played as playPatience } from './films/patience';
import { played as playPinball, type PinballScene } from './films/pinball';
import { played as playPool, type PoolFrame } from './films/pool';
import { books } from './index';
import { DEAL, pages as patience } from './patience';
import { pages as pinball } from './pinball';
import { pages as pool } from './pool';

const page = <P extends { title: string }>(pages: readonly P[], title: string): P => {
  const it = pages.find((p) => p.title === title);
  if (!it) throw new Error(`There is no page called ${title}.`);
  return it;
};
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];
/** The angle between two directions, in degrees. */
const between = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]) => (Math.acos((a * c + b * d) / Math.hypot(a, b) / Math.hypot(c, d)) * 180) / Math.PI;

describe('Every book', () => {
  test.each(games)('about $name has a title, and pages that all say something and show something.', ({ id }) => {
    expect(TITLES[id].title).not.toBe('');
    const pages = books[id];
    expect(pages.length).toBeGreaterThan(9);
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
    for (const { title, text, about } of pages) {
      expect(text.length, title).toBeGreaterThan(1);
      expect(about, title).toMatch(/^[A-Z].{20,}\.$/);
    }
  });

  test('ends its sentences, never shouts, and closes its italics again.', () => {
    const all = Object.values(books).flat();
    const said = [...chess, ...pool, ...patience].flatMap((p) => p.film.map((s) => s.say)).concat(pinball.flatMap((p) => p.film.scenes.map((s) => s.say)));
    for (const it of [...all.flatMap((p) => p.text.flat()), ...said]) {
      expect(it, it).not.toMatch(/!|\s\s| $/);
      expect(it.split('*').length % 2, it).toBe(1);
    }
    for (const it of said) expect(it, it).toMatch(/[.,?]$/);
    expect(printed('A *pin* it is.')).toEqual([{ text: 'A ', leans: false }, { text: 'pin', leans: true }, { text: ' it is.', leans: false }]);
  });
});

describe('Chess: a picture', () => {
  // Whoever plays a move that is not allowed gets an error from `played`, and so does whoever writes one down wrong.
  const all = chess.flatMap((p) => playChess(p.film).map((frame, i) => ({ frame, scene: p.film[i]!, name: `${p.title}, ${i + 1}` })));

  test('never shows a move that the board would not allow.', () => {
    expect(all.filter(({ scene }) => scene.move).length).toBeGreaterThan(60);
    expect(() => playChess([{ say: 'No.', move: 'Ke2' }])).toThrow('not a move');
    expect(() => playChess([{ say: 'Without saying that it is mate.', set: '6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1', move: 'Re8' }])).toThrow('It would be Re8#');
    expect(() => playChess([{ say: 'It is shut in.', goes: 'a1' }])).toThrow('cannot move');
  });

  test('only says checkmate when it is.', () => {
    for (const { frame, scene, name } of all) {
      if (/\b(check)?mate\b/i.test(scene.say)) expect(new Game(frame.fen).over(), name).toBe('mate');
    }
    // And the sign for it stands behind every move that ends a game, because `played` does not accept it any other way.
    expect(all.filter(({ scene }) => scene.move?.endsWith('#')).length).toBeGreaterThan(4);
  });

  test('counts the squares right.', () => {
    const counted = all.flatMap(({ frame, scene, name }) => {
      const word = scene.say.toLowerCase().match(new RegExp(`\\b(twenty-seven|${NUMBERS.slice(2).join('|')})\\b`))?.[1];
      return scene.goes && !scene.stuck && word && !/Three of|either side/.test(scene.say) ? [[name, word === 'twenty-seven' ? 27 : NUMBERS.indexOf(word), frame.goes.length] as const] : [];
    });
    expect(counted.length).toBeGreaterThan(7);
    for (const [name, said, there] of counted) expect(there, name).toBe(said);
    // And the king next to a rook has lost three of his eight.
    expect(playChess(page(chess, 'The queen and the king').film)[2]!.goes).toHaveLength(8 - 3);
  });

  test('of a draw shows one: nobody attacks him, and he cannot move.', () => {
    const [, draw, , mate] = playChess(page(chess, 'When nobody wins').film) as [ChessFrame, ChessFrame, ChessFrame, ChessFrame];
    expect(new Game(draw.fen).over()).toBe('stalemate');
    expect(new Game(mate.fen).over()).toBe('mate');
  });

  test('is right about a pin: a rook may still go along the line, up to whoever pins it, and a knight may not move.', () => {
    expect(page(chess, 'In a line').text[0]).toContain('may only move along that line, and a knight cannot even do that');
    const goes = (piece: string) => {
      const game = new Game(`4k3/ppp2ppp/8/4${piece}3/8/8/PPP2PPP/4R1K1 b - - 0 1`);
      return game.moves().filter((m) => from(m) === square('e5')).map((m) => nameOf(to(m))).sort();
    };
    expect(goes('r')).toEqual(['e1', 'e2', 'e3', 'e4', 'e6', 'e7']);
    expect(goes('n')).toEqual([]);
  });

  test('of a fork attacks two at once, and one of them is the king.', () => {
    const [, fork] = playChess(page(chess, 'Two at once').film);
    const game = new Game(fork!.fen);
    expect(game.check()).toBe(true);
    game.skip();
    expect(game.moves().map((m) => game.write(m)).filter((m) => m.startsWith('Nx'))).toContain('Nxa8');
  });

  test('of two rooks on a ladder leaves the king one way to go: up.', () => {
    const film = page(chess, 'How to finish').film;
    playChess(film).forEach((frame, i) => {
      if (!film[i]!.move?.endsWith('+')) return;
      const game = new Game(frame.fen);
      const row = Number(nameOf(game.board.indexOf(-KING))[1]);
      const rows = game.moves().map((m) => Number(nameOf((m >> 7) & 127)[1]));
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) expect(r).toBe(row + 1);
    });
  });

  test('of a whole game is the one that Morphy played in Paris, up to the last move.', () => {
    // As it has been printed in every collection since 1858.
    const paris = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#';
    const film = page(chess, 'A whole game').film;
    expect(film.flatMap((s) => s.move ?? []).join(' ')).toBe(paris);
    expect(new Game(playChess(film).at(-1)!.fen).over()).toBe('mate');
  });
});

describe('Pool: a picture', () => {
  const shots = pool.flatMap((p) => playPool(p.film).map((frame, i) => ({ frame, scene: p.film[i]!, name: `${p.title}, ${i + 1}` })));
  /** Which way a ball goes in the first moments after something has happened to it. */
  const leaves = ({ tracks, events }: PoolFrame, id: number, wait = 0.05, long = 0.12): [number, number] => {
    const at = events.find((e) => e.sort === 'ball')!.at;
    const { way } = tracks.find((t) => t.id === id)!;
    const [a, b] = [at + wait, at + wait + long].map((t) => Math.round(t * 60) * 3) as [number, number];
    return [way[b]! - way[a]!, way[b + 1]! - way[a + 1]!];
  };
  const ahead = ({ way }: PoolFrame): [number, number] => [Math.cos(way), Math.sin(way)];
  /** How far the white one is from where it met the other one, in the end. */
  const rests = ({ tracks, ghost, way }: PoolFrame) => {
    const w = tracks.find((t) => t.id === 0)!.way;
    const [x, y] = [w.at(-3)! - ghost.x, w.at(-2)! - ghost.y];
    return { far: Math.hypot(x, y), on: x * Math.cos(way) + y * Math.sin(way) };
  };

  test('ends the way its page says: who goes down, and where the white one stays.', () => {
    let checked = 0;
    for (const { frame, scene: { ends }, name } of shots) {
      if (!ends) continue;
      checked++;
      if (ends.pots) expect(frame.pots, name).toEqual(ends.pots);
      const { on } = rests(frame);
      if (ends.white === 'stays') expect(Math.abs(on), name).toBeLessThan(BALL);
      if (ends.white === 'follows') expect(on, name).toBeGreaterThan(BALL * 5);
      if (ends.white === 'comes back') expect(on, name).toBeLessThan(-BALL * 8);
    }
    expect(checked).toBeGreaterThan(12);
  });

  test('of a full, a half and a thin one shows what the text says: straight on, thirty degrees, and slower each time.', () => {
    const [full, half, thin] = playPool(page(pool, 'Full, half, thin').film) as [PoolFrame, PoolFrame, PoolFrame];
    expect(between(ahead(full), leaves(full, 1))).toBeLessThan(1);
    expect(between(ahead(half), leaves(half, 1))).toBeGreaterThan(27);
    expect(between(ahead(half), leaves(half, 1))).toBeLessThan(33);
    expect(between(ahead(thin), leaves(thin, 1))).toBeGreaterThan(50);
    const speed = [full, half, thin].map((f) => Math.hypot(...leaves(f, 1)));
    expect(speed[1]).toBeLessThan(speed[0]! * 0.95);
    expect(speed[2]).toBeLessThan(speed[1]! * 0.7);
  });

  test('of a ball that slides parts them at a right angle, and of one that rolls turns it off by about thirty degrees.', () => {
    const [slides, rolls] = playPool(page(pool, 'Where the white one goes').film) as [PoolFrame, PoolFrame];
    expect(between(leaves(slides, 0, 0.02, 0.05), leaves(slides, 1, 0.02, 0.05))).toBeGreaterThan(84);
    expect(between(leaves(slides, 0, 0.02, 0.05), leaves(slides, 1, 0.02, 0.05))).toBeLessThan(96);
    const off = between(ahead(rolls), leaves(rolls, 0, 0.5, 0.2));
    expect(off).toBeGreaterThan(25);
    expect(off).toBeLessThan(38);
  });

  test('of a cushion sends it back at nearly the same angle, and side takes it to that side.', () => {
    const back = (f: PoolFrame): [number, number] => {
      const at = Math.round((f.events.find((e) => e.sort === 'cushion')!.at + 0.25) * 60) * 3;
      const { way } = f.tracks[0]!;
      return [way[at + 30]! - way[at]!, way[at + 31]! - way[at + 1]!];
    };
    const [bounce] = playPool(page(pool, 'Cushions').film) as [PoolFrame];
    const [x, y] = back(bounce);
    expect(y).toBeLessThan(0);
    expect(Math.abs((Math.atan2(-y, x) * 180) / Math.PI - 50)).toBeLessThan(10);
    const [none, left, right] = playPool(page(pool, 'Side').film).map((f) => back(f)[0]) as [number, number, number];
    expect(Math.abs(none)).toBeLessThan(0.002);
    expect(left).toBeLessThan(-0.02);
    expect(right).toBeGreaterThan(0.02);
  });

  test('of a hard shot sends the white one much further than a soft one.', () => {
    const [soft, hard] = playPool(page(pool, 'How hard').film) as [PoolFrame, PoolFrame];
    const long = ({ tracks }: PoolFrame) => tracks[0]!.way.reduce((sum, v, i, w) => (i % 3 || !i ? sum : sum + Math.hypot(v - w[i - 3]!, w[i + 1]! - w[i - 2]!)), 0);
    expect(long(hard)).toBeGreaterThan(long(soft) * 2);
    expect(rests(soft).far).toBeLessThan(0.5);
  });

  test('shows the same in every browser: a hair to the side changes nothing.', () => {
    // Sines and roots differ in the last digit from one browser to the next, and a break makes a lot out of a little.
    for (const p of pool) {
      const usual = playPool(p.film);
      for (const off of [1e-12, 1e-9])
        playPool(p.film, off).forEach((frame, i) => {
          expect(frame.pots, `${p.title}, ${i + 1}`).toEqual(usual[i]!.pots);
          frame.tracks.forEach(({ id, way }, k) => {
            const w = usual[i]!.tracks[k]!.way;
            const n = Math.min(w.length, way.length) - 3;
            if (n > 0 && way[n + 2]) expect(Math.hypot(way[n]! - w[n]!, way[n + 1]! - w[n + 1]!), `${p.title}, ${i + 1}, ball ${id}`).toBeLessThan(BALL / 2);
          });
        });
    }
  });
});

test('Pool: a table does not wait for longer than the book says.', () => {
  expect(WEEK).toBe(7 * 24 * 3600);
  expect(page(pool, 'At this table').text.flat().join(' ')).toContain('Only a table where nobody has played for a week gets cleared away.');
});

describe('Patience: a picture', () => {
  const all = patience.map((p) => ({ title: p.title, film: p.film, frames: playPatience(p.film) }));

  test('never shows a move that the table would not allow, and no card twice.', () => {
    expect(() => playPatience([{ say: 'No.', set: { piles: ['8c', '7s'] }, move: 'pile 2 > pile 1' }])).toThrow();
    for (const { title, frames } of all)
      for (const { table, cards } of frames) {
        const there = [...table.stock, ...table.waste, ...table.piles.flatMap((p) => p.cards), ...table.homes.flatMap((n, s) => Array.from({ length: n }, (_, r) => s * 13 + r))];
        expect(new Set(there).size, title).toBe(there.length);
        expect(new Set(cards.map((c) => c.card)).size, title).toBe(cards.length);
      }
  });

  test('of a real game shows one that this house deals, and four hidden cards turn over in five moves.', () => {
    expect(DEAL).toEqual(deal(1));
    expect(DEALS[1].split(' ')).toContain('1');
    const { frames } = all.find((p) => p.title === 'How to begin')!;
    const hidden = frames.map((f) => f.table.piles.reduce((n, p) => n + p.down, 0));
    // There was nothing left under the second ace.
    expect(hidden).toEqual([21, 20, 20, 19, 18, 17]);
  });

  test('comes with the truth about the end: with three cards at a time, somebody can still lose when nothing is hidden any more.', () => {
    const past = circles(570, 3);
    const up = past.findIndex((t) => t.piles.every((p) => !p.down));
    expect(solve(past[up]!)).not.toBe(null);
    expect(up).toBeLessThan(past.length - 1);
    expect(anyWay(past.at(-1)!)).toBe(false);
    // And nothing goes home by itself as long as there are cards in the stock.
    expect(past.slice(up).some(open)).toBe(false);
    const [about, rest] = page(patience, 'The end').text;
    expect(about).toContain('With three it still can');
    expect(rest).toMatch(/^Once the stock is used up as well/);
  });

  test('of the end is won.', () => {
    const { frames } = all.find((p) => p.title === 'The end')!;
    expect(frames[1]!.table.piles.every((p) => !p.down)).toBe(true);
    expect(won(frames.at(-1)!.table)).toBe(true);
  });
});

describe('Pinball: a picture', () => {
  const run = (scene: Omit<PinballScene, 'say'>, off = 0) => playPinball({ shows: [0, 0, 1, 1], scenes: [{ say: '', ...scene }] }, off)[0]!;
  /** What it has hit. The two that throw the ball around at the bottom do not count. */
  const hits = (scene: Omit<PinballScene, 'say'>, off = 0) => run(scene, off).scores.slice(1).map((s) => s.id).filter((id) => id !== 'sling');
  const scenes = pinball.flatMap((p) => p.film.scenes.map((scene, i) => ({ scene, name: `${p.title}, ${i + 1}` }))).filter(({ scene }) => scene.ball);

  test('hits what its page says, in that order, and ends the way it should.', () => {
    for (const { scene, name } of scenes) {
      const f = run(scene);
      const goals = scene.hits?.split(', ') ?? [];
      expect(hits(scene).slice(0, goals.length), name).toEqual(goals);
      if (scene.ends) expect(f.lost, name).toBe(scene.ends === 'lost');
      if (scene.ends === 'held') expect(Math.hypot(f.way.at(-2)! - f.way.at(-42)!, f.way.at(-1)! - f.way.at(-41)!), name).toBeLessThan(0.002);
    }
  });

  test('names the letters right.', () => {
    expect(TARGETS.map((t) => t.letter).join('')).toBe('LISBOA');
    const named = scenes.filter(({ scene }) => /the [LISBOA]\b/.test(scene.say) && scene.hits);
    expect(named).toHaveLength(2);
    for (const { scene } of named) expect(TARGETS.find((t) => t.id === scene.hits)!.letter).toBe(scene.say.match(/the ([LISBOA])\b/)![1]);
  });

  test('of the plunger is true for every pull: past the sign, and with a full one over the star.', () => {
    for (let v = 1.3; v <= 2.4; v += 0.05) expect(hits({ ball: [START[0], START[1], 0, v], lasts: 2.6 })[0], `at ${v.toFixed(2)}`).toBe('spinner');
    for (const v of [2.38, 2.39, 2.4]) expect(hits({ ball: [START[0], START[1], 0, v], lasts: 1.6 }).slice(0, 2)).toEqual(['spinner', 'star']);
  });

  test('of pushing is true as well: two are fine, and three quick ones are too many.', () => {
    const push = (many: number) => run({ ball: [LANE / 2, 0.6, 0, 0], pushes: Array.from({ length: many }, (_, i) => [0.4 + i * 0.25, 0.22, 0.2] as const), lasts: 1.3 }).scores.at(-1)!.score.tilt;
    expect([push(1), push(2), push(3)]).toEqual([false, false, true]);
  });

  test('shows the same in every browser: a hair to the side changes nothing.', () => {
    for (const { scene, name } of scenes) for (const off of [1e-9, -1e-9, 1e-7]) {
      expect(hits(scene, off), name).toEqual(hits(scene));
      expect(run(scene, off).lost, name).toBe(run(scene).lost);
    }
  });
});
