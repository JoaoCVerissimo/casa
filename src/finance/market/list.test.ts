import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST, List, MOST, ROWS } from './list';
import { parse } from './names';

/** What a browser remembers. */
let drawer: Map<string, string>;
beforeEach(() => {
  drawer = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => drawer.get(k) ?? null, setItem: (k: string, v: string) => void drawer.set(k, v) });
});
const symbols = (list: List) => list.all.map((n) => n.symbol);
const edp = { symbol: 'EURONEXT:EDP', name: 'EDP' };
const intel = { symbol: 'NASDAQ:INTC', name: 'Intel', live: 'INTCUSDT' };

describe('the list', () => {
  it('begins with things that exist, and all of them have a live price', () => {
    const all = parse(readFileSync(new URL('./names.txt', import.meta.url), 'utf8'));
    expect(FIRST).toHaveLength(ROWS);
    for (const it of FIRST) expect(all.find((n) => n.symbol === it.symbol)).toMatchObject(it);
    expect(symbols(new List())).toEqual(FIRST.map((n) => n.symbol));
  });

  it('puts the newest on top, and remembers it', () => {
    const list = new List();
    let heard = 0;
    list.hear(() => heard++);
    list.add(intel);
    list.add(edp);
    expect(symbols(new List()).slice(0, 3)).toEqual([edp.symbol, intel.symbol, FIRST[0]!.symbol]);
    // Once more does not make two of them.
    list.add(intel);
    expect(symbols(new List()).slice(0, 3)).toEqual([intel.symbol, edp.symbol, FIRST[0]!.symbol]);
    expect(list.all).toHaveLength(FIRST.length + 2);
    list.remove(intel.symbol);
    expect(new List().has(intel.symbol)).toBe(false);
    expect(heard).toBe(4);
    list.reset();
    expect(symbols(new List())).toEqual(FIRST.map((n) => n.symbol));
  });

  it('can be empty', () => {
    const list = new List();
    for (const { symbol } of FIRST) list.remove(symbol);
    expect(new List().all).toEqual([]);
  });

  it('only hangs up what has a live price', () => {
    const list = new List();
    list.add(edp);
    list.add(intel);
    expect(list.wall.map((n) => n.symbol)).toEqual([intel.symbol, ...FIRST.slice(0, ROWS - 1).map((n) => n.symbol)]);
  });

  it('does not grow forever', () => {
    const list = new List();
    for (let i = 0; i < MOST * 2; i++) list.add({ symbol: `NYSE:X${i}`, name: `Number ${i}` });
    expect(list.all).toHaveLength(MOST);
    expect(list.all[0]!.symbol).toBe(`NYSE:X${MOST * 2 - 1}`);
  });

  it('survives whatever somebody has written into the drawer', () => {
    for (const text of ['{"all":"yes"}', '{"all":[1,null,{"symbol":3},{"symbol":"NYSE:V","name":"Visa"}]}', '{', '[]']) {
      drawer.set('finance:list', text);
      expect(Array.isArray(new List().all)).toBe(true);
    }
    drawer.set('finance:list', '{"all":[1,{"symbol":"NYSE:V","name":"Visa"}]}');
    expect(symbols(new List())).toEqual(['NYSE:V']);
  });
});
