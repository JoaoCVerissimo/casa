import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dice } from '../../lib/dice';
import type { Evening } from './evening';
import { begin, bound, fresh, holds, play, sit, type Game } from './game';
import { Host } from './host';
import { DEAL, legal, PACK, showing } from './round';
import type { State } from './wire';

/** A table without a server in between. Whatever happens there gets here when the test says so. */
let game: Game;
let host: Host;
let ear: () => void;
const evening = { table: 'k7mp2x', state: null as State | null, sending: null as number | null, chair: null, hear: (it: () => void) => (ear = it), come: () => {}, play: (card: number) => (evening.sending = card, ear()) };
const random = dice(4);
const shuffle = () => [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
const now = () => performance.now();
const news = () => {
  const { seats, phase, round, dealer, trump, plays, score, matches, extra, won } = game;
  evening.state = { table: 'k7mp2x', version: 0, me: 0, left: 0, phase, round, chairs: seats.map((p) => p && { name: p.name, away: p.away > 0 }), dealer, trump, plays, hand: holds(game, 0), bound: bound(game, 'ana'), score, matches, extra, won, news: [] };
  ear();
};
/** What the server makes of a card: it goes on until it is Ana's turn again. */
const answer = (card: number) => {
  play(game, 0, game.round, game.plays.length, card, now());
  evening.sending = null;
  news();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  game = fresh();
  sit(game, 'ana', 'Ana', 0, now());
  host = new Host();
  evening.state = evening.sending = null;
  host.join(evening as unknown as Evening);
  news();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('one card after the other', () => {
  it('shows what the house has played at the pace of a table, and as fast as the server thinks', () => {
    begin(game, now(), shuffle);
    news();
    // Ana has dealt, so three others play before her.
    expect([game.plays.length, host.shown, host.may]).toEqual([3, 0, []]);
    vi.advanceTimersByTime(DEAL - 1);
    expect(host.shown).toBe(0);
    let [seen, at] = [0, now()];
    for (let k = 1; k <= 3; k++) {
      vi.advanceTimersByTime(k > 1 ? showing(k - 2) - 1 : 0);
      expect(host.shown, 'not yet').toBe(k - 1);
      vi.advanceTimersByTime(1);
      expect(host.shown).toBe(k);
      expect(now()).toBeGreaterThan(at);
      [seen, at] = [host.shown, now()];
    }
    expect(seen).toBe(3);
    expect(now()).toBeLessThanOrEqual(game.shown);
    expect(host.may).toEqual(legal(holds(game, 0), game.plays[0]));
  });

  it('gets through a whole round, and nobody loses time or sees too much', () => {
    begin(game, now(), shuffle);
    news();
    let tricks = 0;
    for (let i = 0; i < 10; i++) {
      while (!host.may.length) {
        vi.advanceTimersByTime(50);
        const { shown, swept, now: { taken } } = host;
        expect(host.table.plays).toEqual(game.plays.slice(0, shown));
        expect(swept).toBeLessThanOrEqual(taken[0] + taken[1]);
        tricks = Math.max(tricks, swept);
      }
      // By the time the clock of whoever is next begins on the server, everything is there.
      expect(now()).toBeLessThanOrEqual(game.shown + 50);
      const [card] = host.may;
      const had = host.hand.length;
      host.play(card!);
      // Theirs lies on the table at once, and before anybody has answered.
      expect([host.table.plays.at(-1), host.hand.length, host.may]).toEqual([card, had - 1, []]);
      vi.advanceTimersByTime(80);
      answer(card!);
      expect(host.hand).not.toContain(card);
    }
    expect(game.phase).toBe('over');
    expect(host.over).toBe(false);
    vi.advanceTimersByTime(20_000);
    expect([host.over, host.shown, host.swept, host.hand]).toEqual([true, 40, 10, []]);
    expect(tricks).toBeGreaterThan(7);
  });

  it('shows everything at once to whoever has just come in', () => {
    begin(game, now(), shuffle);
    // At first, nobody knows anything about the table.
    evening.state = null;
    const late = new Host();
    late.join(evening as unknown as Evening);
    expect([late.shown, late.may]).toEqual([0, []]);
    news();
    expect([late.shown, late.may.length > 0]).toEqual([3, true]);
  });

  it('gives a card back that came too late', () => {
    begin(game, now(), shuffle);
    news();
    vi.advanceTimersByTime(10_000);
    const [card] = host.may;
    const hand = [...host.hand];
    host.play(card!);
    expect(host.shown).toBe(4);
    // The server has not taken it, and nothing else has changed.
    evening.sending = null;
    news();
    expect(host.shown).toBe(3);
    expect(host.hand.toSorted()).toEqual(hand.toSorted());
    expect(host.may).toContain(card);
  });

  it('takes no card that does not follow, or that somebody does not have', () => {
    begin(game, now(), shuffle);
    news();
    vi.advanceTimersByTime(10_000);
    const wrong = PACK.find((c) => !host.may.includes(c))!;
    host.play(wrong);
    expect(evening.sending).toBe(null);
  });
});
