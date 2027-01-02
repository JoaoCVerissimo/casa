import { describe, expect, it } from 'vitest';
import { dealOfDay } from '../../games/patience/today';
import { called, rank, type Card, type Table } from '../../games/patience/rules';
import type { Entry } from '../../gym/training/diary';
import type { Launch } from '../../planetarium/live/launches';
import { finance, front, games, gym, planetarium, printing, reading, soon, tops, trained, type From, type Story } from './edition';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A Tuesday morning in Lisbon. */
const NOW = Date.parse('2027-01-12T09:00:00Z');

describe('when', () => {
  it('says as much as somebody has to know', () => {
    const clock = (t: number) => new Date(t).toTimeString().slice(0, 5);
    expect(soon(NOW + 2 * HOUR, NOW)).toBe(`at ${clock(NOW + 2 * HOUR)}`);
    expect(soon(NOW + DAY, NOW)).toBe(`tomorrow at ${clock(NOW)}`);
    expect(soon(NOW + 4 * DAY, NOW)).toBe(`on Saturday at ${clock(NOW)}`);
    expect(soon(NOW + 9 * DAY, NOW)).toBe(`on 21 January at ${clock(NOW)}`);
    // Something that should have flown yesterday is not “on Monday”.
    expect(soon(NOW - DAY, NOW)).toBe(`on 11 January at ${clock(NOW)}`);
  });
  it('prints an edition for whoever comes late', () => {
    expect(['07:00', '13:00', '20:00', '03:00'].map((t) => printing(Date.parse(`2027-01-12T${t}Z`)))).toEqual(['First edition', 'Second edition', 'Late edition', 'Late edition']);
  });
});

describe('the gym', () => {
  const wish = { minutes: 30, dumbbells: true, impact: true };
  const entry = (days: number, zone: Entry['zone'], minutes = 30): Entry => ({ at: new Date(NOW - days * DAY).toISOString(), zone, minutes, planned: minutes, sets: {} });

  it('says what is due, and what the coach would do', () => {
    const { head, text, to } = gym([], wish, {}, NOW);
    expect([head, to]).toEqual(['Push day: chest, shoulders and triceps', 'gym/workout/']);
    expect(text).toMatch(/^The coach has 30 minutes in mind: [a-z][^:.]*, [^:.]* and [^:.]*\. The diary is still empty, so any day is a good one to begin\.$/);
  });
  it('goes by the diary', () => {
    const all = [entry(9, 'legs'), entry(4, 'pull'), entry(1, 'push')];
    expect(gym(all, wish, {}, NOW)).toMatchObject({ head: 'Leg day: legs, hips and core', text: expect.stringMatching(/ Yesterday it was push\.$/) });
    expect(gym(all.slice(0, 2), wish, {}, NOW)).toMatchObject({ head: 'Push day: chest, shoulders and triceps', text: expect.stringMatching(/ The last time was four days ago\.$/) });
    expect(gym([entry(3, 'push'), entry(2, 'legs')], wish, {}, NOW).head).toBe('Pull day: back and biceps');
  });
  it('plans the same workout as the coach does, with whatever somebody does instead of it', () => {
    expect(gym([], { ...wish, minutes: 10 }, {}, NOW).text).toContain('The coach has 10 minutes in mind');
    const mine = gym([], wish, { 'push-up': 'knee-push-up' }, NOW).text;
    expect(mine).toContain('push-up on the knees');
    expect(gym([], wish, {}, NOW).text).not.toContain('on the knees');
  });
  it('does not send somebody to the dumbbells who spares their hands', () => {
    const text = gym([], { ...wish, dumbbells: true, hands: false }, {}, NOW).text;
    expect(text).toContain('forearm squeeze and lift');
    expect(text).not.toMatch(/push-up|floor press/);
  });
  it('leaves somebody alone who has trained already', () => {
    const all = [entry(1, 'push'), entry(0.1, 'pull', 1)];
    expect(trained(all, NOW)).toBe(all[1]);
    expect(trained(all.slice(0, 1), NOW)).toBeUndefined();
    expect(gym(all, wish, {}, NOW)).toMatchObject({ head: 'That is it for today', text: 'The diary says one minute of pull. Next time it is leg day: legs, hips and core.' });
    expect(gym([entry(0.1, 'legs', 32)], wish, {}, NOW).text).toMatch(/^The diary says 32 minutes of legs\. Next time it is push day/);
  });
  it('is not confused by a workout from tomorrow', () => expect(gym([entry(-1, 'legs')], wish, {}, NOW).text).toMatch(/\w\.$/));
});

