import { describe, expect, it } from 'vitest';
import { diary, each, THINGS, whole } from './things';

describe('two devices that have both changed something', () => {
  it('give the one a say that has changed anything, and otherwise the later one', () => {
    expect(whole('a', 'a', 'b', false)).toBe('b');
    expect(whole('a', 'b', 'a', false)).toBe('b');
    expect([whole('a', 'b', 'c', true), whole('a', 'b', 'c', false)]).toEqual(['b', 'c']);
    // Somebody opens the trunk on a device for the first time. What is in there counts, and what is not in there yet goes in.
    expect([whole(undefined, 'mine', 'theirs', false), whole(undefined, 'mine', undefined, false), whole(undefined, undefined, 'theirs', false)]).toEqual(['theirs', 'mine', 'theirs']);
  });

  it('keep what either of them has put in, and miss what either of them has thrown away', () => {
    expect(each()({ a: 1, b: 2, c: 3 }, { a: 1, c: 3, d: 4 }, { a: 1, b: 2, e: 5 }, false)).toEqual({ a: 1, d: 4, e: 5 });
  });

  const entry = (day: number, minutes = 30) => ({ at: `2026-12-${day}T19:00:00.000Z`, zone: 'whole', minutes, planned: 30, sets: {} });
  it('have one diary with the workouts of both', () => {
    const [a, b, c, d] = [entry(20), entry(21), entry(22), entry(23)];
    expect(diary([a, b], [a, b, d], [a, b, c], false)).toEqual([a, b, c, d]);
    // One has deleted something, and the other one has written something down.
    expect(diary([a, b], [b], [a, b, c], false)).toEqual([b, c]);
    expect(diary(undefined, [a], undefined, false)).toEqual([a]);
    expect(diary([a], undefined, [a, b], false)).toEqual([a, b]);
  });

  it('know how heavy the dumbbells were on either of them, and what somebody does instead', () => {
    const wish = (weights: object, swaps: object, minutes = 30) => ({ minutes, dumbbells: true, impact: true, swaps, weights });
    const rule = THINGS['gym:wish']!;
    const base = wish({ curl: 8 }, { plank: 'crunch' });
    const mine = wish({ curl: 8, 'floor-press': 14 }, { plank: 'crunch', squat: 'wall-sit' });
    const theirs = wish({ curl: 10, 'goblet-squat': 20 }, {}, 45);
    for (const newer of [true, false]) expect(rule(base, mine, theirs, newer)).toEqual(wish({ curl: 10, 'floor-press': 14, 'goblet-squat': 20 }, { squat: 'wall-sit' }, 45));
    // Nobody has taken any of it along before, and both have written something down.
    expect(rule(undefined, mine, theirs, false)).toEqual(wish({ curl: 10, 'floor-press': 14, 'goblet-squat': 20 }, { plank: 'crunch', squat: 'wall-sit' }, 45));
  });

  it('are in a book where somebody has read last, whichever device hears of it first', () => {
    const at = (letter: number, when: number) => ({ letter, of: 1000, when });
    const rule = THINGS['reading:places']!;
    const base = { all: { emma: at(10, 1), dracula: at(5, 1) }, open: 'emma' };
    const mine = { all: { emma: at(300, 9), dracula: at(5, 1) }, open: 'emma' };
    const theirs = { all: { emma: at(200, 8), dracula: at(70, 7), ulysses: at(1, 6) }, open: 'dracula' };
    for (const newer of [true, false]) expect(rule(base, mine, theirs, newer)).toEqual({ all: { emma: at(300, 9), dracula: at(70, 7), ulysses: at(1, 6) }, open: 'dracula' });
  });

  it('keep the better record, whoever has played last', () => {
    expect(THINGS['games:pinball']!({ best: 100 }, { best: 900 }, { best: 500 }, false)).toEqual({ best: 900 });
    const pool = (shots: number, best: number) => ({ balls: [], shots, best, over: false, strokes: [] });
    expect(THINGS['games:pool']!(pool(1, 30), pool(5, 25), pool(9, 28), false)).toEqual(pool(9, 25));
    expect(THINGS['games:pool']!(pool(1, 0), pool(5, 0), pool(9, 28), true)).toEqual(pool(5, 28));
    expect(THINGS['games:pool']!(undefined, pool(5, 0), pool(9, 0), true)).toEqual(pool(5, 0));
  });

  it('have a recipe the way somebody has written it last, and what one of them has thrown away can be taken back on both', () => {
    const it = (title: string, changed: number) => ({ title, changed });
    const rule = THINGS['kitchen:recipes']!;
    const base = { mine: { soup: it('Soup', 1), pie: it('Pie', 1) }, bin: {} };
    const mine = { mine: { soup: it('Soup with more garlic', 9) }, bin: { pie: { ...it('Pie', 1), thrown: 8 } } };
    const theirs = { mine: { soup: it('Soup without garlic', 5), pie: it('Pie', 1), cake: it('Cake', 6) }, bin: {} };
    for (const newer of [true, false]) expect(rule(base, mine, theirs, newer)).toEqual({ mine: { soup: it('Soup with more garlic', 9), cake: it('Cake', 6) }, bin: { pie: { ...it('Pie', 1), thrown: 8 } } });
  });

  it('have one shopping list, no matter who writes on it and who ticks something off', () => {
    const soup = { title: 'Soup', serves: 4, base: 4, lines: ['1 onion'] };
    const base = { recipes: { soup }, own: {}, ticked: {} };
    const mine = { recipes: { soup: { ...soup, serves: 6 } }, own: { a: { text: 'Candles', at: 1 } }, ticked: {} };
    const theirs = { recipes: { soup }, own: { b: { text: 'Matches', at: 2 } }, ticked: { onion: '1' } };
    expect(THINGS['kitchen:list']!(base, mine, theirs, false)).toEqual({ recipes: mine.recipes, own: { ...theirs.own, ...mine.own }, ticked: theirs.ticked });
  });

  it('never mix two games into one', () => {
    const chess = (side: number, ...moves: string[]) => ({ moves, side, level: 'casual' });
    expect(THINGS['games:chess']!(chess(1, 'e2e4'), chess(-1), chess(1, 'e2e4', 'e7e5'), true)).toEqual(chess(-1));
    const today = (day: string, ...moves: string[]) => ({ day, moves });
    expect(THINGS['games:patience-today']!(today('2026-12-24'), today('2026-12-25', 'a'), today('2026-12-26'), true)).toEqual(today('2026-12-26'));
  });

  it('come to the same, no matter which of them asks', () => {
    const base = { keys: { a: '1', b: '2' }, tables: { chess: 'a' } };
    const mine = { keys: { b: '2', c: '3' }, tables: { chess: 'c' } };
    const theirs = { keys: { a: '1', b: '2', d: '4' }, tables: { chess: 'a', pool: 'd' } };
    const rule = THINGS['games:together']!;
    const one = rule(base, mine, theirs, true);
    expect(one).toEqual({ keys: { b: '2', c: '3', d: '4' }, tables: { chess: 'c', pool: 'd' } });
    expect(rule(base, theirs, mine, false)).toEqual(one);
    // And once they have, nothing is left to do.
    for (const rule of Object.values(THINGS)) expect(JSON.stringify(rule(theirs, theirs, theirs, false))).toBe(JSON.stringify(theirs === undefined ? theirs : rule(theirs, theirs, theirs, true)));
  });
});

describe('the list of what goes into the trunk', () => {
  // Whoever has ticked "Remember it in this browser" was told that it stays in this browser.
  it('leaves a signature where it is', () => {
    expect(Object.keys(THINGS).filter((name) => /sign/.test(name))).toEqual([]);
  });
});
