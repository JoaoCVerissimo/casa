import { describe, expect, test } from 'vitest';
import { clock, kept, moment, wholes } from './moments';

describe('moments in a film', () => {
  test('are written the way a clock does it', () => {
    expect([0, 0.04, 9.999, 12.4, 12.45, 59.999, 60, 754.5, 3723.4].map(clock)).toEqual(['0:00.0', '0:00.04', '0:10.0', '0:12.4', '0:12.45', '1:00.0', '1:00.0', '12:34.5', '1:02:03.4']);
  });

  test('can be read again, however somebody writes them', () => {
    for (const [text, seconds] of [['90', 90], ['12,5', 12.5], ['.5', 0.5], ['1:30', 90], ['62:03', 3723], ['1:02:03.4', 3723.4], [' 0:12. ', 12]] as const) expect(moment(text), text).toBeCloseTo(seconds, 6);
    for (const seconds of [0, 0.07, 61.5, 4000.25]) expect(moment(clock(seconds))).toBeCloseTo(seconds, 6);
    for (const text of ['', 'now', '1:75', '1:75:00', '-3', '1:2:3:4', ':30']) expect(moment(text), text).toBeNull();
  });
});

describe('the part to keep', () => {
  test('stays inside of the film', () => {
    expect(kept([-3, 5], 10, 'from')).toEqual([0, 5]);
    expect(kept([2, 50], 10, 'to')).toEqual([2, 10]);
  });

  test('makes room when one end is pushed past the other', () => {
    expect(kept([7, 5], 10, 'from')).toEqual([7, 7.1]);
    expect(kept([7, 5], 10, 'to')).toEqual([4.9, 5]);
    expect(kept([12, 5], 10, 'from')).toEqual([9.9, 10]);
    expect(kept([3, -1], 10, 'to')).toEqual([0, 0.1]);
    // Shorter than that is only possible if all of it is.
    expect(kept([0.02, 0.05], 0.05, 'from')).toEqual([0, 0.05]);
  });
});

test('ffmpeg says where whole pictures are', () => {
  const log = `[Parsed_showinfo_0 @ 0x8a1c50] config in time_base: 1/25, frame_rate: 25/1
[Parsed_showinfo_0 @ 0x8a1c50] n:   0 pts:     25 pts_time:1       duration:      1 fmt:yuv420p
[Parsed_showinfo_0 @ 0x8a1c50] n:   1 pts:     85 pts_time:3.4     duration:      1 fmt:yuv420p
frame=    2 fps=0.0 q=-0.0 Lsize=N/A time=00:00:03.44`;
  expect(wholes(log, 20)).toEqual([21, 23.4]);
  expect(wholes('nothing at all', 0)).toEqual([]);
});
