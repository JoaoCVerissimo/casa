import { describe, expect, it } from 'vitest';
import { fresh, type Frame, type Kind, type Told } from '../pool/eight';
import type { State } from '../together/wire';
import { told } from './pool.words';

const table = (more: Partial<State> = {}): State => ({ table: '', game: 'pool', moves: [], seat: 1, free: 0, stopped: 0, next: '', ...more });
const frame = (last: Partial<Told> | null, more: Partial<Frame> = {}): Frame => ({ ...fresh(), told: last && { by: 1, foul: null, goes: false, decided: false, first: 1, potted: [], ...last }, ...more });
const only = (...ids: number[]) => fresh().balls.map((b) => ({ ...b, gone: b.id > 0 && !ids.includes(b.id) }));
/** What the three of them get to read: whoever broke, the other one, and somebody who watches. */
const all = (it: Frame, more: Partial<State> = {}) => ([1, -1, 0] as const).map((seat) => told(table({ seat, ...more }), it));

describe('what the sheet says about pool for two', () => {
  it('begins with who breaks', () => {
    expect(all(fresh())).toEqual(['There are two of you. You break.', 'There are two of you. They break.', 'Nobody has played yet.']);
    expect(told(table({ free: -1 }), fresh())).toBe('Nobody else is here yet. You can break all the same.');
    expect(told(table({ seat: 0, free: -1 }), fresh())).toBe('Somebody would like to play pool with you. They break.');
    expect(told(table({ seat: 0, free: 1 }), fresh())).toBe('Somebody would like to play pool with you. You would break.');
    expect(told(table({ seat: 0, free: -1 }), frame({}, { turn: -1 }))).toBe('Somebody would like to play pool with you. They have begun already.');
  });

  it('says what went down, what that means, and who is next', () => {
    expect(all(frame({ potted: [3], decided: true, goes: true }, { kind: 1 }))).toEqual([
      'The 3 is down. You play the plain ones. Go on.',
      'The 3 is down. You play the striped ones. They go on.',
      'The 3 is down. Whoever broke plays the plain ones. Whoever broke is next.',
    ]);
    expect(all(frame({}, { turn: -1 }))).toEqual(['Nothing went in. It is their turn.', 'Nothing went in. Your shot.', 'Nothing went in. The other one is next.']);
    expect(told(table(), frame({ by: -1, potted: [12, 9], goes: true }, { turn: -1, kind: 1 }))).toBe('9 and 12 are down. They go on.');
  });

  it('says what was wrong, and that it costs two shots', () => {
    const wrong = (foul: Told['foul'], potted: number[] = []) => all(frame({ foul, potted }, { turn: -1, spare: true, kind: 1 }));
    expect(wrong('white', [2, 0])).toEqual(['The 2 is down. So is the white one. They have two shots.', 'The 2 is down. So is the white one. You have two shots.', 'The 2 is down. So is the white one. The other one is next, with two shots.']);
    expect(wrong('white', [0])[1]).toBe('The white one went down. You have two shots.');
    expect(wrong('nothing')[0]).toBe('The white one touched nothing. They have two shots.');
    expect(wrong('wrong')[0]).toBe('The white one touched the wrong kind first. They have two shots.');
    expect(wrong('eight')[0]).toBe('The white one touched the eight first. They have two shots.');
    // Whoever has missed the first of two.
    expect(told(table(), frame({ goes: true }, { kind: 1 }))).toBe('Nothing went in. You still have one shot.');
  });

  it('reminds whoever has nothing left but the eight', () => {
    expect(told(table(), frame({ potted: [7], goes: true }, { kind: 1, balls: only(8, 12) }))).toBe('The 7 is down. Go on. Only the eight is left for you.');
    expect(told(table({ seat: -1 }), frame({}, { kind: 1, turn: -1, balls: only(8, 12) }))).toBe('Nothing went in. Your shot.');
  });

  it('says who has won, and why', () => {
    const kind: Kind = 1;
    expect(all(frame({ potted: [8] }, { kind, winner: 1 }))).toEqual(['The eight is down. You win.', 'The eight is down. They win this one.', 'The eight is down. Whoever broke wins.']);
    expect(told(table(), frame({ potted: [8, 0], foul: 'white' }, { kind, winner: -1 }))).toBe('The eight is down, and the white one with it. They win this one.');
    expect(told(table({ seat: -1 }), frame({ potted: [8] }, { kind, winner: -1 }))).toBe('The eight went down too early. You win.');
    expect(told(table({ next: 'b'.repeat(16) }), frame({ potted: [8] }, { kind, winner: 1 }))).toBe('The eight is down. You win. The next game is waiting.');
    expect(told(table({ stopped: 1 }), frame({}))).toBe('You have given up, so this one is theirs.');
    expect(told(table({ stopped: -1 }), frame({}))).toBe('They have given up. You win.');
  });
});
