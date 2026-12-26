/**
 * Patience, the way most people know it: seven piles, a stock, and four homes that begin with an ace. English books call
 * it Klondike. Everything in here makes a new table and leaves the old one alone, so taking a move back is easy.
 */

/** 0 to 51: thirteen of each suit, and in each of them the ace is first. */
export type Card = number;
export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export const RANKS = ['ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king'] as const;
export const suit = (c: Card): number => Math.floor(c / 13);
export const rank = (c: Card): number => c % 13;
export const red = (c: Card): boolean => suit(c) === 1 || suit(c) === 2;
export const called = (c: Card): string => `${RANKS[rank(c)]} of ${SUITS[suit(c)]}`;

export interface Pile {
  cards: readonly Card[];
  /** So many of them still lie on their face, from the bottom. */
  down: number;
}
export interface Table {
  /** The next one is the last in the list. */
  stock: readonly Card[];
  waste: readonly Card[];
  /** How many cards there are at home already, for each suit. */
  homes: readonly number[];
  piles: readonly Pile[];
  /** How many of them somebody turns over at once. */
  draw: 1 | 3;
}
export type Spot = 'stock' | 'waste' | `home ${number}` | `pile ${number}`;
export interface Move {
  from: Spot;
  to: Spot;
  /** That many cards at once, from one pile to another. */
  many: number;
}

/** Shuffles, always the same way for the same number. */
export function deal(seed: number, draw: 1 | 3 = 1): Table {
  const cards = Array.from({ length: 52 }, (_, i) => i);
  let s = seed >>> 0;
  const random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  const piles = Array.from({ length: 7 }, (_, i) => ({ cards: cards.splice(-(i + 1)), down: i }));
  return { stock: cards, waste: [], homes: [0, 0, 0, 0], piles, draw };
}

const index = (spot: Spot) => Number(spot.split(' ')[1]);
/** The cards somebody would pick up there. */
export function taken(table: Table, from: Spot, many = 1): readonly Card[] {
  if (from === 'waste') return table.waste.slice(-1);
  if (from === 'stock') return [];
  if (from.startsWith('home')) return table.homes[index(from)]! ? [index(from) * 13 + table.homes[index(from)]! - 1] : [];
  const { cards, down } = table.piles[index(from)]!;
  return many > 0 && many <= cards.length - down ? cards.slice(-many) : [];
}

/** Whether that is allowed. */
export function may(table: Table, { from, to, many }: Move): boolean {
  if (from === 'stock') return to === 'waste' && table.stock.length > 0;
  // Once all of them have been seen, the stock begins again.
  if (to === 'stock') return from === 'waste' && !table.stock.length && table.waste.length > 0;
  const cards = taken(table, from, many);
  if (!cards.length || from === to || to === 'waste') return false;
  const first = cards[0]!;
  if (to.startsWith('home')) return cards.length === 1 && index(to) === suit(first) && table.homes[suit(first)] === rank(first);
  const last = table.piles[index(to)]!.cards.at(-1);
  return last === undefined ? rank(first) === 12 : red(last) !== red(first) && rank(last) === rank(first) + 1;
}

/** Does it. Only ask for what somebody `may` do. */
export function play(table: Table, { from, to, many }: Move): Table {
  if (from === 'stock') {
    const n = Math.min(table.draw, table.stock.length);
    return { ...table, stock: table.stock.slice(0, -n), waste: [...table.waste, ...table.stock.slice(-n).reverse()] };
  }
  if (to === 'stock') return { ...table, stock: [...table.waste].reverse(), waste: [] };
  const cards = taken(table, from, many);
  const homes = [...table.homes];
  const piles = [...table.piles];
  let { waste } = table;
  if (from === 'waste') waste = waste.slice(0, -1);
  else if (from.startsWith('home')) homes[index(from)]!--;
  else {
    const { cards: all, down } = piles[index(from)]!;
    const left = all.slice(0, -cards.length);
    // Whatever lies on top now gets turned over.
    piles[index(from)] = { cards: left, down: Math.min(down, Math.max(0, left.length - 1)) };
  }
  if (to.startsWith('home')) homes[index(to)]!++;
  else piles[index(to)] = { ...piles[index(to)]!, cards: [...piles[index(to)]!.cards, ...cards] };
  return { ...table, waste, homes, piles };
}

export const won = (table: Table): boolean => table.homes.every((n) => n === 13);
/** Nothing is hidden any more, so the rest is only work. */
export const open = (table: Table): boolean => !won(table) && !table.stock.length && table.waste.length < 2 && table.piles.every((p) => !p.down);

/** Everything somebody could do, apart from taking cards back from home, or moving a king from one gap to another. */
export function moves(table: Table): Move[] {
  const all: Move[] = [];
  const add = (from: Spot, to: Spot, many = 1) => may(table, { from, to, many }) && all.push({ from, to, many });
  const homes = (from: Spot) => {
    const [card] = taken(table, from);
    if (card !== undefined) add(from, `home ${suit(card)}`);
  };
  for (let i = 0; i < 7; i++) homes(`pile ${i}`);
  homes('waste');
  table.piles.forEach(({ cards, down }, i) => {
    for (let many = cards.length - down; many > 0; many--) for (let j = 0; j < 7; j++) if (many < cards.length || table.piles[j]!.cards.length) add(`pile ${i}`, `pile ${j}`, many);
  });
  for (let j = 0; j < 7; j++) add('waste', `pile ${j}`);
  add('stock', 'waste');
  add('waste', 'stock');
  return all;
}

/** Where a card would go if somebody only touches it: home if it can, or else to a pile where that helps. */
export function best(table: Table, from: Spot, many = 1): Move | null {
  const [card] = taken(table, from, many);
  if (card === undefined) return null;
  const all: Move[] = [...(many === 1 ? [{ from, to: `home ${suit(card)}` as Spot, many }] : []), ...Array.from({ length: 7 }, (_, i) => ({ from, to: `pile ${i}` as Spot, many })).sort((a, b) => table.piles[index(b.to)]!.cards.length - table.piles[index(a.to)]!.cards.length)];
  return all.find((m) => may(table, m)) ?? null;
}

/** Something worth doing: a card that gets home, one that gets turned over, one from the waste. And if there is nothing, the stock. */
export function hint(table: Table): Move | null {
  const all = moves(table);
  const turns = ({ from, many }: Move) => from.startsWith('pile') && table.piles[index(from)]!.down > 0 && many === table.piles[index(from)]!.cards.length - table.piles[index(from)]!.down;
  // A gap is only good for something if there is a king who would like to have it.
  const gap = ({ from, many }: Move) => from.startsWith('pile') && many === table.piles[index(from)]!.cards.length && [...table.waste.slice(-1), ...table.piles.flatMap((p) => (p.down ? p.cards.slice(p.down, p.down + 1) : []))].some((c) => rank(c) === 12);
  return all.find((m) => m.to.startsWith('home') && safe(table, taken(table, m.from)[0]!)) ?? all.find(turns) ?? all.find((m) => m.to.startsWith('home')) ?? all.find((m) => m.from === 'waste' && m.to.startsWith('pile')) ?? all.find(gap) ?? all.find((m) => m.from === 'stock' || m.to === 'stock') ?? null;
}
/** Nobody is going to need it on a pile any more, because everything that could lie on it is at home, or about to be. */
export function safe({ homes }: Table, card: Card): boolean {
  const others = red(card) ? [homes[0]!, homes[3]!] : [homes[1]!, homes[2]!];
  return rank(card) < 2 || others.every((n) => n >= rank(card));
}
