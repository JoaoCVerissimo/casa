import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { figures, linked, unpacked } from './catalogue';
import { wayTo } from './heaven';
import { figureStories, namedBy, starStories } from './stories';
import { planets, shapeAt, shapes, Things } from './things';

const file = readFileSync(new URL('./stars.bin', import.meta.url));
const stars = unpacked(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const sky = new Things(stars);

describe('the stars', () => {
  test('come with the brightest one first', () => {
    expect(stars).toHaveLength(5044);
    expect(stars.slice(0, 5).map((s) => s.name)).toEqual(['Sirius', 'Canopus', 'Arcturus', 'Rigil Kentaurus', 'Vega']);
    for (let i = 1; i < stars.length; i++) expect(stars[i]!.mag).toBeGreaterThanOrEqual(stars[i - 1]!.mag);
  });
  test('have a distance, if they have a name and anybody knows it', () => {
    const far = (name: string) => stars.find((s) => s.name === name)!.far;
    expect([far('Sirius'), far('Vega'), far('Polaris')]).toEqual([8.6, 25, 430]);
    // Nobody is sure about this one.
    expect(far('Betelgeuse')).toBeLessThan(0);
    expect(stars.filter((s) => s.name && !s.far).length).toBeLessThan(12);
  });
  test('do not share a name with any other', () => {
    const names = stars.flatMap((s) => s.name ?? []);
    expect(new Set(names).size).toBe(names.length);
  });
});

test('the lines of a figure lead from star to star', () => {
  const way = (name: string) => stars.find((s) => s.name === name)!.way;
  const leads = (from: string, to: string) => linked(way(from)).some((it) => it.reduce((sum, v, i) => sum + v * way(to)[i]!, 0) > 0.99999);
  expect(linked(way('Betelgeuse'))).toHaveLength(4);
  expect(leads('Betelgeuse', 'Bellatrix')).toBe(true);
  expect(leads('Castor', 'Pollux')).toBe(true);
  expect(leads('Castor', 'Betelgeuse')).toBe(false);
  // Nothing begins at a star that is in no figure.
  expect(linked([0.36, 0.48, 0.8])).toEqual([]);
});

test('everything has an address of its own', () => {
  const all = [...planets, ...shapes, ...sky.lights].map((it) => it.id);
  expect(new Set(all).size).toBe(all.length);
  for (const id of all) expect(id).toMatch(/^[a-z0-9-]+$/);
  for (const id of ['jupiter', 'betelgeuse', 'ursa-major', 'bootes', 'star-5000']) expect(sky.at(id)?.id).toBe(id);
});

describe('stories', () => {
  test('are about something that is up there', () => {
    const names = new Set(stars.map((s) => s.name));
    for (const name of Object.keys(starStories)) expect(names, name).toContain(name);
    const latin = new Set(figures.map((f) => f.latin));
    for (const name of Object.keys(figureStories)) expect(latin, name).toContain(name);
  });
  test('say who has put a figure there', () => {
    // Ptolemy had 48. One of them was a ship, which is three figures now, and another one is a snake in two pieces.
    expect(figures.filter((f) => /Ptolemy/.test(namedBy(f.latin)))).toHaveLength(48);
  });
});

describe('looking for something', () => {
  const first = (text: string) => sky.find(text)[0]?.id;
  test('finds it by its name, and by what else people call it', () => {
    expect(first('jupiter')).toBe('jupiter');
    expect(first('Big Dipper')).toBe('ursa-major');
    expect(first('great bear')).toBe('ursa-major');
    expect(first('pleiades')).toBe('alcyone');
    expect(first('north star')).toBe('polaris');
    expect(first('bootes')).toBe('bootes');
  });
  test('finds it in Portuguese', () => {
    expect(['lua', 'vénus', 'saturno', 'cruzeiro do sul', 'touro', 'gémeos'].map(first)).toEqual(['moon', 'venus', 'saturn', 'crux', 'taurus', 'gemini']);
  });
  test('finds it for somebody who cannot spell it', () => {
    expect(first('betelguese')).toBe('betelgeuse');
    expect(first('casiopeia')).toBe('cassiopeia');
    expect(sky.find('zzzz')).toEqual([]);
  });
});

test('between the stars, there is always a figure', () => {
  const at = (ra: number, dec: number) => shapeAt(wayTo(ra, dec)).name;
  expect(at(83, -1)).toBe('Orion');
  expect(at(217, 30)).toBe('Boötes');
  expect(at(280, -41)).toBe('Corona Austrina');
  // The two ends of the Serpent.
  expect(at(236, 10)).toBe('Serpens Caput');
  expect(at(280, 0)).toBe('Serpens Cauda');
  for (const { lines, latin } of figures) expect(lines.length, latin).toBeGreaterThan(0);
  const found = new Set<string>();
  for (let ra = 0; ra < 360; ra += 2) for (let dec = -89; dec < 90; dec += 2) found.add(shapeAt(wayTo(ra, dec)).name);
  expect(found.size).toBe(shapes.length);
});

test('the brightest star of a figure', () => {
  const best = (latin: string) => sky.best(figures.find((f) => f.latin === latin)!)?.name;
  expect(['Orion', 'Boötes', 'Lyra', 'Taurus', 'Ursa Major'].map(best)).toEqual(['Rigel', 'Arcturus', 'Vega', 'Aldebaran', 'Alioth']);
});
