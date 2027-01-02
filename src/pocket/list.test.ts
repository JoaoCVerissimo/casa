import { describe, expect, it } from 'vitest';
import { answered, bundleOf, pageOf, piece, wanted, wayOf, weight, type List } from './list';

const part = (at: string, bytes = 10) => ({ at, bytes });
const list: List = {
  version: 'one',
  base: '/',
  pages: ['/', '/404.html', '/gym/', '/study/tv/', '/licences.txt'].map((at) => part(at)),
  parts: { house: [part('/_astro/a.js', 5), part('/_astro/b.css', 7)], engines: [part('/_astro/large.wasm', 100)], records: [part('/_astro/song.mp3', 1000)], words: [part('/_astro/words-en-000-x.json', 30)] },
  moved: { '/tv/': '/study/tv/' },
};

describe('what comes along', () => {
  it.each([
    ['_astro/three.js', 200_000, 'house'], ['_astro/small.wasm', 400_000, 'house'], ['_astro/ffmpeg.wasm', 10_000_000, 'engines'], ['_astro/song.mp3', 900_000, 'records'], ['_astro/words-pt-012-CxY_1.json', 30_000, 'words'], ['_astro/tesseract-core-simd-lstm-B1x.wasm', 1_100_000, 'engines'], ['_astro/eng.traineddata-C2y.gz', 2_950_000, 'engines'], ['gym/index.html', 18_000, 'house'],
    // A picture may be as large as it likes, that does not make an engine out of it.
    ['_astro/wall.webp', 5_000_000, 'house'],
    ['share/gym.jpg', 90_000, null], ['app/door-512.png', 14_000, null], ['app/gym.jpg', 100_000, null], ['favicon.ico', 5000, null], ['favicon.svg', 300, 'house'],
    // Safari wants this one with every page, and waits for it.
    ['app/house.webmanifest', 900, 'house'],
  ] as const)('%s (%i bytes) belongs to: %s', (file, bytes, to) => expect(bundleOf(file, bytes)).toBe(to));

  it('is always the house, and only what somebody has chosen on top of it', () => {
    expect(weight(wanted(list, []))).toBe(12);
    expect(weight(wanted(list, ['records']))).toBe(1012);
    // Once is enough, no matter who asks how often.
    expect(wanted(list, ['house', 'engines', 'engines']).map((p) => p.at)).toEqual(['/_astro/a.js', '/_astro/b.css', '/_astro/large.wasm']);
  });
});

describe('whoever asks for something', () => {
  const way = (url: string, mode = 'cors', method = 'GET', base = '/') => wayOf({ method, mode, url }, { base }, 'https://house.test');
  it('goes to a page, or needs a part of one', () => {
    expect(way('https://house.test/gym/', 'navigate')).toBe('page');
    expect(way('https://house.test/_astro/a.js', 'no-cors')).toBe('part');
    expect(way('https://house.test/_astro/song.mp3?x=1')).toBe('part');
  });
  it('gets the newest list of what can be found in here, like a page', () => {
    expect(way('https://house.test/everything.json')).toBe('page');
    expect(way('https://house.test/casa/everything.json', 'cors', 'GET', '/casa/')).toBe('page');
    expect(way('https://house.test/_astro/words-en-000-x.json')).toBe('part');
  });
  it('is left alone, if it is none of our business', () => {
    expect(way('https://elsewhere.test/a.js')).toBeNull();
    expect(way('https://house.test/api/game', 'navigate')).toBeNull();
    expect(way('https://house.test/_astro/a.js', 'cors', 'POST')).toBeNull();
    expect(way('https://house.test/other/a.js', 'cors', 'GET', '/casa/')).toBeNull();
    // Somebody who wants to know what the page looks like now does not want to hear what it looked like once.
    expect(way('https://house.test/gym/')).toBeNull();
  });
  it('gets the page they mean', () => {
    expect(pageOf('/gym/', list)).toBe('/gym/');
    expect(pageOf('/gym', list)).toBe('/gym/');
    expect(pageOf('/tv/', list)).toBe('/study/tv/');
    expect(pageOf('/licences.txt', list)).toBe('/licences.txt');
    expect(pageOf('/attic/', list)).toBe('/404.html');
    expect(pageOf('/casa/attic/', { ...list, base: '/casa/' })).toBe('/casa/404.html');
  });
});

describe('an answer', () => {
  it.each([
    ['a page', { type: 'basic', status: 200 }, true], ['that there is no such page', { type: 'basic', status: 404 }, true],
    // Where an old address leads is for the browser to follow, and it does not show anybody the number.
    ['that it has moved', { type: 'opaqueredirect', status: 0 }, true],
    ['that the server is in trouble', { type: 'basic', status: 503 }, false],
    // What Firefox hands over when there is nobody. Everybody else hands over nothing.
    ['that there is nobody', { type: 'error', status: 0 }, false], ['nothing', undefined, false],
  ] as const)('%s', (_, it, is) => expect(answered(it)).toBe(is));
});

describe('a piece of a file', () => {
  it.each([
    [null, null], ['bytes=0-', [0, 999]], ['bytes=100-199', [100, 199]], ['bytes=900-5000', [900, 999]], ['bytes=-100', [900, 999]], ['bytes=-5000', [0, 999]], ['bytes=999-999', [999, 999]],
    ['bytes=1000-', false], ['bytes=200-100', false],
    // Two pieces at once, or something else entirely: whoever gets all of it has what they need.
    ['bytes=0-1,5-6', null], ['bytes=-', null], ['lines=1-2', null],
  ] as const)('%s of a thousand bytes is %o', (range, is) => expect(piece(range, 1000)).toEqual(is));
});
