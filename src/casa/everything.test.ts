import { describe, expect, it } from 'vitest';
import { doors, pages } from '../../test/site/addresses';
import { chapters, projects, writing } from '../data/profile';
import { EXERCISES } from '../gym/training/exercises';
import { games } from '../games/pages';
import { LESSONS } from '../music/piano/course/lessons.ts';
import { PIECES } from '../music/piano/pieces';
import { HOUSE } from '../kitchen/recipes/house';
import { ALBUMS } from '../music/records';
import { BOOKS } from '../reading/books';
import { ALSO, EVERYTHING as LINES } from './everything';
import { drawers, look as lookIn, read } from './things';

/** The way it arrives. */
const EVERYTHING = read(JSON.parse(JSON.stringify(LINES)));
const look = (text: string, most: number) => lookIn(EVERYTHING, text, most);
const first = (text: string) => look(text, 8)[0]?.to;

describe('what there is to find in the house', () => {
  it('is every page there is, and nothing that is not there', () => {
    const inside = EVERYTHING.filter((it) => !it.to.startsWith('https:'));
    const places = inside.filter((it) => !it.to.includes('#')).map((it) => it.to);
    expect([...places].sort()).toEqual(pages.map((p) => (p ? `${p}/` : '')).sort());
    // What is on a page: only names that this page knows.
    const known: Record<string, string[]> = {
      'reading/book/': BOOKS.map((b) => b.id), 'music/player/': ALBUMS.map((a) => a.id), 'games/books/': games.map((g) => g.id), 'study/book/': chapters.map((c) => c.id),
      'study/shelf/': [...projects, ...writing].map((p) => p.id), 'gym/exercises/': Object.keys(EXERCISES), 'gym/workout/': ['hands'], 'rules/': ['pace'],
      'music/piano/': [...PIECES, ...LESSONS].map((it) => it.id),
      'kitchen/recipes/': HOUSE.map((r) => r.id),
    };
    const parts = inside.filter((it) => it.to.includes('#')).map((it) => it.to);
    expect(parts.sort()).toEqual(Object.entries(known).flatMap(([page, ids]) => ids.map((id) => `${page}#${id}`)).sort());
  });

  it('never looks the same twice', () => {
    const all = EVERYTHING.map((it) => `${it.name}, ${it.where}`);
    expect(all.filter((it, i) => all.indexOf(it) !== i)).toEqual([]);
  });

  it('has another word for every page, and no word for a page that is gone', () => {
    const [parts, whole] = [true, false].map((part) => Object.keys(ALSO).filter((it) => it.includes('#') === part)) as [string[], string[]];
    expect(whole.sort()).toEqual(pages.map((p) => (p ? `${p}/` : '')).sort());
    for (const part of parts) expect(EVERYTHING.map((it) => it.to)).toContain(part);
    // They are looked up in plain letters.
    for (const [to, words] of Object.entries(ALSO)) expect(words, to).toMatch(/^[a-z0-9]+( [a-z0-9]+)*$/);
  });

  it('finds everything by its own name, and by the beginning of it', () => {
    for (const it of EVERYTHING) {
      expect(look(it.name, 8).map((f) => f.name), it.name).toContain(it.name);
      expect(look(it.name, 1)[0]!.plain, it.name).toBe(it.plain);
    }
  });

  it('finds every page by the last word of its address, for whoever remembers that', () => {
    const inner = EVERYTHING.filter((it) => /^\w+\/[\w-]+\/$/.test(it.to)).map((it) => it.to);
    expect(inner.length).toBeGreaterThan(40);
    expect(inner.filter((to) => !look(to.split('/')[1]!, 3).some((it) => it.to === to))).toEqual([]);
  });

  it.each([
    ['crop', 'workshop/crop/'], ['Chess', 'games/chess/'], ['solitaire', 'games/patience/'], ['billiards', 'games/pool/'], ['resume', 'study/cv/'], ['cv', 'study/cv/'], ['Curriculum', 'study/cv/'],
    ['exif', 'workshop/metadata/'], ['mp3', 'workshop/convert/'], ['heic', 'workshop/convert/'], ['encrypt', 'workshop/lock/'], ['merge', 'workshop/pages/'], ['dice', 'workshop/random/'], ['btc', 'finance/bitcoin/'],
    ['silver', 'finance/gold/'], ['etf', 'finance/stocks/'], ['compound interest', 'finance/savings/'], ['iss', 'planetarium/orbit/'], ['stars', 'planetarium/sky/'], ['voyager', 'planetarium/missions/'], ['teletext', 'study/tv/'],
    ['gym', 'gym/'], ['music', 'music/'], ['home', ''], ['privacy', 'rules/'], ['dizzy', 'rules/'], ['fps', 'rules/#pace'], ['how fast', 'rules/#pace'], ['squat', 'gym/exercises/#squat'], ['push up', 'gym/exercises/#push-up'], ['deadlift', 'gym/exercises/#romanian-deadlift'],
    ['marcus aurelius', 'reading/book/#meditations'], ['sherlock', 'reading/book/#sherlock-holmes'], ['doctor who', 'music/player/#doctor-who'], ['learn piano', 'music/piano/'], ['piano lessons', 'music/piano/'], ['beethoven', 'music/piano/#ode-to-joy'], ['chainlab', 'study/shelf/#chainlab'],
    ['poker', 'backroom/poker/'], ['texas hold', 'backroom/poker/'], ['sueca', 'backroom/sueca/'], ['portuguese cards', 'backroom/sueca/'], ['secret room', 'backroom/'],
    ['bisca', 'backroom/bisca/'], ['briscola', 'backroom/bisca/'], ['cards for two', 'backroom/bisca/'], ['chess analysis', 'games/chess/'], ['blunder', 'games/chess/'],
    // In a hurry.
    ['chese', 'games/chess/'], ['conv', 'workshop/convert/'], ['words in a photo', 'workshop/scan/'], ['pinbal', 'games/pinball/'], ['televison', 'study/tv/'],
  ])('knows what somebody means by “%s”', (text, to) => expect(first(text)).toBe(to));

  it('has a drawer for every room with a door in the library, and everything is in one of them', () => {
    const all = drawers(EVERYTHING);
    // The first card in each of them is the room itself.
    expect(all.slice(0, -1).map(({ cards }) => cards[0]!.to).sort()).toEqual(['', ...doors.map((id) => `${id}/`)].sort());
    expect(all.at(-1)!.cards).toHaveLength(Object.keys(EXERCISES).length);
    const inside = all.flatMap(({ cards }) => cards.map((it) => it.to));
    expect(new Set(inside).size).toBe(inside.length);
    // Nobody finds the back room by leafing. Whoever gets there has touched the right book, or knows its name.
    const left = EVERYTHING.filter((it) => !inside.includes(it.to)).map((it) => it.to);
    expect(left.sort()).toEqual(pages.filter((it) => it.startsWith('backroom')).map((it) => `${it}/`).sort());
  });

  it('says on the card of every page what it is for', () => {
    const silent = EVERYTHING.filter((it) => /^\w+\/[\w-]+\/$|^(rules|key|paper)\/$/.test(it.to) && !it.text).map((it) => it.to);
    expect(silent).toEqual([]);
  });

  it('finds the two friends who live somewhere else', () => {
    expect(first('github')).toMatch(/^https:\/\/github\.com\//);
    expect(first('linkedin')).toMatch(/^https:\/\/www\.linkedin\.com\//);
  });

  it('says nothing when there is nothing', () => {
    expect(look('zebra', 8)).toEqual([]);
    expect(look('   ', 8)).toEqual([]);
    expect(look('?!', 8)).toEqual([]);
  });
});
