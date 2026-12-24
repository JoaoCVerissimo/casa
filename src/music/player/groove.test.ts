import { describe, expect, it } from 'vitest';
import { ARM, cut, DISC, FAR, GAP, LEAD, nearest, needleAt, PLATTER, PIVOT, radiusAt, reachOf, REST, secondsAt, swingAt, trackAt } from './groove.ts';

/** Sides like the ones somebody may bring along: one song, one very long one, and a whole album. */
const sides = { song: cut([215], 45), long: cut([2400], 33), album: cut([180, 240, 200, 305, 150, 220], 33), blink: cut([4], 33) };

describe('the groove', () => {
  it('goes from the edge to the label, and never back', () => {
    for (const [name, side] of Object.entries(sides)) {
      let before = Infinity;
      for (let s = -LEAD; s < side.out + 5; s += 0.37) {
        const r = radiusAt(side, s);
        expect(r, name).toBeLessThanOrEqual(before);
        expect(r, name).toBeLessThanOrEqual(DISC.lead);
        expect(r, name).toBeGreaterThanOrEqual(DISC.locked - 1e-9);
        before = r;
      }
      expect(radiusAt(side, side.end), name).toBeGreaterThanOrEqual(DISC.last - 1e-9);
      expect(radiusAt(side, side.out), name).toBeCloseTo(DISC.locked, 9);
    }
  });

  it('has a place for every second, and a second for every place', () => {
    for (const side of Object.values(sides)) for (let s = -LEAD; s < side.out; s += 1.3) expect(secondsAt(side, radiusAt(side, s))).toBeCloseTo(s, 6);
  });

  it('is quiet between two pieces, and nowhere else', () => {
    const { tracks } = sides.album;
    expect(tracks).toHaveLength(6);
    tracks.forEach(({ from, to }, i) => {
      if (i) expect(from - tracks[i - 1]!.to).toBeCloseTo(GAP, 9);
      expect(trackAt(sides.album, (from + to) / 2)).toBe(i);
    });
    expect(trackAt(sides.album, tracks[0]!.to + GAP / 2)).toBe(-1);
    // Whoever asks in between hears about the next one. After the last there is only that.
    expect(nearest(sides.album, tracks[0]!.to + GAP / 2)).toBe(1);
    expect(nearest(sides.album, 1e6)).toBe(5);
    expect(nearest(sides.album, -LEAD)).toBe(0);
  });
});

describe('the arm', () => {
  it('knows how far to swing for every groove', () => {
    for (let r = DISC.label; r <= DISC.edge; r += 0.001) {
      const swing = swingAt(r);
      expect(reachOf(swing)).toBeCloseTo(r, 9);
      const [x, z] = needleAt(swing);
      expect(Math.hypot(x - PLATTER.x, z - PLATTER.z)).toBeCloseTo(r, 9);
      expect(Math.hypot(x - PIVOT.x, z - PIVOT.z)).toBeCloseTo(ARM, 9);
    }
  });

  it('rests next to the record, and never reaches the label', () => {
    expect(reachOf(REST)).toBeGreaterThan(PLATTER.r);
    expect(reachOf(FAR)).toBeGreaterThan(DISC.label);
    expect(FAR).toBeGreaterThan(swingAt(DISC.locked));
  });
});
