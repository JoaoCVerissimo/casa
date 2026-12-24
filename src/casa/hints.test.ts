import { describe, expect, it } from 'vitest';
import { Hints } from './hints';

/** Lets somebody stand around, second by second, and says what moved when. */
function stand(hints: Hints, from: number, to: number): void {
  for (let s = from; s <= to; s++) hints.tick(s);
}

describe('the hints', () => {
  const start = (ids: string[], seen: (id: string) => boolean = () => true) => {
    const said: string[] = [];
    return { said, hints: new Hints(ids, seen, (id, on) => said.push(`${id} ${on ? 'on' : 'off'}`)) };
  };

  it('leaves whoever is busy alone', () => {
    const { said, hints } = start(['a', 'b']);
    for (let i = 0; i < 100; i++) hints.tick(i % 8);
    expect(said).toEqual([]);
  });

  it('shows everything once, one after the other, and then never again', () => {
    const { said, hints } = start(['a', 'b', 'c']);
    stand(hints, 0, 400);
    expect(said).toEqual(['a on', 'a off', 'b on', 'b off', 'c on', 'c off']);
    expect(hints.over).toBe(true);
  });

  it('stops at once when somebody moves, and goes on with the next one later', () => {
    const { said, hints } = start(['a', 'b']);
    stand(hints, 0, 9);
    expect(said).toEqual(['a on']);
    hints.tick(0);
    expect(said).toEqual(['a on', 'a off']);
    stand(hints, 1, 9);
    expect(said.at(-1)).toBe('b on');
  });

  it('skips what cannot be seen, until it can', () => {
    let wide = false;
    const { said, hints } = start(['far', 'near'], (id) => wide || id === 'near');
    stand(hints, 0, 60);
    expect(said).toEqual(['near on', 'near off']);
    wide = true;
    stand(hints, 61, 90);
    expect(said.slice(2)).toEqual(['far on', 'far off']);
  });

  it('is over once somebody has gone somewhere', () => {
    const { said, hints } = start(['a', 'b']);
    stand(hints, 0, 9);
    hints.enough();
    stand(hints, 10, 100);
    expect(said).toEqual(['a on', 'a off']);
  });
});
