import { describe, expect, it } from 'vitest';
import { whole } from '../../../test/pool';
import { after, fresh, left, played, plays, read, replayed, stroke, wanted, written, type Deed, type Frame, type Kind } from './eight';
import { ball, FOOT, HEAD, type Ball } from './physics';

/** So many balls on the table, somewhere in a row, and the white one at the other end. */
const table = (...ids: number[]): Ball[] => Array.from({ length: 16 }, (_, id) => (!id ? ball(0, -0.9, 0) : { ...ball(id, -0.8 + id * 0.1, 0.3), gone: !ids.includes(id) }));
const told = { by: -1, first: 1, potted: [], foul: null, goes: false, decided: false } as const;
/** Somewhere in the middle of a game, with the first seat at the table. */
const frame = (kind: Kind, ids: number[], more: Partial<Frame> = {}): Frame => ({ balls: table(...ids), turn: 1, kind, spare: false, winner: 0, told: { ...told, potted: [] }, ...more });
const shot = (before: Frame, deed: Deed): Frame => after(before, before.balls.map((b) => ({ ...b, gone: b.gone || deed.potted.includes(b.id) })), deed);
const FULL = [1, 2, 3, 4, 5, 6, 7];
const ALL = [...FULL, 8, 9, 10, 11, 12, 13, 14, 15];

describe('pool for two', () => {
  it('begins with a break that decides nothing, and whoever puts one down goes on', () => {
    const start = fresh();
    expect(start.balls.map((b) => b.id)).toEqual([0, ...ALL]);
    expect(shot(start, { first: 1, potted: [] })).toMatchObject({ turn: -1, kind: 0, spare: false });
    expect(shot(start, { first: 1, potted: [11] })).toMatchObject({ turn: 1, kind: 0, told: { goes: true, decided: false } });
  });

  it('puts the eight back if it goes down right at the beginning', () => {
    const it = shot(fresh(), { first: 1, potted: [8] });
    expect(it).toMatchObject({ winner: 0, turn: -1 });
    const eight = it.balls[8]!;
    expect(eight.gone).toBe(false);
    expect(Math.hypot(eight.x - FOOT[0], eight.y - FOOT[1])).toBeLessThan(0.2);
  });

  it('gives somebody the kind they put down first', () => {
    for (const [id, kind] of [[3, 1], [12, -1]] as const) {
      const it = shot(frame(0, ALL), { first: 5, potted: [id] });
      expect(it).toMatchObject({ kind, turn: 1, told: { decided: true, goes: true } });
      expect([plays(it, 1), plays(it, -1)]).toEqual([kind, -kind]);
    }
    // The same from the other seat, and the one that was faster counts.
    expect(shot(frame(0, ALL, { turn: -1 }), { first: 5, potted: [3, 12] })).toMatchObject({ kind: -1, turn: -1 });
    // Whatever goes down after something wrong decides nothing.
    expect(shot(frame(0, ALL), { first: 5, potted: [3, 0] })).toMatchObject({ kind: 0, turn: -1 });
  });

  it('lets somebody go on as long as they put down one of their own', () => {
    expect(shot(frame(1, ALL), { first: 2, potted: [2] })).toMatchObject({ turn: 1, told: { goes: true } });
    expect(shot(frame(1, ALL), { first: 2, potted: [12] })).toMatchObject({ turn: -1, spare: false, told: { goes: false, foul: null } });
    expect(shot(frame(1, ALL), { first: 2, potted: [] })).toMatchObject({ turn: -1 });
  });

  it('gives the other one two shots for whatever is wrong', () => {
    const wrong: [Deed, string][] = [[{ first: 2, potted: [0] }, 'white'], [{ first: 0, potted: [] }, 'nothing'], [{ first: 12, potted: [] }, 'wrong'], [{ first: 12, potted: [2] }, 'wrong'], [{ first: 8, potted: [] }, 'eight']];
    for (const [deed, foul] of wrong) expect(shot(frame(1, ALL), deed), foul).toMatchObject({ turn: -1, spare: true, winner: 0, told: { foul } });
    // The first miss is free, and the second one is not.
    const two = frame(1, ALL, { turn: -1, spare: true });
    const one = shot(two, { first: 12, potted: [] });
    expect(one).toMatchObject({ turn: -1, spare: false, told: { goes: true } });
    expect(shot(one, { first: 12, potted: [] })).toMatchObject({ turn: 1, spare: false });
    // Putting one down does not use it up.
    expect(shot(two, { first: 12, potted: [12] })).toMatchObject({ turn: -1, spare: true });
  });

  it('puts the white one back on its spot', () => {
    const { x, y, gone } = shot(frame(1, ALL), { first: 2, potted: [0] }).balls[0]!;
    expect([x, y, gone]).toEqual([...HEAD, false]);
  });

  it('is won with the eight, but only once nothing else is left', () => {
    const last = frame(1, [8, 12]);
    expect(wanted(last, 1)).toEqual([8]);
    expect(shot(last, { first: 8, potted: [8] })).toMatchObject({ winner: 1 });
    expect(shot(last, { first: 8, potted: [8, 0] })).toMatchObject({ winner: -1 });
    expect(shot(last, { first: 12, potted: [8] })).toMatchObject({ winner: -1 });
    expect(shot(frame(1, [7, 8, 12]), { first: 7, potted: [7, 8] })).toMatchObject({ winner: -1 });
    expect(shot(frame(0, ALL), { first: 3, potted: [8] })).toMatchObject({ winner: -1 });
  });

  it('writes a shot down in one way only, and takes nothing else', () => {
    const it = stroke(-0.5, 0.731, -0.4, 0.25);
    expect(read(written(it))).toEqual(it);
    expect(written(stroke(0, 0, -0.001, 0))).toBe('0 20 0 0');
    for (const text of ['', '1 2 3', '0 500 0 0 ', '00 500 0 0', '0 500 -0 0', '0 1001 0 0', '0 19 0 0', '628319 500 0 0', '0 500 80 80', '0 500 0 1e1', 'e2e4']) expect(read(text), text).toBeNull();
    for (let a = 0; a < 7; a += 0.31) expect(read(written(stroke(a, 1, Math.cos(a), Math.sin(a))))).not.toBeNull();
  });
});

