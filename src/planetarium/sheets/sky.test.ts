import { describe, expect, test } from 'vitest';
import { figures } from '../sky/catalogue';
import { LISBON, wayTo } from '../sky/heaven';
import { night } from '../sky/tonight';
import { called, month } from './card';
import { darkness, span } from './sky';

const at = (when: string) => Date.parse(`${when}Z`);
const clock = (ms: number) => new Date(Math.round(ms / 60_000) * 60_000).toISOString().slice(11, 16);
const TROMSO = { lat: 69.65, lon: 18.96 };
const POLE = { lat: 90, lon: 0 };
const PARIS = { lat: 48.8566, lon: 2.3522 };

describe('how dark a night gets', () => {
  const says = (when: string, ground = LISBON) => darkness(night(at(when), ground), clock);
  test('in Lisbon, it always does', () => {
    expect(says('2026-12-24T01:00')).toMatch(/^It is really dark from 18:5\d until 06:1\d\.$/);
    expect(says('2026-06-21T23:00')).toMatch(/^It is really dark from 22:\d\d until 03:\d\d\.$/);
  });
  test('further up, it does not in summer', () => expect(says('2026-06-21T23:00', PARIS)).toBe('In this night, it does not get really dark.'));
  test('beyond the polar circle, the sun stays up, or down', () => {
    expect(says('2026-06-21T23:00', TROMSO)).toBe('On this day, the sun does not go down here.');
    expect(says('2026-12-21T23:00', TROMSO)).toMatch(/^On this day, the sun does not come up here\. It is really dark from \d\d:\d\d until \d\d:\d\d\.$/);
    expect(says('2026-12-21T23:00', POLE)).toBe('On this day, the sun does not come up here, and it is dark all the time.');
  });
});

test('says when there is something to see', () => {
  const [from, to] = [at('2026-12-24T18:00'), at('2026-12-25T05:30')];
  expect(span({ from, to, dusk: true, dawn: true }, clock)).toBe('All night');
  expect(span({ from, to, dusk: true, dawn: false }, clock)).toBe('Until 05:30');
  expect(span({ from, to, dusk: false, dawn: true }, clock)).toBe('From 18:00');
  expect(span({ from, to, dusk: false, dawn: false }, clock)).toBe('18:00 – 05:30');
});

test('says when something is best seen', () => {
  // Right ascension and declination, in degrees.
  expect(month(wayTo(88.8, 7.4)), 'Betelgeuse').toBe('January');
  expect(month(wayTo(279.2, 38.8)), 'Vega').toBe('July');
  expect(month(wayTo(213.9, 19.2)), 'Arcturus').toBe('May');
  expect(month(wayTo(344.4, -29.6)), 'Fomalhaut').toBe('October');
});

test('calls the figures by both of their names, unless there is only one', () => {
  const by = (latin: string) => called(figures.find((f) => f.latin === latin)!);
  expect(by('Cygnus')).toBe('Cygnus, the Swan');
  expect(by('Orion')).toBe('Orion');
  expect(by('Mensa')).toBe('Mensa, Table Mountain');
});
