import { expect, test } from 'vitest';
import { bright, coin, compass, delay, far, lightYears, setOut, tint } from './words';

test('says how far something is in words that somebody can keep in mind', () => {
  expect([412_000, 1_519_700, 24_300_000, 779_000_000, 25_460_000_000].map(far)).toEqual(['412,000 km', '1.52 million km', '24.3 million km', '779 million km', '25.5 billion km']);
});

test('says how long a signal takes', () => {
  expect([1.28, 5.1, 89, 300, 5000, 84_900].map(delay)).toEqual(['1.3 seconds', '5 seconds', '89 seconds', '5 minutes', '83 minutes', '23 h 35 min']);
});

test('says which way', () => {
  expect([0, 44, 91, 181, 359, 225, -90].map(compass)).toEqual(['north', 'north-east', 'east', 'south', 'north', 'south-west', 'west']);
});

test('says how bright something is, and which colour it has', () => {
  // Venus, Sirius, Vega, the pole star, Alcor, Neptune.
  expect([-4.7, -1.46, 0.03, 1.98, 3.99, 7.8].map(bright)).toEqual(['Brighter than any star', 'One of the brightest', 'One of the brightest', 'Easy to see, even in a town', 'Takes a dark night', 'Only with a telescope']);
  // Spica, Vega, the sun, Aldebaran, Antares.
  expect([-0.23, 0, 0.65, 1.54, 1.83].map(tint)).toEqual(['Blue', 'White, and a bit blue', 'Yellow, like the sun', 'Red, or a deep orange', 'Red']);
});

test('says when the light of a star has set out, as well as anybody knows', () => {
  // Sirius, Vega, Regulus, Polaris, Deneb, Betelgeuse, and somebody who asks about the night Columbus was at sea.
  expect(setOut(8.6, 2026.98)).toBe('in 2018');
  expect(setOut(25, 2026.98)).toBe('in 2001');
  expect(setOut(79, 2026.98)).toBe('around 1948');
  expect(setOut(430, 2026.98)).toBe('around 1600');
  expect(setOut(1400, 2026.98)).toBe('about 1,400 years ago');
  expect(setOut(-500, 2026.98)).toBe('about 500 years ago');
  expect(setOut(800, 1640)).toBe('about 800 years ago');
  expect([lightYears(8.6), lightYears(430), lightYears(-500)]).toEqual(['8.6 light years', '430 light years', 'Roughly 500 light years']);
});

test('holds a coin next to it', () => {
  // The moon, Jupiter, Neptune.
  expect([1870, 45, 2.3].map(coin)).toEqual(['as large as a one euro coin 2.6 metres away', 'as large as a one euro coin 110 metres away', 'as large as a one euro coin 2.1 kilometres away']);
});
