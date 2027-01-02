import { describe, expect, it } from 'vitest';
import { understood } from './wire';

describe('what comes through the wire', () => {
  it('is a key that goes down, and how hard', () => expect(understood([0x90, 60, 127])).toEqual({ key: 60, strength: 1 }));
  it('can come on any channel', () => expect(understood([0x95, 72, 0x40])).toMatchObject({ key: 72 }));
  it('is a key that comes up, in both ways there are to say so', () => {
    expect(understood([0x80, 60, 64])).toEqual({ key: 60, strength: 0 });
    expect(understood([0x90, 60, 0])).toEqual({ key: 60, strength: 0 });
  });
  it('is the pedal on the right, and none of the other ones', () => {
    expect(understood([0xb0, 64, 127])).toEqual({ foot: true });
    expect(understood([0xb0, 64, 10])).toEqual({ foot: false });
    expect(understood([0xb0, 67, 127])).toBeNull();
  });
  it('is nothing for us if it is the clock, or a key that no piano has', () => {
    expect(understood([0xf8])).toBeNull();
    expect(understood([0x90, 5, 90])).toBeNull();
  });
});
