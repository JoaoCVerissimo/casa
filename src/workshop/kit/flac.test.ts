import { expect, it } from 'vitest';
import { lettered, renumbered } from './flac';

it('writes numbers down like letters', () => {
  // The same as UTF-8, as far as that goes.
  for (const n of [0, 1, 127, 128, 2047, 2048, 65535, 65536, 0x10ffff]) if (n < 0xd800 || n > 0xdfff) expect(lettered(n)).toEqual([...new TextEncoder().encode(String.fromCodePoint(n))]);
  // And that is where FLAC goes on.
  expect(lettered(0x1fffff)).toEqual([0xf7, 0xbf, 0xbf, 0xbf]);
  expect(lettered(0x200000)).toEqual([0xf8, 0x88, 0x80, 0x80, 0x80]);
  expect(lettered(0xfffffffff)).toEqual([0xfe, 0xbf, 0xbf, 0xbf, 0xbf, 0xbf, 0xbf]);
});

it('gives a frame its old number back, bit by bit', () => {
  // The first frame of the example in RFC 9639, with one sample of two channels in it.
  const frame = Uint8Array.from([0xff, 0xf8, 0x69, 0x18, 0x00, 0x00, 0xbf, 0x03, 0x58, 0xfd, 0x03, 0x12, 0x8b, 0xaa, 0x9a]);
  const other = renumbered(frame, 300);
  expect(other.length).toBe(frame.length + 1);
  expect([...renumbered(other, 0)]).toEqual([...frame]);
});
