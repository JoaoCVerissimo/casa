import { keep, whenever } from '../../casa/keep';
import { sound } from '../sounds';
import { Heard } from '../../casa/heard';
import { Crew } from '../../lib/crew';
import { DEALS } from './deals';
import { ofDay, type Short } from './kept';
import { best, called, deal, hint, may, open, play, taken, won, type Move, type Spot, type Table } from './rules';
import type { Look } from './solve';
import type { SolveJobs } from './solve.worker';
import { dayOf, dealOfDay, written } from './today';

/** Somebody who knows all the cards, and works out whether a game can still be won. */
export interface Solver {
  look(table: Table): Promise<Look>;
  turning(past: readonly Table[]): Promise<number | null>;
  stop(): void;
}
function inTheBack(): Solver {
  const crew = new Crew<SolveJobs>(() => new Worker(new URL('./solve.worker.ts', import.meta.url), { type: 'module' }));
  return { look: async (table) => crew.do('look', [table]), turning: async (past) => crew.do('turning', [past]), stop: () => crew.stop() };
}
/** Once through the stock is how people look at their cards, and twice is how they make sure. After that they go in circles. */
const ROUNDS = 3;
/** Nobody waits for a hint any longer than that, in milliseconds. What comes after the bad news may take its time. */
const [SOON, LATER] = [3000, 10_000];

/** A game of patience. The table, the sheet and the keyboard all look at this one. */
export class Patience extends Heard {
  private kept = keep('patience', { seed: 0, draw: 1 as 1 | 3, moves: [] as Short[], won: 0, next: 1 as 1 | 3 }, 'games');
  /** The day whose cards are on the table, or nothing if these are any others. Those are the same for everybody, and the other game waits meanwhile. */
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
  /** Nobody can win it any more. That is only ever said if it has been proven. */
  lost = false;
  /** So many moves ago somebody still could. 0 as long as nobody knows. */
  ago = 0;
  /** What is left of the way to win that the last hint was from. */
  private way: readonly Move[] = [];
  /** Which question the solver has in front of it. Whatever comes back to an older one is of no use any more. */
  private asked = 0;
  private busy = false;

  constructor(private random: () => number = Math.random, private solver: Solver = inTheBack()) {
    super();
    if (this.kept.seed) this.lay();
    else this.deal();
    // Somebody has gone on with it in another window, or on another device.
    const again = () => {
      if (this.day) this.day = ofDay.day;
      this.lay();
      this.calm();
      this.news = '';
      this.tell();
    };
    whenever('games:patience', () => !this.day && again());
    whenever('games:patience-today', () => this.day && again());
  }

  private get slot(): { moves: Short[] } {
    return this.day ? ofDay : this.kept;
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
    if (day && ofDay.day !== day) Object.assign(ofDay, { day, moves: [] });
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
      ofDay.moves = [];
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
    this.way = [];
    this.hush();
  }
  /** The table is not the same any more, so nobody has to go on thinking about it. */
  private hush(): void {
    this.asked++;
    this.lost = false;
    this.ago = 0;
    if (this.busy) this.solver.stop();
    this.busy = false;
  }
  /** Asks the solver. Null if it does not know in time, and undefined if the table has changed meanwhile. */
  private async ask<T>(question: (it: Solver) => Promise<T>, longest: number): Promise<T | null | undefined> {
    const asked = ++this.asked;
    this.busy = true;
    let late: ReturnType<typeof setTimeout> | undefined;
    const it = await Promise.race([question(this.solver).catch(() => null), new Promise<null>((go) => (late = setTimeout(go, longest, null)))]);
    clearTimeout(late);
    if (asked !== this.asked) return undefined;
    if (it === null) this.solver.stop();
    this.busy = false;
    return it;
  }

  /** Does it, if it is allowed. */
  move(move: Move): boolean {
    if (!may(this.table, move)) return false;
    const before = this.table;
    const cards = taken(before, move.from, move.many);
    this.past.push(play(before, move));
    this.slot.moves = [...this.slot.moves, [move.from, move.to, move.many]];
    this.picked = this.shown = null;
    const [next] = this.way;
    this.way = next && next.from === move.from && next.to === move.to && next.many === move.many ? this.way.slice(1) : [];
    this.hush();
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
    if (move.to === 'stock' && this.rounds === ROUNDS) void this.warn();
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

  /** How often the stock has begun again since somebody last did anything else. */
  private get rounds(): number {
    const { moves } = this.slot;
    const last = moves.findLastIndex(([from, to]) => from !== 'stock' && to !== 'stock');
    return moves.slice(last + 1).filter(([, to]) => to === 'stock').length;
  }

  async help(): Promise<void> {
    this.picked = null;
    // Somebody who knows already does not have to look again.
    if (this.lost) return this.tell();
    if (!this.way.length) {
      this.hush();
      // With the cards of the day, everybody wants to need the fewest moves. There the house only sees what they see, and so nobody has to wait.
      if (this.day) {
        this.show(hint(this.table));
        return this.warn();
      }
      this.news = 'Let me see.';
      this.tell();
      const it = await this.ask((solver) => solver.look(this.table), SOON);
      if (it === undefined) return;
      if (it?.lost) return this.regret();
      this.way = it?.way ?? [];
    }
    this.show(this.way[0] ?? hint(this.table));
  }
  private show(move: Move | null): void {
    this.shown = move;
    if (!move) this.news = 'I cannot see anything either. Take something back, perhaps.';
    else if (move.from === 'stock') this.news = 'Turn over another card.';
    else if (move.to === 'stock') this.news = 'Turn the stock over, and begin again with it.';
    else this.news = `The ${called(taken(this.table, move.from, move.many)[0]!)} could go ${move.to.startsWith('home') ? 'home' : `to pile ${Number(move.to.split(' ')[1]) + 1}`}.`;
    this.tell();
  }
  /** Only says something if it is lost. */
  private async warn(): Promise<void> {
    const it = await this.ask((solver) => solver.look(this.table), SOON);
    if (it?.lost) await this.regret();
  }
  /** Says that it is lost, and then looks for where it was not. */
  private async regret(): Promise<void> {
    this.lost = true;
    this.shown = null;
    this.news = 'There is no way to win this any more.';
    this.tell();
    const at = await this.ask((solver) => solver.turning(this.past), LATER);
    if (at === undefined || at === null) return;
    this.ago = this.moves - at;
    this.news += this.ago === 1 ? ' One move ago there still was.' : ` ${this.ago} moves ago there still was.`;
    this.tell();
  }
  /** Back to where there still was a way to win. */
  rewind(): void {
    const { ago } = this;
    if (!ago) return;
    this.past = this.past.slice(0, -ago);
    this.slot.moves = this.slot.moves.slice(0, -ago);
    this.calm();
    this.news = 'Taken back. From here there is a way to win.';
    sound('card', 0.7);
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
