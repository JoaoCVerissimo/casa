import { describe, expect, it } from 'vitest';
import { GOLD, volumes } from '../src/library/shelf/volumes';
import { contrast } from './contrast';

describe('the volumes on the shelf', () => {
  it('have gold on them that can be read, on every leather', () => {
    for (const { title, colour } of volumes) expect(contrast(GOLD, colour), `${title}, on ${colour}`).toBeGreaterThan(4.5);
  });

  it('are all bound in a leather of their own', () => {
    expect(new Set(volumes.map((v) => v.colour)).size).toBe(volumes.length);
  });
});
