import { EXCHANGES, state } from '../../finance/market/hours';
import { called, rank, type Card, type Table } from '../../games/patience/rules';
import { daysAgo, due, type Entry } from '../../gym/training/diary';
import { exercise, ZONES } from '../../gym/training/exercises';
import { plan, type Habits, type Wish } from '../../gym/training/session';
import { time } from '../../lib/numbers';
import { lisbonHours } from '../../lib/sun';
import { and, dated, shortened } from '../../lib/written';
import { ahead, next, SECRET, type Launch } from '../../planetarium/live/launches';
import { lasts, SILENT } from '../../reading/book/names';

/**
 * What is in the morning paper. Every room sends one story, and each of them only says what is true: what is due in the
 * gym, how the cards of the day lie, what flies next, which exchanges are open, and where somebody has stopped reading.
 * Nothing in here needs a browser, and nothing in here asks anybody for anything.
 */

export type From = 'gym' | 'planetarium' | 'games' | 'finance' | 'reading';
export interface Story {
  from: From;
  /** What is above the headline. */
  about: string;
  head: string;
  text: string;
  /** Where it goes on: an address in the house, without the slash in front. */
  to: string;
  /** Cards that lie on a table, with their face up. */
  cards?: readonly Card[];
  costs?: readonly Cost[];
}
/** What something costs, how much more or less that is than a day ago, and which of the two. */
export type Cost = readonly [name: string, price: string, change: string, way: -1 | 0 | 1];

