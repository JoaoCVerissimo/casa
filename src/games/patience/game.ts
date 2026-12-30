import { keep, whenever } from '../../casa/keep';
import { sound } from '../sounds';
import { Heard } from '../../casa/heard';
import { DEALS } from './deals';
import { best, called, deal, hint, may, open, play, taken, won, type Move, type Spot, type Table } from './rules';
import { dayOf, dealOfDay, written } from './today';

/** A move as three short words, so that a whole game fits into what a browser remembers. */
type Short = [from: Spot, to: Spot, many: number];

/** A game of patience. The table, the sheet and the keyboard all look at this one. */
export class Patience extends Heard {
  private kept = keep('patience', { seed: 0, draw: 1 as 1 | 3, moves: [] as Short[], won: 0, next: 1 as 1 | 3 }, 'games');
  /** The same cards for everybody. The other game waits as long as somebody plays that one. */
  private ofDay = keep('patience-today', { day: '', moves: [] as Short[] }, 'games');
  /** The day whose cards are on the table, or nothing if these are any others. */
  day = '';
  /** Every table there has been, so that anything can be taken back. */
  private past: Table[] = [];
  /** What somebody has picked up, but not put down yet: from where, and how many. */
  picked: { from: Spot; many: number } | null = null;
  /** Something somebody asked for. */
  shown: Move | null = null;
  news = '';
  /** Where the keyboard is. */
  focus: Spot | null = null;
  /** Everything goes home by itself. */
  finishing = false;

  constructor(private random: () => number = Math.random) {
    super();
    if (this.kept.seed) this.lay();
    else this.deal();
    // Somebody has gone on with it in another window, or on another device.
    const again = () => {
      if (this.day) this.day = this.ofDay.day;
      this.lay();
      this.calm();
      this.news = '';
      this.tell();
    };
    whenever('games:patience', () => !this.day && again());
    whenever('games:patience-today', () => this.day && again());
  }

  private get slot(): { moves: Short[] } {
    return this.day ? this.ofDay : this.kept;
  }
  /** Puts everything where somebody has left it. */
  private lay(): void {
    const { seed, draw } = this.kept;
    this.past = [this.day ? dealOfDay(this.day) : deal(seed, draw)];
    const { moves } = this.slot;
    for (const [from, to, many] of moves) {
      const move = { from, to, many };
      if (!may(this.table, move)) break;
      this.past.push(play(this.table, move));
    }
  }

  /** Whether somebody wants the cards of the day, or their own. */
  choose(today: boolean): void {
    const day = today ? dayOf(Date.now()) : '';
    if (day === this.day) return;
    this.day = day;
    if (day && this.ofDay.day !== day) Object.assign(this.ofDay, { day, moves: [] });
    this.lay();
    this.calm();
    this.news = '';
    sound('card', 0.7);
    this.tell();
  }
  /** Everything somebody has done, the way the list of the best wants to see it. */
  get proof(): string[] {
    return this.slot.moves.map(([from, to, many]) => written({ from, to, many }));
  }

  get table(): Table {
    return this.past.at(-1)!;
  }
  get moves(): number {
    return this.past.length - 1;
  }
  get won(): boolean {
    return won(this.table);
  }
  /** How often somebody has won on this computer. */
  get wins(): number {
    return this.kept.won;
  }
  /** Whether the rest is only work. */
  get open(): boolean {
    return open(this.table);
  }
  /** How many cards at once, in the next game. */
  get next(): 1 | 3 {
    return this.kept.next;
  }
  set next(to) {
    this.kept.next = to;
  }

  private deal(): void {
    const { kept } = this;
    const all = DEALS[kept.next].split(' ').map(Number).filter((n) => n !== kept.seed);
    kept.draw = kept.next;
    kept.seed = all[Math.floor(this.random() * all.length)]!;
    kept.moves = [];
    this.past = [deal(kept.seed, kept.draw)];
  }
  fresh(): void {
    if (this.day) {
      // The cards of the day are still the same.
      this.ofDay.moves = [];
      this.lay();
    } else this.deal();
    this.calm();
    this.news = '';
    for (let i = 0; i < 7; i++) sound('card', 0.5, i * 0.07);
    this.tell();
  }

