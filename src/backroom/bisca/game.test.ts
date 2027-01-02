import { beforeEach, describe, expect, it } from 'vitest';
import { dice } from '../../lib/dice';
import { PACK } from '../sueca/round';
import { begin, bound, fresh, GONE, got, holds, LATE, leave, PAUSE, play, REST, rest, roundOf, seatOf, sit, THINK, tick, trumpOf, type Game } from './game';
import { DEAL, MATCH, MOST, result, showing, standing, winners } from './round';

let now = 0;
let game: Game;
let random = dice(1);
const shuffle = () => [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
beforeEach(() => {
  now = 1_000_000;
  game = fresh();
  random = dice(1);
});
const join = (...names: string[]) => names.forEach((name) => sit(game, name.toLowerCase(), name, -1, now));
const turn = () => standing(roundOf(game)).turn;
/** Whoever's turn it is plays the first card they have. */
const go = (card = holds(game, turn())[0]!) => play(game, turn(), game.round, game.plays.length, card, now);
const names = () => game.seats.map((p) => p?.name ?? null);
const finish = () => {
  while (game.phase === 'play') {
    now = Math.max(now, game.shown);
    expect(go()).toBe(true);
  }
};

describe('the chairs', () => {
  it('are two, and whoever comes third can only watch', () => {
    join('Ana', 'Rui', 'Eva');
    expect(names()).toEqual(['Ana', 'Rui']);
    expect(seatOf(game, 'eva')).toBe(-1);
  });
  it('can be changed as long as nobody plays, and two people of the same name get different ones', () => {
    join('Ana');
    expect(sit(game, 'ana', 'Ana', 1, now)).toBe(true);
    sit(game, 'x', 'ana', -1, now);
    expect(names()).toEqual(['ana 2', 'Ana']);
    expect(game.news.map((it) => `${it.who} ${it.what}`)).toEqual(['Ana sits', 'Ana moves', 'ana 2 sits']);
  });
});

describe('a round', () => {
  it('begins with three cards each, and the house leads if somebody else has dealt', () => {
    join('Ana');
    expect(begin(game, now, shuffle)).toBe(true);
    expect([game.dealer, game.round, game.phase, game.plays.length, turn()]).toEqual([0, 1, 'play', 1, 0]);
    expect([holds(game, 0).length, holds(game, 1).length]).toEqual([3, 2]);
    expect(trumpOf(game)).toBe(game.pack[6]);
  });

  it('only takes a card from whoever has it, when it is their turn, and only once', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    expect([game.plays.length, turn()]).toEqual([0, 1]);
    expect(play(game, 0, 1, 0, holds(game, 0)[0]!, now)).toBe(false);
    expect(go(holds(game, 0)[0]!)).toBe(false);
    // Nobody may play what is still in the stock, or what they will get next.
    for (const c of game.pack.slice(6)) expect(go(c)).toBe(false);
    const [card] = holds(game, 1);
    expect(play(game, 1, 1, 0, card!, now)).toBe(true);
    expect(play(game, 1, 1, 0, card!, now)).toBe(false);
    expect(play(game, 0, 2, 1, holds(game, 0)[0]!, now)).toBe(false);
  });

  it('is played by a house that knows nothing about the other hand, or about the stock', () => {
    let compared = 0;
    for (let round = 0; round < 60; round++) {
      game = fresh();
      join('Ana');
      begin(game, now, shuffle);
      for (let i = 0; i < round % 15; i++) go();
      if (turn() !== 0 || game.plays.length >= 32) continue;
      // Everything nobody on that chair has seen changes its place. Ana still plays the same card, and so does the house.
      const swapped = structuredClone(game);
      const card = holds(game, 0)[0]!;
      const known = new Set([...game.plays, ...got(game, 1), trumpOf(game), card]);
      const at = game.pack.flatMap((c, i) => (known.has(c) ? [] : [i]));
      at.forEach((i, k) => (swapped.pack[i] = game.pack[at[(k + 1 + (round % 3)) % at.length]!]!));
      expect(new Set(swapped.pack).size).toBe(40);
      const step = game.plays.length;
      // If the house answers, it has not drawn anything since.
      if (step % 2) continue;
      for (const it of [game, swapped]) expect(play(it, 0, it.round, step, card, now)).toBe(true);
      compared++;
      expect(swapped.plays[step + 1]).toBe(game.plays[step + 1]);
    }
    expect(compared).toBeGreaterThan(12);
  });

  it('gives everybody the time to see what the house has played, and then as long as anybody else', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    expect(game.until).toBe(now + DEAL + THINK);
    now = game.shown + 5000;
    go();
    expect(game.until).toBe(now + showing(0) + THINK);
  });

  it('does not make anybody wait for cards that nobody has to look at', () => {
    join('Ana');
    begin(game, now, shuffle);
    while (game.phase === 'play') expect(go()).toBe(true);
    expect(game.shown - now).toBeLessThanOrEqual(MOST);
    expect(game.until).toBe(game.shown + (game.won === null ? PAUSE : REST));
  });

  it('ends with 120 points, and the next one comes by itself, dealt by the other one', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    finish();
    expect(new Set(game.plays).size).toBe(40);
    const { winner, points } = result(roundOf(game));
    expect(points[0] + points[1]).toBe(120);
    expect(game.score).toEqual([Number(winner === 0), Number(winner === 1)]);
    expect(tick(game, game.until - 1, shuffle)).toBe(false);
    now = game.until;
    expect(tick(game, now, shuffle)).toBe(true);
    expect([game.round, game.dealer, game.phase, turn()]).toEqual([2, 1, 'play', 0]);
  });

  it('counts the games until somebody has four, and then begins a new match', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    for (let i = 0; i < 20 && game.won === null; i++) {
      finish();
      if (game.won !== null) break;
      now = game.until;
      tick(game, now, shuffle);
    }
    expect(game.score[game.won as 0 | 1]).toBe(MATCH);
    expect(game.matches[game.won as 0 | 1]).toBe(1);
    now = game.until;
    tick(game, now, shuffle);
    expect([game.score, game.won, game.phase]).toEqual([[0, 0], null, 'play']);
  });
});

