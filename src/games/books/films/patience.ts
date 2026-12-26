import { laid, type Laid } from '../../patience/layout';
import { may, moves as could, open, play, SUITS, taken, type Card, type Move, type Spot, type Table } from '../../patience/rules';
import { reads, type Scene } from '../film';

/** One step in the book about patience. */
export interface PatienceScene extends Scene {
  /** Somebody puts the cards down like this. */
  set?: Setting | Table;
  /** Like `pile 3 > pile 5`, or `pile 3 > pile 5 x2` for two cards at once. Piles count from 1, from the left. */
  move?: string;
  /** Somebody tries this, and it is not allowed. The card goes back to where it was. */
  not?: string;
  /** Nothing is hidden any more, and everything goes home by itself. */
  runs?: true;
  /** What to look at: cards like `7h`, or the places `stock`, `waste` and `homes`. */
  marks?: string;
}
export type PatienceFilm = readonly PatienceScene[];
/** Cards are written like `10h` or `Ks`. Those in brackets lie face down. */
export interface Setting {
  piles: readonly string[];
  /** The last one is the next to be turned over. */
  stock?: string;
  waste?: string;
  /** How many are at home already: spades, hearts, diamonds, clubs. */
  homes?: readonly [number, number, number, number];
  draw?: 1 | 3;
}

const LETTERS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const short = (c: Card): string => LETTERS[c % 13]! + 'shdc'[Math.floor(c / 13)]!;
export function card(name: string): Card {
  const [rank, suit] = [LETTERS.indexOf(name.slice(0, -1)), 'shdc'.indexOf(name.at(-1)!)];
  if (rank < 0 || suit < 0) throw new Error(`There is no card called “${name}”.`);
  return suit * 13 + rank;
}
const cards = (text = ''): Card[] => text.split(/[\s()]+/).filter(Boolean).map(card);

export function setting({ piles, stock, waste, homes = [0, 0, 0, 0], draw = 1 }: Setting): Table {
  return { stock: cards(stock), waste: cards(waste), homes, draw, piles: Array.from({ length: 7 }, (_, i) => ({ cards: cards(piles[i]), down: cards(/\(([^)]*)\)/.exec(piles[i] ?? '')?.[1]).length })) };
}

const isTable = (it: Setting | Table): it is Table => typeof it.piles[0] === 'object';

const spot = (text: string): Spot => {
  const [what, n] = text.trim().split(' ');
  if (what === 'home') return `home ${SUITS.indexOf(n as (typeof SUITS)[number])}`;
  return what === 'pile' ? `pile ${Number(n) - 1}` : (what as Spot);
};
export function moveOf(text: string): Move {
  const [, a, b, many] = /^(.+?) > (.+?)(?: x(\d+))?$/.exec(text)!;
  return { from: spot(a!), to: spot(b!), many: Number(many ?? 1) };
}

export interface PatienceFrame {
  say: string;
  long: number;
  moves: number;
  /** Everybody on the table after it, and where they were before. Cards that were not there come from the stock. */
  cards: readonly (Laid & { was: Laid | null })[];
  /** Cards that somebody holds over another pile, only to put them back. */
  back: { cards: readonly Card[]; to: Spot } | null;
  marks: readonly Card[];
  places: readonly Spot[];
  table: Table;
}

const PLACES: Record<string, readonly Spot[]> = { stock: ['stock'], waste: ['waste'], homes: ['home 0', 'home 1', 'home 2', 'home 3'] };

/** Works out every scene. It throws if somebody has written down a move that nobody may do, or that one could not do and one can. */
export function played(film: PatienceFilm): PatienceFrame[] {
  let table: Table = { stock: [], waste: [], homes: [0, 0, 0, 0], piles: [], draw: 1 };
  let before: Laid[] = [];
  return film.flatMap(({ say, set, move, not, runs, marks = '' }, i): PatienceFrame[] => {
    const frame = (moves: number, long: number, back: PatienceFrame['back'] = null): PatienceFrame => {
      const now = laid(table);
      const all = now.map((it) => ({ ...it, was: before.find((b) => b.card === it.card) ?? null }));
      before = now;
      const names = marks.split(' ').filter(Boolean);
      return { say, moves, long, cards: all, back, marks: names.filter((n) => !PLACES[n]).map(card), places: names.flatMap((n) => PLACES[n] ?? []), table };
    };
    if (set) table = isTable(set) ? set : setting(set);
    if (move) {
      const m = moveOf(move);
      if (!may(table, m)) throw new Error(`Scene ${i + 1}: nobody may do “${move}” here.`);
      table = play(table, m);
    }
    if (not) {
      const m = moveOf(not);
      if (may(table, m)) throw new Error(`Scene ${i + 1}: “${not}” is allowed here.`);
      return [frame(1.3, 1.3 + reads(say), { cards: taken(table, m.from, m.many), to: m.to })];
    }
    if (runs) {
      if (!open(table)) throw new Error(`Scene ${i + 1}: something is still hidden.`);
      const all: PatienceFrame[] = [];
      for (let next; (next = could(table).find((m) => m.to.startsWith('home'))); ) {
        table = play(table, next);
        all.push(frame(0.16, 0.16));
      }
      const end = all.pop()!;
      return [...all, { ...end, long: end.long + reads(say) }];
    }
    const moves = move ? 0.6 : set ? 0.8 : 0;
    return [frame(moves, moves + reads(say))];
  });
}
