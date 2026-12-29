import { describe, expect, it } from 'vitest';
import { FILM, resumed } from './film';

describe('the film in the vault', () => {
  it('goes on where somebody has stopped', () => {
    expect(resumed(754.8)).toBe(754);
  });

  it('starts at the beginning for whoever has only just begun, or has seen it all', () => {
    for (const at of [0, 3, 14.9, FILM.seconds - 10, FILM.seconds, FILM.seconds + 100]) expect(resumed(at), String(at)).toBe(0);
  });

  it('starts at the beginning if what was written down makes no sense', () => {
    for (const at of [-20, Number.NaN, Infinity]) expect(resumed(at), String(at)).toBe(0);
  });
});
