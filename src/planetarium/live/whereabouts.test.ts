import { expect, test } from 'vitest';
import { land } from '../sky/coasts';
import { onLand, whereabouts } from './whereabouts';

const at = (lat: number, lon: number) => onLand({ lat, lon }, land);

test('knows land from water', () => {
  for (const [lat, lon] of [[39.5, -8.2], [51.5, -0.5], [0, 20], [-25, 135], [40, -100], [55, 100], [73, -41], [36, 138]] as const) expect([lat, lon, at(lat, lon)]).toEqual([lat, lon, true]);
  for (const [lat, lon] of [[38, -12], [0, -30], [0, 0], [30, -150], [-40, 80], [41.5, 51], [35, 18], [75, 0], [15, 88]] as const) expect([lat, lon, at(lat, lon)]).toEqual([lat, lon, false]);
});

test('Siberia goes on behind the edge of the map, and there is water north of it', () => {
  expect(at(67, 179)).toBe(true);
  expect(at(67, -178)).toBe(true);
  for (let lon = -180; lon <= 180; lon += 15) expect([lon, at(86, lon)]).toEqual([lon, false]);
  // Far from there, at the same height, there is Greenland's sea and not a strip of Russia.
  expect(at(68, 0)).toBe(false);
  expect(at(71.2, -5)).toBe(false);
});

test('the South Pole is on land, from wherever somebody comes', () => {
  for (let lon = -180; lon <= 180; lon += 15) expect([lon, at(-89, lon)]).toEqual([lon, true]);
  for (let lon = -180; lon <= 180; lon += 15) expect([lon, at(-58, lon)]).toEqual([lon, false]);
});

test('has a name for every part of the world', () => {
  expect(whereabouts({ lat: 39.5, lon: -8.2 }, land)).toBe('Portugal');
  expect(whereabouts({ lat: 38.5, lon: -11 }, land)).toBe('the Atlantic, off Portugal');
  expect(whereabouts({ lat: -80, lon: 30 }, land)).toBe('Antarctica');
  expect(whereabouts({ lat: 41.8, lon: 50.6 }, land)).toBe('the Caspian Sea');
  expect(whereabouts({ lat: 0, lon: -165 }, land)).toBe('the Pacific');
});
