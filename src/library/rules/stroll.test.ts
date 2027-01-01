import { describe, expect, it } from 'vitest';
import { browserOf, graphicsOf, linesOf, screenOf, seconds, strollOf, textOf, verdict, type Leg, type Machine } from './stroll';

const SIXTY = 1000 / 60;
const some = (n: number, ms: number) => Array<number>(n).fill(ms);
const way = (to: string, took: number[], waited = 0): Leg => ({ to, took, waited });

describe('a walk through the house', () => {
  it('without a hitch shows as many pictures as the screen can', () => {
    const it = strollOf({ legs: [way('', some(60, SIXTY)), way('gym', some(120, SIXTY))], beat: SIXTY })!;
    expect(it).toMatchObject({ rate: 60, screen: 60, all: 180, late: 0 });
    expect(verdict(it)).toBe('As smooth as this screen can be.');
  });

  it('counts the ones that come late, and knows where the worst one was', () => {
    const it = strollOf({ legs: [way('', [...some(30, SIXTY), 33.4]), way('gym', [...some(60, SIXTY), 210, 33.4]), way('rules', some(20, SIXTY))], beat: SIXTY })!;
    expect(it).toMatchObject({ all: 113, late: 3, to: 'gym' });
    expect(it.longest).toBeCloseTo(0.21);
    // 113 pictures in 2.11 seconds.
    expect(it.rate).toBe(54);
    expect(verdict(it)).toMatch(/hitch/);
  });

  it('is not perfect if every twentieth picture comes late, even if nobody has to wait for long', () => {
    const it = strollOf({ legs: [way('', [...some(500, SIXTY), ...some(25, 33.4)])], beat: SIXTY })!;
    expect(it.rate).toBe(57);
    expect(verdict(it)).toMatch(/hitch/);
  });

  it('does not blame anybody for a screen that is slow by itself', () => {
    // An iPhone that saves its battery.
    const saving = strollOf({ legs: [way('', some(90, 33.3))], beat: 33.3 })!;
    expect(saving).toMatchObject({ rate: 30, screen: 30, late: 0 });
    expect(verdict(saving)).toBe('As smooth as this screen can be.');
    // And a fast one has more to show.
    const fast = strollOf({ legs: [way('', some(90, SIXTY))], beat: 1000 / 120 })!;
    expect(fast).toMatchObject({ rate: 60, screen: 120, late: 90 });
    expect(verdict(fast)).toMatch(/^Smooth/);
  });

  it.each([[35, /every step/], [70, /photographs/]])('says so when every picture takes %i milliseconds', (ms, says) => {
    expect(verdict(strollOf({ legs: [way('', some(40, ms))], beat: SIXTY }))).toMatch(says);
  });

  it('never claims more than the screen can show, and copes with nothing at all', () => {
    expect(strollOf({ legs: [way('', some(30, 16))], beat: SIXTY })!.rate).toBe(60);
    // Nobody has measured the screen yet.
    expect(strollOf({ legs: [way('', some(30, SIXTY))], beat: 0 })!.screen).toBe(60);
    expect(strollOf({ legs: [], beat: SIXTY })).toBeNull();
    expect(strollOf({ legs: [way('', [])], beat: SIXTY })).toBeNull();
    expect(verdict(null)).toBe('There was nothing to count.');
    expect(verdict(null, true)).toMatch(/closes your eyes/);
  });
});

it.each([[16.7, 60], [17, 60], [16, 60], [8.3, 120], [8, 120], [33.3, 30], [6.94, 144], [11.1, 90], [25, 40]])('a picture every %f milliseconds are %i in a second', (beat, rate) => {
  expect(screenOf(beat)).toBe(rate);
});

it('writes seconds the way people say them', () => {
  expect([0.0834, 0.94, 0.96, 1.849, 12].map(seconds)).toEqual(['0.08 s', '0.94 s', '1.0 s', '1.8 s', '12.0 s']);
});

it.each([
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', 'Safari 26.1 on an iPhone'],
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1', 'Chrome 143 on an iPhone'],
  ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 'Chrome 143 on Android'],
  ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36', 'Samsung Internet 29 on Android'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', 'Edge 143 on Windows'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0', 'Firefox 146 on a Mac'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15', 'Safari 18.6 on a Mac'],
  ['Something/1.0', 'Some browser'],
])('knows what "%s" is', (agent, says) => {
  expect(browserOf(agent)).toBe(says);
});

it.each([
  ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'Apple M1'],
  ['Apple GPU', 'Apple GPU'],
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce RTX 3060'],
  ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x0000A7A1) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel Iris Xe Graphics'],
  ['ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)', 'Adreno 740'],
  ['Mali-G78', 'Mali-G78'],
])('%s is called %s', (name, short) => {
  expect(graphicsOf(name)).toBe(short);
});

describe('what somebody can tell me', () => {
  const phone: Machine = { open: 2.14, sent: 1_240_000, wide: 402, high: 714, dots: 3, drawn: 2, halved: false, graphics: 'Apple GPU', browser: 'Safari 26.1 on an iPhone' };
  const it_ = strollOf({ legs: [way('the library', some(60, SIXTY), 100), way('the gym', [...some(60, SIXTY), 210], 700)], beat: SIXTY })!;

  it('is all of it, in words', () => {
    expect(linesOf(phone, it_)).toEqual([
      ['Pictures a second', '55 of 60'],
      ['Too late', '1 of 121'],
      ['The longest wait', '0.21 s, on the way to the gym'],
      ['In front of doors', '0.80 s in all'],
      ['Open', 'after 2.1 s, and 1.2 MB had to be sent for it'],
      ['Window', '402 by 714, with 3 dots to a pixel, and 2 of them drawn'],
      ['Graphics', 'Apple GPU'],
      ['Browser', 'Safari 26.1 on an iPhone'],
    ]);
  });

  it('is still something if nobody has walked', () => {
    expect(linesOf(phone, null).map(([what]) => what)).toEqual(['Open', 'Window', 'Graphics', 'Browser']);
  });

  it('leaves out what a browser does not say, and says what was there already', () => {
    const says = (on: Partial<Machine>, what: string) => linesOf({ ...phone, ...on }, null).find(([it]) => it === what)?.[1];
    expect(says({ open: null }, 'Open')).toBeUndefined();
    expect(says({ sent: null }, 'Open')).toBe('after 2.1 s');
    expect(says({ sent: 0 }, 'Open')).toBe('after 2.1 s, and everything was still here from last time');
    expect(says({ sent: 640_400 }, 'Open')).toBe('after 2.1 s, and 640 KB had to be sent for it');
    expect(says({ dots: 1, drawn: 1 }, 'Window')).toBe('402 by 714, with 1 dot to a pixel');
    expect(says({ dots: 2.625, drawn: 2, halved: true }, 'Window')).toBe('402 by 714, with 2.63 dots to a pixel, and 2 of them drawn. On the way only half of them, to keep up');
  });

  it('can be sent to somebody as a message', () => {
    expect(textOf(linesOf(phone, it_).slice(0, 2), new Date(2026, 11, 31))).toBe('How the house runs, 31 December 2026\nPictures a second: 55 of 60\nToo late: 1 of 121');
  });
});
