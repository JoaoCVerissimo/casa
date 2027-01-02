import { describe, expect, it } from 'vitest';
import { DOORS, doorway, FLOORS, FURTHER, walk, WALL, wayTo } from './house';

describe('the way through the house', () => {
  it('leads through the library, except for what lies behind another room', () => {
    expect(walk('', 'gym')).toEqual(['', 'gym']);
    expect(walk('gym', '')).toEqual(['gym', '']);
    expect(walk('gym', 'music')).toEqual(['gym', '', 'music']);
    expect(walk('games', 'backroom')).toEqual(['games', 'backroom']);
    expect(walk('backroom', 'games')).toEqual(['backroom', 'games']);
    expect(walk('', 'backroom')).toEqual(['', 'games', 'backroom']);
    expect(walk('backroom', 'study')).toEqual(['backroom', 'games', '', 'study']);
    expect(walk('', '')).toEqual(['']);
    expect(walk('backroom', 'backroom')).toEqual(['backroom']);
  });

  it('knows from where somebody gets into each room', () => {
    expect(wayTo('')).toBeNull();
    for (const id of Object.keys(DOORS)) expect(wayTo(id), id).toMatchObject({ from: '', front: WALL.front });
    for (const [id, way] of Object.entries(FURTHER)) expect(wayTo(id), id).toEqual(way);
  });

  it('has every door on one of the floors, in the order they stand there', () => {
    expect(FLOORS.flat().sort()).toEqual(Object.keys(DOORS).sort());
    expect(FLOORS).toEqual([['reading', 'music', 'kitchen', 'finance', 'planetarium'], ['workshop', 'study', 'gym', 'games']]);
  });

  it('goes in from the south, a step in front of the door and one behind it', () => {
    for (const id of [...Object.keys(DOORS), ...Object.keys(FURTHER)]) {
      const { x, front, back } = wayTo(id)!;
      const [before, behind] = doorway(id);
      expect([before[0], behind[0]], id).toEqual([x, x]);
      expect(before[2], id).toBeGreaterThan(front);
      expect(behind[2], id).toBeLessThan(back);
    }
  });
});
