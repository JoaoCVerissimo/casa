import { isDay } from '../patience/today.ts';

/** What the lists of the best and their server say to each other. Both sides import this, so there is nothing else in here. */

/** `patience 2026-12-26` is the list of that day. */
export type BoardName = 'pinball' | 'pool' | `patience ${string}`;
export const isBoard = (it: unknown): it is BoardName => it === 'pinball' || it === 'pool' || (typeof it === 'string' && it.startsWith('patience ') && isDay(it.slice(9)));
/** So many get on a list. */
export const MANY = 10;
export interface Best {
  name: string;
  value: number;
}
/** With pinball more is better, and with the others less. */
export const better = (board: BoardName, a: number, b: number): boolean => (board === 'pinball' ? a > b : a < b);

/** Somebody would like to be on a list, and shows everything they have done to get there. */
export interface Claim {
  board: BoardName;
  name: string;
  value: number;
  proof: string[];
}
/** `rude` are letters nobody wants to read there, `wrong` is a game that does not end the way somebody says, and `full` are too many claims in a day. */
export type Why = 'closed' | 'full' | 'rude' | 'wrong';
export type Reply = { best: Best[] } | { why: Why };

/**
 * Three letters, like on the old machines. With a question mark behind them, somebody only asks: their game gets played
 * again like any other, and nothing is written down. That is for the tests that go through the real house, because nobody
 * who is made up belongs on a list. The page never sends one, so no visitor hears of a place they have not got.
 */
export const NAME = /^[A-Z]{3}\??$/;
/** With so few of them there are not many ways to be rude, in English or in Portuguese. */
const RUDE = new Set('ASS AZZ CNT COC COK CRL CUM CUZ DIC DIK DIX FAG FAP FCK FDP FKU FUC FUK FUQ GFY JIZ KKK KYS MRD NAZ NGA NGR NIG PAU PIC PIS PNS PQP PUT RAP SEX SHT SLT STD SUC SUK TIT TWT VAG VSF VTC WTF XXX'.split(' '));
export const rude = (name: string): boolean => RUDE.has(name);
