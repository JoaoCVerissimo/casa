import { describe, expect, it } from 'vitest';
import { Drums, FALL } from './drums';

const WORDS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.&/-';
const PRICES = ' 0123456789.,+−%-';

describe('the drums', () => {
  const some = () => new Drums(2, 3, [WORDS, WORDS, PRICES]);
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
  });
});