/** Everything on the front page. The first story is the large one. */
export interface Edition {
  now: number;
  /** Something special about today, if there is anything. */
  days: readonly string[];
  stories: readonly Story[];
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** In a paper, small numbers are words. */
const worded = (n: number): string => NUMBERS[n] ?? String(n);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** What something is called in the middle of a sentence. */
const small = (name: string): string => (/^(Y |Romanian|Bulgarian|Russian)/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/** When something happens, for a sentence: at 21:10, tomorrow at 03:12, on Saturday at 03:12, on 12 January at 03:12. */
export function soon(at: number, now: number): string {
  const [then, today] = [at, now].map((t) => new Date(t).setHours(12, 0, 0, 0)) as [number, number];
  const days = Math.round((then - today) / 86_400_000);
  const clock = `at ${time(at)}`;
  if (!days) return clock;
  if (days === 1) return `tomorrow ${clock}`;
  return `on ${dated(at, days > 0 && days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' })} ${clock}`;
}

/** Whoever comes late still gets one, but not the first. */
export function printing(now: number): string {
  const hour = lisbonHours(new Date(now));
  return hour < 5 || hour >= 18 ? 'Late edition' : hour < 12 ? 'First edition' : 'Second edition';
}

/* The gym ------------------------------------------------------------------------------------------ */

const DAYS = { push: 'Push day', pull: 'Pull day', legs: 'Leg day' } as const;
/** Whether somebody has trained already on that day. */
export const trained = (all: readonly Entry[], now: number): Entry | undefined => all.findLast((e) => daysAgo(e.at, new Date(now)) === 0);

export function gym(all: readonly Entry[], wish: Omit<Wish, 'zone'>, swaps: NonNullable<Habits['swaps']>, now: number): Story {
  const it = { from: 'gym', about: 'The gym', to: 'gym/workout/' } as const;
  const zone = due(all);
  const what = and(small(ZONES[zone].about).split(/, | and /));
  const already = trained(all, now);
  if (already) return { ...it, head: 'That is it for today', text: `The diary says ${worded(already.minutes)} ${already.minutes === 1 ? 'minute' : 'minutes'} of ${small(ZONES[already.zone].name)}. Next time it is ${small(DAYS[zone])}: ${what}.` };
  const { blocks, wish: { minutes } } = plan({ ...wish, zone }, { done: all.filter((e) => e.zone === zone).length, swaps });
  const last = all.at(-1);
  const days = last && daysAgo(last.at, new Date(now));
  const since = !last ? ' The diary is still empty, so any day is a good one to begin.' : days === 1 ? ` Yesterday it was ${small(ZONES[last.zone].name)}.` : days! > 1 ? ` The last time was ${worded(days!)} days ago.` : '';
  return { ...it, head: `${DAYS[zone]}: ${what}`, text: `The coach has ${minutes} minutes in mind: ${and(blocks.flatMap((b) => b.picks).map(({ id }) => small(exercise(id).name)))}.${since}` };
}

/* The planetarium --------------------------------------------------------------------------------- */

/** What flies next. `all` is null as long as nobody has answered, and `lost` says that nobody is going to. */
export function planetarium(all: readonly Launch[] | null, now: number, lost = false): Story {
  const it = { from: 'planetarium', about: 'The planetarium', to: 'planetarium/launches/' } as const;
  if (!all) return lost ? { ...it, head: 'No word from the launch pads', text: 'Nobody answers there at the moment. The planetarium goes on asking.' } : { ...it, head: 'What flies next?', text: 'Somebody is on the phone to find out.' };
  const more = (l: Launch) => `${l.who || 'Somebody'} ${l.name === SECRET ? 'does not say what it is, only that it flies' : `takes ${l.name} up`}${l.place && ` from ${l.place}`}.${l.what ? ` ${shortened(l.what, 150)}` : ''}`;
  const timed = next(all, now);
  if (timed) {
    const [gone, held] = [timed.net <= now, timed.status === 'open'];
    return { ...it, head: gone ? `${timed.rocket} is on its way` : `${timed.rocket} flies ${soon(timed.net, now)}${held ? ', perhaps' : ''}`, text: more(timed) };
  }
  // Some only have a day, and that one is in Greenwich.
  const day = ahead(all, now).filter((l) => l.sure === 'day' && l.net > now - 86_400_000).sort((a, b) => a.net - b.net)[0];
  if (day) return { ...it, head: `${day.rocket} may fly on ${dated(day.net, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}`, text: `Nobody has said at what time yet. ${more(day)}` };
  return { ...it, head: 'Everything stays on the ground', text: 'Nothing is going to fly in the next days, as far as anybody has said.' };
}

/* The games room ----------------------------------------------------------------------------------- */

/** The cards that can be seen on the seven piles, but only the one on top of each. */
export const tops = (table: Table): Card[] => table.piles.flatMap(({ cards }) => cards.at(-1) ?? []);

/** The patience of the day: how the cards lie now, after how many moves, and what the shortest game was that anybody has shown. */
export function games(table: Table, moves: number, won: boolean, best?: { name: string; value: number }): Story {
  const it = { from: 'games', about: 'The games room', to: 'games/patience/#today' } as const;
  const record = best ? ` The shortest game so far took ${best.value} moves, and belongs to ${best.name}.` : '';
  if (won) return { ...it, head: `Won, with ${moves} moves`, text: `There are new cards tomorrow.${record || ' Until then, somebody else may need fewer.'}` };
  const cards = tops(table);
  if (moves) return { ...it, head: `You are ${moves === 1 ? 'one move' : `${worded(moves)} moves`} in`, text: `The cards of the day still lie where you left them.${record}`, cards };
  const aces = cards.filter((c) => rank(c) === 0);
  const head = !aces.length ? 'No ace in sight' : aces.length === 1 ? `The ${called(aces[0]!)} is out already` : `${capital(worded(aces.length))} aces are out already`;
  return { ...it, head, text: `This is how the cards of the day lie. Everybody has the same ones, and they can be won.${record}`, cards };
}

/* The finance room --------------------------------------------------------------------------------- */

export function finance(now: number, costs?: readonly Cost[]): Story {
  const all = EXCHANGES.map((one) => ({ city: one.city, ...state(one, now) }));
  const [open, shut] = [all.filter((s) => s.open), all.filter((s) => !s.open)];
  const cities = (some: typeof all) => and(some.map((s) => s.city));
  /** Those that change at the same moment, and first of all. */
  const first = (some: typeof all) => {
    const at = Math.min(...some.map((s) => s.until));
    const they = some.filter((s) => s.until === at);
    return { at, they, one: they.length === 1 };
  };
  const says: string[] = [];
  if (open.length) {
    const { at, they, one } = first(open);
    says.push(`${cities(they)} ${one ? 'closes' : 'close'} ${soon(at, now)}.`);
  }
  if (shut.length) {
    const { at, they, one } = first(shut);
    says.push(`${cities(they)} ${they.every((s) => s.lunch) ? (one ? 'is at lunch, and goes on' : 'are at lunch, and go on') : one ? 'opens' : 'open'} ${soon(at, now)}.`);
  }
  // Not every day off is one everywhere.
  const off = shut.filter((s) => s.special && s.special.until === undefined);
  for (const name of new Set(off.map((s) => s.special!.name))) says.push(`It is ${name} in ${cities(off.filter((s) => s.special!.name === name))}.`);
  const head = !open.length ? 'Every exchange is closed' : !shut.length ? 'Every exchange is open' : open.length > 3 ? `${capital(worded(open.length))} of ${worded(all.length)} exchanges are open` : `${cities(open)} ${open.length === 1 ? 'is' : 'are'} open`;
  return { from: 'finance', about: 'The finance room', to: 'finance/markets/', head, text: says.join(' '), ...(costs?.length && { costs }) };
}

/* The reading room --------------------------------------------------------------------------------- */

export interface Bookmark {
  id: string;
  title: string;
  author: string;
  /** How much of it somebody has read, from 0 to 1, and how many letters there are. A book of pictures has none. */
  share: number;
  letters: number;
}
/** A book that is waiting for somebody to go on with it, or else one of those in the bookcase, another one every day. */
export function reading(mark: Bookmark | null, books: readonly { id: string; title: string; author: string; text: string; letters?: number }[], now: number): Story {
  const it = { from: 'reading', about: 'The reading room' } as const;
  if (mark) {
    const left = (mark.letters * (1 - mark.share)) / SILENT;
    return { ...it, to: `reading/book/#${mark.id}`, head: `You are ${Math.max(1, Math.round(mark.share * 100))} percent into ${mark.title}`, text: left ? `${left < 60 ? 'Less than a minute' : `About ${lasts(left)}`} to go, if nobody disturbs you. The book lies open where you stopped.` : 'The book lies open where you stopped.' };
  }
  const book = books[Math.floor(now / 86_400_000) % books.length]!;
  return { ...it, to: `reading/book/#${book.id}`, head: book.title, text: `Today’s book from the bookcase, by ${book.author}. ${shortened(book.text, 220)}${book.letters ? ` It takes about ${lasts(book.letters / SILENT)}.` : ''}` };
}

/* The front page ----------------------------------------------------------------------------------- */

/** What is due today is the large story, until it is done. Then it is time to sit down and read. */
export function front(stories: Record<From, Story>, done: boolean): Story[] {
  const { gym, planetarium, games, finance, reading } = stories;
  return done ? [reading, planetarium, games, finance, gym] : [gym, planetarium, games, finance, reading];
}