describe('the planetarium', () => {
  const flight = (more: Partial<Launch>): Launch => ({ id: 'a', name: 'A Telescope', rocket: 'Falcon 9', who: 'SpaceX', letters: 'SpaceX', also: [], net: NOW + 5 * HOUR, sure: 'time', status: 'go', what: 'It looks at the stars.', pad: '', place: 'Cape Canaveral', lat: 0, lon: 0, boosters: [], steps: [], live: false, ...more });

  it('says what flies next, with what, and from where', () => {
    const { head, text, to } = planetarium([flight({ id: 'b', net: NOW + DAY, rocket: 'Electron' }), flight({})], NOW);
    expect([head, text, to]).toEqual([`Falcon 9 flies ${soon(NOW + 5 * HOUR, NOW)}`, 'SpaceX takes A Telescope up from Cape Canaveral. It looks at the stars.', 'planetarium/launches/']);
  });
  it('is as sure as they are', () => {
    expect(planetarium([flight({ status: 'open' })], NOW).head).toMatch(/, perhaps$/);
    expect(planetarium([flight({ net: NOW - 5 * 60_000 })], NOW).head).toBe('Falcon 9 is on its way');
    expect(planetarium([flight({ sure: 'day', net: Date.parse('2027-01-14T00:00Z') })], NOW)).toMatchObject({ head: expect.stringMatching(/^Falcon 9 may fly on Thursday,? 14 January$/), text: expect.stringMatching(/^Nobody has said at what time yet\./) });
    expect(planetarium([flight({ sure: 'later', net: NOW + 40 * DAY })], NOW).head).toBe('Everything stays on the ground');
    expect(planetarium([], NOW).head).toBe('Everything stays on the ground');
  });
  it('does not make anything up about what nobody talks about', () => {
    expect(planetarium([flight({ name: 'Nobody says what it is', who: '', place: '', what: undefined as never })], NOW).text).toBe('Somebody does not say what it is, only that it flies.');
  });
  it('can wait, and also says when that was in vain', () => {
    expect(planetarium(null, NOW).head).toBe('What flies next?');
    expect(planetarium(null, NOW, true).head).toBe('No word from the launch pads');
  });
});

describe('the games room', () => {
  const lies = (cards: Card[]): Table => ({ stock: [], waste: [], homes: [0, 0, 0, 0], draw: 1, piles: cards.map((c) => ({ cards: [c], down: 0 })) });

  it('counts the aces that can be seen, and only those', () => {
    expect(games(lies([1, 2, 3]), 0, false).head).toBe('No ace in sight');
    expect(games(lies([13, 2, 3]), 0, false).head).toBe('The ace of hearts is out already');
    expect(games(lies([0, 13, 26, 3]), 0, false).head).toBe('Three aces are out already');
  });
  it('shows the seven cards everybody else can see as well', () => {
    for (let i = 0; i < 40; i++) {
      const table = dealOfDay(new Date(NOW + i * DAY).toISOString().slice(0, 10));
      const { cards, head } = games(table, 0, false);
      expect(cards).toEqual(table.piles.map((p) => p.cards.at(-1)));
      const aces = cards!.filter((c) => rank(c) === 0);
      if (aces.length === 1) expect(head).toContain(called(aces[0]!));
      else expect(head).toMatch(aces.length ? / aces / : /^No ace/);
    }
  });
  it('knows about gaps', () => expect(tops({ ...lies([4]), piles: [{ cards: [4], down: 0 }, { cards: [], down: 0 }] })).toEqual([4]));
  it('remembers how far somebody is', () => {
    expect(games(lies([1]), 1, false).head).toBe('You are one move in');
    expect(games(lies([1]), 23, false)).toMatchObject({ head: 'You are 23 moves in', cards: [1] });
    const over = games(lies([]), 98, true);
    expect(over).toMatchObject({ head: 'Won, with 98 moves', text: 'There are new cards tomorrow. Until then, somebody else may need fewer.' });
    expect(over.cards).toBeUndefined();
  });
  it('says whose game was the shortest', () => expect(games(lies([1]), 0, false, { name: 'ABC', value: 92 }).text).toMatch(/ The shortest game so far took 92 moves, and belongs to ABC\.$/));
});

