import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dice } from '../../lib/dice';
import { PACK } from '../sueca/round';
import type { Evening } from './evening';
import { begin, bound, fresh, got, play, sit, trumpOf, type Game } from './game';
import { Host } from './host';
import { DEAL, TRICK } from './round';
import type { State } from './wire';

/** A table without a server in between. Whatever happens there gets here when the test says so. */
let game: Game;
let host: Host;
let ear: () => void;
const evening = { table: 'k7mp2x', state: null as State | null, sending: null as number | null, chair: null, hear: (it: () => void) => (ear = it), come: () => {}, play: (card: number) => ((evening.sending = card), ear()) };
const random = dice(4);
const shuffle = () => [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c);
const now = () => performance.now();
const news = () => {
  const { seats, phase, round, dealer, plays, score, matches, won } = game;
  evening.state = { table: 'k7mp2x', version: 0, me: 0, left: 0, phase, round, chairs: seats.map((p) => p && { name: p.name, away: p.away > 0 }), dealer, trump: trumpOf(game), plays, got: got(game, 0), bound: bound(game, 'ana'), score, matches, won, news: [] };
  ear();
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
  begin(game, now(), shuffle);
  news();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('one card after the other', () => {
  it('shows nobody what they have drawn before the trick is gone, although it is here already', () => {
    vi.advanceTimersByTime(DEAL);
    expect([host.shown, host.hand.length, host.may.length]).toEqual([1, 3, 3]);
    const [card] = host.may;
    host.play(card!);
    vi.advanceTimersByTime(50);
    play(game, 0, 1, 1, card!, now());
    evening.sending = null;
    news();
    expect(evening.state!.got).toHaveLength(4);
    expect([host.full, host.got.length, host.hand.length, host.may]).toEqual([true, 3, 2, []]);
    vi.advanceTimersByTime(850 + TRICK);
    expect([host.swept, host.got.length, host.hand.length]).toEqual([1, 4, 3]);
  });

  it('gets through a whole round, and nobody loses time or sees too much', () => {
    for (let i = 0; i < 20; i++) {
      while (!host.may.length) {
        vi.advanceTimersByTime(50);
        expect(host.table.plays).toEqual(game.plays.slice(0, host.shown));
      }
      // By the time the clock of whoever is next begins on the server, everything is there.
      expect(now()).toBeLessThanOrEqual(game.shown + 50);
      expect(host.hand).toHaveLength(Math.min(3, 20 - i));
      const [card] = host.may;
      host.play(card!);
      expect([host.table.plays.at(-1), host.may]).toEqual([card, []]);
      vi.advanceTimersByTime(80);
      play(game, 0, 1, game.plays.length, card!, now());
      evening.sending = null;
      news();
    }
    expect([game.phase, host.over]).toEqual(['over', false]);
    vi.advanceTimersByTime(20_000);
    expect([host.over, host.shown, host.swept, host.hand]).toEqual([true, 40, 20, []]);
  });
});