  private calm(): void {
    this.picked = this.shown = null;
    this.finishing = false;
  }

  /** Does it, if it is allowed. */
  move(move: Move): boolean {
    if (!may(this.table, move)) return false;
    const before = this.table;
    const cards = taken(before, move.from, move.many);
    this.past.push(play(before, move));
    this.slot.moves = [...this.slot.moves, [move.from, move.to, move.many]];
    this.picked = this.shown = null;
    const { table } = this;
    const said: string[] = [];
    if (move.from === 'stock') said.push(`${called(table.waste.at(-1)!)}.`);
    else if (move.to === 'stock') said.push('The stock begins again.');
    else {
      said.push(`${called(cards[0]!)}${cards.length > 1 ? ` and ${cards.length - 1} more` : ''} ${move.to.startsWith('home') ? 'home' : `to ${move.to.replace(/\d/, (n) => String(Number(n) + 1))}`}.`);
      if (move.from.startsWith('pile')) {
        const i = Number(move.from.split(' ')[1]);
        const [a, b] = [before.piles[i]!, table.piles[i]!];
        if (b.down < a.down) said.push(`Under it was the ${called(b.cards.at(-1)!)}.`);
      }
    }
    if (won(table)) {
      this.finishing = false;
      this.kept.won++;
      said.push(`You have won, with ${this.moves} moves.`);
    }
    this.news = said.map((s) => s[0]!.toUpperCase() + s.slice(1)).join(' ');
    sound('card', move.to === 'stock' ? 1 : 0.7);
    this.tell();
    return true;
  }

  /** The next cards from the stock, or all of them back. */
  turn(): boolean {
    return this.move({ from: 'stock', to: 'waste', many: 1 }) || this.move({ from: 'waste', to: 'stock', many: 1 });
  }

  /** Somebody only touches a card: it goes where it helps most. */
  send(from: Spot, many: number): boolean {
    const move = from === 'stock' ? null : best(this.table, from, many);
    if (move) return this.move(move);
    return from === 'stock' && this.turn();
  }

  pick(from: Spot | null, many = 1): void {
    this.picked = from && taken(this.table, from, many).length ? { from, many } : null;
    this.shown = null;
    this.tell();
  }
  /** Puts down what somebody has picked up. */
  put(to: Spot): boolean {
    const { picked } = this;
    if (picked && this.move({ ...picked, to })) return true;
    this.pick(null);
    return false;
  }

  back(): void {
    if (!this.moves) return;
    // A game that has been won stays won.
    if (this.won) return;
    this.past.pop();
    this.slot.moves = this.slot.moves.slice(0, -1);
    this.calm();
    this.news = 'Taken back.';
    sound('card', 0.5);
    this.tell();
  }

  help(): void {
    this.picked = null;
    this.shown = hint(this.table);
    const { shown } = this;
    if (!shown) this.news = 'I cannot see anything either. Take something back, perhaps.';
    else if (shown.from === 'stock') this.news = 'Turn over another card.';
    else if (shown.to === 'stock') this.news = 'Turn the stock over, and begin again with it.';
    else this.news = `The ${called(taken(this.table, shown.from, shown.many)[0]!)} could go ${shown.to.startsWith('home') ? 'home' : `to pile ${Number(shown.to.split(' ')[1]) + 1}`}.`;
    this.tell();
  }

  /** Puts one more card home, for whoever has seen enough. True if there is another one. */
  home(): boolean {
    const { table } = this;
    const from = ([...table.piles.map((_, i) => `pile ${i}`), 'waste'] as Spot[]).filter((s) => best(table, s)?.to.startsWith('home')).sort((a, b) => (taken(table, a)[0]! % 13) - (taken(table, b)[0]! % 13))[0];
    if (!from || !this.move(best(table, from)!)) this.finishing = false;
    return this.finishing;
  }
  finish(): void {
    if (!this.open) return;
    this.finishing = true;
    this.tell();
  }

  lookAt(at: Spot | null): void {
    this.focus = at;
    this.tell();
  }
}

let one: Patience | undefined;
export const patience = (): Patience => (one ??= new Patience());
