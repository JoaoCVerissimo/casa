import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { close, plainly } from '../../lib/search';
import { letters, parse, search, symbolic, where } from './names';

const all = parse(readFileSync(new URL('./names.txt', import.meta.url), 'utf8'));
const found = (text: string, most?: number) => search(all, text, most).map((n) => n.symbol);
const best = (text: string) => found(text, 1)[0];

describe('the list', () => {
  test('is as long as it should be, and nothing is in it twice', () => {
    expect(all.length).toBeGreaterThan(2000);
    expect(new Set(all.map((n) => n.symbol)).size).toBe(all.length);
  });

  test('has an exchange, a symbol and a name on every line', () => {
    for (const { symbol, name, live } of all) {
      expect(symbol).toMatch(/^[A-Z_]+:[A-Z0-9._]+$/);
      expect(name.trim(), symbol).not.toBe('');
      expect(name, symbol).not.toMatch(/^Q\d+$|,$|  /);
      expect(where(symbol), symbol).not.toBe('');
      if (live) expect(live, symbol).toMatch(/^[A-Z0-9]+(USDT|USDC)$/);
    }
  });

  test('does not take a coin or a barrel of oil for a share', () => {
    const live = (symbol: string) => all.find((n) => n.symbol === symbol)?.live;
    expect(live('NASDAQ:AAPL')).toBe('AAPLUSDT');
    expect(live('NYSE:BRK.B')).toBe('BRKBUSDT');
    expect(live('OANDA:WTICOUSD')).toBe('CLUSDT');
    // Colgate, Agilent, Hyatt and MetLife share their letters with those.
    for (const symbol of ['NYSE:CL', 'NYSE:A', 'NYSE:H', 'NYSE:MET']) expect([symbol, live(symbol)]).toEqual([symbol, undefined]);
  });

  test('has everything by hand in it, in the same order', () => {
    const own = readFileSync(new URL('../../../scripts/names.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[0]);
    expect(all.slice(0, own.length).map((n) => n.symbol)).toEqual(own);
  });
});

describe('looking for something', () => {
  test('by its name', () => {
    expect(best('Apple')).toBe('NASDAQ:AAPL');
    expect(best('nvidia')).toBe('NASDAQ:NVDA');
    expect(best('EDP')).toBe('EURONEXT:EDP');
    expect(best('jeronimo')).toBe('EURONEXT:JMT');
    expect(best('Nestlé')).toBe('SIX:NESN');
    expect(best('nestle')).toBe('SIX:NESN');
    expect(best('l’oreal')).toBe('EURONEXT:OR');
    expect(best('loreal')).toBe('EURONEXT:OR');
    expect(best('mcdonalds')).toBe('NYSE:MCD');
    expect(best('s&p 500')).toBe('FOREXCOM:SPXUSD');
    expect(best('dax')).toBe('INDEX:DEU40');
    expect(best('psi')).toBe('EURONEXT:PSI20');
  });

  test('by what it is called on the exchange', () => {
    expect(best('V')).toBe('NYSE:V');
    expect(best('brk.b')).toBe('NYSE:BRK.B');
    expect(best('NASDAQ:MSFT')).toBe('NASDAQ:MSFT');
    expect(best('spy')).toBe('AMEX:SPY');
    expect(best('vwce')).toBe('XETR:VWCE');
  });

  test('by what everybody else calls it', () => {
    expect(best('google')).toBe('NASDAQ:GOOGL');
    expect(best('facebook')).toBe('NASDAQ:META');
    expect(best('pingo doce')).toBe('EURONEXT:JMT');
    expect(best('starlink')).toBe('NASDAQ:SPCX');
    expect(best('btc')).toBe('BITSTAMP:BTCUSD');
    expect(best('sp500')).toBe('FOREXCOM:SPXUSD');
    expect(best('s&p500')).toBe('FOREXCOM:SPXUSD');
  });

  test('by what it is made of, and by where it is from', () => {
    expect(best('gold')).toBe('OANDA:XAUUSD');
    expect(found('oil', 2)).toEqual(['OANDA:BCOUSD', 'OANDA:WTICOUSD']);
    expect(best('nasdaq')).toBe('FOREXCOM:NSXUSD');
    expect(found('portugal', 30)).toEqual(expect.arrayContaining(['EURONEXT:PSI20', 'EURONEXT:EDP', 'EURONEXT:GALP', 'EURONEXT:JMT', 'EURONEXT:BCP']));
  });

  test('by a few words in any order', () => {
    expect(best('world vanguard all')).toBe('XETR:VWCE');
    expect(found('iberdrola madrid')).toEqual([]);
    expect(best('500 vanguard')).toMatch(/^(AMEX:VOO|XETR:|EURONEXT:)/);
  });

  test('mistyped', () => {
    expect(best('volkswagon')).toBe('XETR:VOW3');
    expect(best('mircosoft')).toBe('NASDAQ:MSFT');
    expect(best('microsft')).toBe('NASDAQ:MSFT');
  });

  test('that is not there', () => {
    expect(found('')).toEqual([]);
    expect(found('  …  ')).toEqual([]);
    expect(found('qqqqqqqq')).toEqual([]);
  });

  test('never gives more than it was asked for', () => {
    expect(found('a').length).toBe(8);
    expect(found('bank', 5).length).toBe(5);
  });

  test('is quick enough to do on every key', () => {
    const from = performance.now();
    for (const text of ['m', 'mi', 'mic', 'micr', 'micro', 'micros', 'microso', 'microsof', 'microsoft', 'microsoftt']) search(all, text);
    expect((performance.now() - from) / 10).toBeLessThan(12);
  });
});

test('one letter off', () => {
  for (const [a, b] of [['phillips', 'philips'], ['mircosoft', 'microsoft'], ['teslo', 'tesla'], ['tesl', 'tesla'], ['tesla', 'tesla']] as const) expect([a, b, close(a, b), close(b, a)]).toEqual([a, b, true, true]);
  for (const [a, b] of [['apple', 'amber'], ['ford', 'fold s'], ['abcde', 'abdce f']] as const) expect(close(a, b)).toBe(false);
});

test('plain letters', () => {
  expect(plainly('Jerónimo Martins')).toBe('jeronimo martins');
  expect(plainly('Société Générale')).toBe('societe generale');
  expect(plainly('Euro in złoty')).toBe('euro in zloty');
  expect(plainly('AT&T')).toBe('at t');
});

test('where something is', () => {
  expect(where('NASDAQ:AAPL')).toBe('Nasdaq');
  expect(where('EURONEXT:EDP')).toBe('Euronext');
  expect(where('EURONEXT:PSI20')).toBe('index');
  expect(where('BINANCE:SAMSUNGUSDT.P')).toBe('contract');
  expect(where('BINANCE:BNBUSDT')).toBe('coin');
  expect(where('EDP')).toBe('');
  expect(letters('OMXCOP:NOVO_B')).toBe('NOVO B');
  expect(letters('BINANCE:SAMSUNGUSDT.P')).toBe('SAMSUNG');
});

test('something to ask others about', () => {
  expect(symbolic('edp')).toBe('EDP');
  expect(symbolic(' nyse:brk.b ')).toBe('NYSE:BRK.B');
  for (const text of ['', 'two words', 'a'.repeat(30), '<script>', 'https://x']) expect(symbolic(text)).toBeNull();
});
