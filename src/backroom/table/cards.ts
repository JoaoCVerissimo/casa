import { h } from '../../casa/dom';

/** Small cards in the middle of some text. */

const SIGNS = ['♠', '♥', '♦', '♣'];
/** A suit, in letters. The last sign keeps phones from making a small picture of it. */
export const sign = (suit: number): string => `${SIGNS[suit]!}\uFE0E`;
export const red = (suit: number): boolean => suit === 1 || suit === 2;
/** What is printed in the corner of a card. */
export const corner = (rank: string, suit: number): HTMLElement => h('span', { class: red(suit) ? 'card red' : 'card' }, rank, h('i', null, sign(suit)));
/** The same, and whoever can't see it gets its name. */
export const card = (rank: string, suit: number, name: string): HTMLElement => h('span', { role: 'img', 'aria-label': name }, corner(rank, suit));