describe('a whole game of it', () => {
  it('ends with somebody who has won', { timeout: 60_000 }, () => {
    for (const way of [0, 0.013, -0.02]) {
      const moves = whole(way);
      const { winner, balls, kind } = replayed(moves);
      expect(winner).not.toBe(0);
      expect(balls[8]!.gone).toBe(true);
      if (replayed(moves).told!.by === winner) expect(left(balls, (kind * winner) as Kind)).toBe(0);
      // Nobody can go on after that.
      expect(replayed([...moves, '0 500 0 0'])).toBe(replayed(moves));
    }
  });

  it('comes out the same whether somebody has seen all of it or only hears of it later', () => {
    const moves = ['1300 950 0 0', '270000 400 20 -30', '100000 700 0 50', '0 800 -40 0'];
    let step1 = fresh(moves[0]);
    for (const m of moves) step1 = played(step1, read(m)!);
    expect(replayed(moves).balls).toEqual(step1.balls);
  });

  /*
   * These are the digits it came out with on the first day. If they change, two people who are in the middle of a game
   * would see different things. Then the game needs another name in `wire.ts`, so that nobody goes on with an old one.
   */
  it('still comes out the way it did when the first games were played', () => {
    const { balls } = replayed(['1300 950 0 0', '270000 400 20 -30', '100000 700 0 50']);
    expect(balls.map((b) => (b.gone ? '-' : `${b.x} ${b.y}`)).join('\n')).toMatchInlineSnapshot(`
      "-0.56 0
      -0.6531699239095919 0.11242111346053865
      0.694200076448797 0.07063925216350335
      0.5405599534309499 0.5144122210474085
      1.0179153742415796 -0.13583729934239328
      -0.5685759886755946 0.11135723403506594
      -1.0606464082503944 0.0029712601918307963
      -0.3786309956004789 0.33743688565984764
      0.8594532258758696 -0.0402638607020648
      -0.8092405083494968 0.36831883793041775
      0.07376377948914772 -0.11187459780420224
      0.9103046349647341 -0.3344618426155997
      0.8079649573871598 0.021478572229854238
      0.9832227354633023 -0.4226410832104442
      0.8888966419430453 0.3449190410210833
      -0.008372061443691821 0.19197293134889562"
    `);
  });
});
