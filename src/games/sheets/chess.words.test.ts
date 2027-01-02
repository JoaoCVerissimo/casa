import { describe, expect, it } from 'vitest';
import type { Moment, Why } from '../chess/hindsight';
import { KNIGHT, QUEEN } from '../chess/rules';
import { MATE } from '../chess/think';
import { numbered, standing, why, written } from './chess.words';

const moment = (more: Partial<Moment>, it: Why): Moment => ({ at: 0, played: 'e2e4', better: 'd2d4', answer: 'e7e5', tipped: 1, harmless: false, why: it, ...more });

describe('what the sheet says about a game that is over', () => {
  it('says who is ahead, and does not pretend to know it to the last digit', () => {
    expect([0, 60, -60].map(standing)).toEqual(Array(3).fill('Both sides are about even.'));
    expect(standing(120)).toBe('White is a little better.');
    expect(standing(-300)).toBe('Black is clearly better.');
    expect(standing(900)).toBe('White is winning.');
    expect(standing(3 - MATE)).toBe('Black has a mate in two.');
    expect(standing(MATE)).toBe('Checkmate.');
  });

  it('writes moves the way books do', () => {
    expect([numbered(0, 'e4'), numbered(1, 'e5'), numbered(22, 'Nf3')]).toEqual(['1. e4', '1… e5', '12. Nf3']);
    expect(written(['e2e4', 'e7e5'], 2, 'g1f3')).toBe('Nf3');
  });

  it('says what was lost, and what would have been better', () => {
    const moves = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'd8g5', 'f3g5'];
    const queen = { at: 5, played: 'd8g5', better: 'g8f6', answer: 'f3g5' };
    expect(why(moment(queen, { how: 'lost', what: QUEEN, worth: 950 }), moves)).toBe('This loses the queen. The answer to it is Nxg5. Better was Nf6.');
    expect(why(moment(queen, { how: 'lost', what: null, worth: 480 }), moves)).toBe('This loses about as much as a rook. The answer to it is Nxg5. Better was Nf6.');
    expect(why(moment(queen, { how: 'left', what: KNIGHT, worth: 320 }), moves)).toBe('There was a knight to be had, with Nf6.');
    expect(why(moment(queen, { how: 'left', what: null, worth: 200 }), moves)).toBe('With Nf6, Black would have about as much as two pawns more.');
    expect(why(moment(queen, { how: 'place' }), moves)).toBe('Nothing has gone yet, but White is much better off after Nxg5. Better was Nf6.');
    expect(why(moment(queen, { how: 'drawn', ending: 'stalemate' }), moves)).toBe('Black was ahead, and now it is a draw: nobody can move any more. Better was Nf6.');
  });

  it('says which mate was missed, and which one was allowed', () => {
    const moves = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5e2'];
    expect(why(moment({ at: 5, played: 'g8f6', better: 'g7g6', answer: 'h5f7' }, { how: 'mated', moves: 1 }), moves)).toBe('This lets White mate at once, with Qxf7#. Better was g6.');
    expect(why(moment({ at: 5, played: 'g8f6', better: 'g7g6', answer: 'h5f7' }, { how: 'mated', moves: 3 }), moves)).toBe('After this, White has a mate in three, beginning with Qxf7#. Better was g6.');
    const missed = { at: 6, played: 'h5e2', better: 'h5f7', answer: '' };
    expect(why(moment(missed, { how: 'missed', moves: 1 }), moves)).toBe('Qxf7# would have been mate at once.');
    expect(why(moment({ ...missed, harmless: true }, { how: 'missed', moves: 2 }), moves)).toBe('There was a mate in two, beginning with Qxf7#. White is winning all the same.');
  });
});
