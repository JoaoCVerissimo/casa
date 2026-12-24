import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brief, code, cost, Drums, FALL, GLYPHS, line, moved, PRICES, WIDE, WORDS } from './flaps';
import { FIRST } from './market/list';
import { parse } from './market/names';

const live = parse(readFileSync('src/finance/market/names.txt', 'utf8')).filter((e) => e.live);
const quote = (price: number, open = price) => ({ price, open, low: price, high: price });

describe('a line on the board', () => {
  it('says what something is, what it costs, and what it did in a day', () => {
    expect(line({ symbol: 'NASDAQ:AAPL', name: 'Apple' }, quote(343.09, 340))).toEqual({ text: 'AAPL APPLE        343.09+0.91%', way: 1 });
    expect(line({ symbol: 'FX:EURUSD', name: 'Euro in dollars' }, quote(1.0681, 1.07))).toEqual({ text: 'EUR  EURO         1.0681−0.18%', way: -1 });
    expect(line({ symbol: 'BITSTAMP:BTCUSD', name: 'Bitcoin' }, quote(60123.42, 60123.42))).toEqual({ text: 'BTC  BITCOIN    60,123.4 0.00%', way: 0 });
  });
  it('leaves the price out until somebody knows it, and says so if nobody does', () => {
    expect(line({ symbol: 'NASDAQ:AAPL', name: 'Apple' }).text.trimEnd()).toBe('AAPL APPLE');
    expect(line({ symbol: 'NASDAQ:AAPL', name: 'Apple' }, undefined, true).text.trimEnd()).toBe('AAPL APPLE             -');
  });
  it('is always just as long as there is room for, and all of it is on the drums', () => {
    const wide = WIDE.reduce((a, b) => a + b, 0);
    for (const it of [...live, ...FIRST])
      for (const q of [undefined, quote(0.000123, 2), quote(1.5, 1.4999), quote(9999.99, 1), quote(1_234_567, 1)]) {
        const { text } = line(it, q);
        expect(text, it.name).toHaveLength(wide);
        [...text].forEach((c, i) => expect(i < WIDE[0] + WIDE[1] ? WORDS : PRICES, `${it.name}: ${text}`).toContain(c));
      }
  });
  it('has a name for everything that has a live price', () => {
    for (const it of live) expect(brief(it.name, code(it.symbol)).length, it.name).toBeGreaterThan(1);
  });
});

it('finds the part of a name that matters', () => {
  const name = (text: string, letters = '') => brief(text, letters);
  expect(name('SPDR S&P 500')).toBe('S&P 500');
  expect(name('iShares Core S&P 500')).toBe('S&P 500');
  expect(name('Invesco QQQ, Nasdaq 100', 'QQQ')).toBe('NASDAQ 100');
  expect(name('iShares MSCI Japan')).toBe('MSCI JAPAN');
  expect(name('iShares MSCI South Korea')).toBe('SOUTH KOREA');
  expect(name('Bank of America')).toBe('BANK OF AM.');
  expect(name('Johnson & Johnson')).toBe('JOHNSON');
  expect(name('Tencent, in Hong Kong')).toBe('TENCENT');
  expect(name('Dell, class C', 'DELL')).toBe('CLASS C');
  expect(name('McDonald’s')).toBe('MCDONALDS');
  expect(name('Nestlé')).toBe('NESTLE');
  expect(name('AST SpaceMobile')).toBe('AST SPACEM.');
});

it('writes symbols as short as they are', () => {
  for (const [symbol, short] of [['NASDAQ:AAPL', 'AAPL'], ['NYSE:BRK.B', 'BRK.B'], ['FX:EURUSD', 'EUR'], ['FX:USDJPY', 'JPY'], ['OANDA:XAUUSD', 'XAU'], ['OANDA:WTICOUSD', 'WTI'], ['BINANCE:BNBUSDT', 'BNB'], ['BINANCE:TSMCUSDT.P', 'TSMC'], ['BINANCE:SAMSUNGUSDT.P', '']] as const) expect(code(symbol), symbol).toBe(short);
});

it('writes prices with as many decimals as there is room for', () => {
  expect([0.1234567, 1.5, 343.094, 9999.994, 12345.67, 104512.3].map((v) => cost(v))).toEqual(['0.1235', '1.50', '343.09', '9,999.99', '12,345.7', '104,512']);
  expect(cost(1.06814, true)).toBe('1.0681');
  expect(cost(149.234, true)).toBe('149.23');
});

it('writes changes with their sign, but not when there is none', () => {
  expect([0.01234, -0.01234, 0.1, 0.9994, 1.5, 0.00001, 0].map((v) => moved(v))).toEqual([['+1.23%', 1], ['−1.23%', -1], ['+10.0%', 1], ['+99.9%', 1], ['+150%', 1], ['0.00%', 0], ['0.00%', 0]]);
  for (let v = 0; v < 200; v += 0.00037) expect(moved(v)[0].length).toBeLessThanOrEqual(6);
});

describe('the drums', () => {
  const some = () => new Drums(2, [WORDS, WORDS, PRICES]);
  const run = (d: Drums, dt = 1 / 60) => {
    let t = 0;
    while (d.moving.size) {
      d.step(dt);
      if ((t += dt) > 20) throw new Error('They never stop.');
    }
    return t;
  };
  it('begin empty, and turn until they show what somebody has written', () => {
    const d = some();
    expect(d.moving.size).toBe(0);
    d.write(1, 'HI5');
    expect(d.moving.size).toBe(3);
    run(d);
    expect([0, 1, 2, 3, 4, 5].map((c) => d.letter(c)).join('')).toBe('   HI5');
    expect(d.says(1)).toBe('HI5');
  });
  it('only turn one way, so that the way back is a long one', () => {
    const d = some();
    d.write(0, 'A');
    expect(run(d)).toBeCloseTo(FALL, 1);
    d.write(0, 'B');
    expect(run(d)).toBeCloseTo(FALL, 1);
    d.write(0, 'A');
    expect(run(d)).toBeCloseTo(FALL * (WORDS.length - 1), 1);
  });
  it('wait for their turn', () => {
    const d = some();
    d.write(0, 'A', 0.5);
    d.step(0.4);
    expect(d.falls(0)).toBe(false);
    d.step(0.11);
    d.step(0.02);
    expect(d.falls(0)).toBe(true);
    expect(d.letter(0)).toBe(' ');
    expect(d.letter(0, 1)).toBe('A');
  });
  it('still arrive when somebody changes their mind on the way, however slow the computer is', () => {
    const d = some();
    d.write(0, 'ZZ9');
    for (let i = 0; i < 6; i++) d.step(0.05);
    d.write(0, 'B1−');
    run(d, 0.4);
    expect([0, 1, 2].map((c) => d.letter(c)).join('')).toBe('B1−');
    expect([...d.fallen]).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it('know nothing but what is printed on them', () => {
    const d = some();
    d.write(0, 'é?€');
    d.finish();
    expect([0, 1, 2].map((c) => d.letter(c)).join('')).toBe('   ');
    expect(GLYPHS.length).toBeLessThanOrEqual(48);
  });
});