describe('the finance room', () => {
  const at = (time: string) => finance(Date.parse(time));
  it('says who is open, who closes first, and who comes next', () => {
    const { head, text } = at('2027-01-12T15:00:00Z');
    expect(head).toBe('Four of seven exchanges are open');
    expect(text).toMatch(/^London, Lisbon and Frankfurt close at \d\d:30\. Sydney opens /);
    expect(at('2027-01-12T18:00:00Z').head).toBe('New York is open');
    expect(at('2027-01-12T09:00:00Z').head).toBe('London, Lisbon and Frankfurt are open');
  });
  it('knows about lunch', () => expect(at('2027-01-12T04:30:00Z').text).toMatch(/Hong Kong is at lunch, and goes on /));
  it('knows about weekends', () => expect(at('2027-01-16T12:00:00Z')).toMatchObject({ head: 'Every exchange is closed', text: expect.stringMatching(/^Sydney opens \w+/) }));
  it('says why, if it is not the weekend', () => {
    const { head, text } = at('2026-12-25T12:00:00Z');
    expect(head).toBe('Every exchange is closed');
    expect(text).toContain('It is Christmas');
  });
  it('only prints prices if there are any', () => {
    expect(finance(NOW, []).costs).toBeUndefined();
    expect(finance(NOW, [['Gold', '$1', '+1%', 1]]).costs).toHaveLength(1);
  });
  it('has something to say at any time of any year', () => {
    for (let t = NOW; t < NOW + 370 * DAY; t += 11 * HOUR) {
      const { head, text } = finance(t);
      expect(`${head} ${text}`, new Date(t).toISOString()).not.toMatch(/undefined|NaN|Infinity|Invalid|\. \.|^\s| {2}/);
      expect(text.length).toBeGreaterThan(20);
    }
  });
});

describe('the reading room', () => {
  const books = [{ id: 'one', title: 'One', author: 'Ana', text: 'It begins.', letters: 86_400 }, { id: 'two', title: 'Two', author: 'Rui', text: 'It ends.' }];
  it('goes on where somebody has stopped', () => {
    const mark = { id: 'one', title: 'One', author: 'Ana', share: 0.4, letters: 864_000 };
    expect(reading(mark, books, NOW)).toMatchObject({ to: 'reading/book/#one', head: 'You are 40 percent into One', text: 'About 6 h to go, if nobody disturbs you. The book lies open where you stopped.' });
    expect(reading({ ...mark, share: 0.005 }, books, NOW).head).toBe('You are 1 percent into One');
    expect(reading({ ...mark, letters: 0 }, books, NOW).text).toBe('The book lies open where you stopped.');
    expect(reading({ ...mark, share: 0.994, letters: 2000 }, books, NOW).text).toMatch(/^Less than a minute to go/);
  });
  it('or has another book every day', () => {
    const [a, b, c] = [0, 1, 2].map((i) => reading(null, books, NOW + i * DAY));
    expect([a!.head, b!.head].sort()).toEqual(['One', 'Two']);
    expect(c).toEqual(a);
    expect([a!, b!].find((s) => s.head === 'One')).toMatchObject({ to: 'reading/book/#one', text: 'Today’s book from the bookcase, by Ana. It begins. It takes about 60 min.' });
    expect([a!, b!].find((s) => s.head === 'Two')!.text).toBe('Today’s book from the bookcase, by Rui. It ends.');
  });
});

it('puts the workout first, until it is done', () => {
  const all = Object.fromEntries((['gym', 'planetarium', 'games', 'finance', 'reading'] as const).map((from) => [from, { from } as Story])) as Record<From, Story>;
  expect(front(all, false).map((s) => s.from)).toEqual(['gym', 'planetarium', 'games', 'finance', 'reading']);
  expect(front(all, true).map((s) => s.from)).toEqual(['reading', 'planetarium', 'games', 'finance', 'gym']);
});