describe('whoever is not there', () => {
  it('lets the house play, and can come back in the middle of it', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    now = game.until + LATE;
    expect(tick(game, now, shuffle)).toBe(true);
    expect(game.seats[1]!.away).toBe(now);
    expect([game.plays.length, turn(), game.until]).toEqual([1, 0, 0]);
    expect(game.news.at(-1)).toMatchObject({ who: 'Rui', what: 'late' });
    expect(play(game, 1, 1, 1, holds(game, 1)[0]!, now)).toBe(false);
    rest(game, 1, false, now);
    go();
    expect(game.until).toBeGreaterThan(0);
  });
  it('can get up, and the house goes on with the same cards', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    const had = holds(game, 1);
    leave(game, 1, now);
    expect(names()).toEqual(['Ana', null]);
    expect(had).toContain(game.plays[0]);
    expect([turn(), game.until]).toEqual([0, 0]);
    finish();
    expect(winners(roundOf(game))).toHaveLength(20);
  });
  it('can only come back to the chair whose cards they have seen, until the round is over', () => {
    join('Ana', 'Rui');
    begin(game, now, shuffle);
    leave(game, 1, now);
    leave(game, 0, now);
    expect(bound(game, 'rui')).toBe(1);
    expect(sit(game, 'rui', 'Rui', 0, now)).toBe(false);
    expect(sit(game, 'rui', 'Rui', -1, now)).toBe(true);
    expect(names()).toEqual([null, 'Rui']);
  });
  it('loses the chair after a while, and then nobody deals any more', () => {
    join('Ana');
    begin(game, now, shuffle);
    finish();
    rest(game, 0, true, now);
    now += GONE + 1;
    while (tick(game, now, shuffle));
    expect([names(), game.phase]).toEqual([[null, null], 'before']);
    expect(begin(game, now, shuffle)).toBe(false);
  });
});
