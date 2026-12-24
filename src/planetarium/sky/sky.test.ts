import { describe, expect, it } from 'vitest';
import { LISBON, moonAt, skyIn, turnedBack, turnedBy, wanderers, wayTo } from './heaven';

const deg = 180 / Math.PI;
/** How high something is, and where on the horizon, from the north by the east. In degrees. */
const looks = ([x, y, z]: readonly number[]) => ({ high: Math.asin(y!) * deg, from: (Math.atan2(x!, -z!) * deg + 360) % 360 });

describe('the sky over the room', () => {
  const at = Date.UTC(2026, 11, 24, 22);
  it('keeps the pole star where it belongs, all night long', () => {
    for (let h = 0; h < 24; h += 3) {
      const { high, from } = looks(turnedBy(skyIn(at + h * 3_600_000, LISBON), wayTo(37.95, 89.26)));
      expect(high).toBeGreaterThan(38.7223 - 0.8);
      expect(high).toBeLessThan(38.7223 + 0.8);
      expect(Math.min(from, 360 - from)).toBeLessThan(1.1);
    }
  });
  it('turns around it once in a little less than a day', () => {
    const vega = wayTo(279.23, 38.78);
    const [first, next] = [0, 23.93447 * 3_600_000].map((later) => looks(turnedBy(skyIn(at + later, LISBON), vega)));
    expect(next!.high).toBeCloseTo(first!.high, 1);
    expect(next!.from).toBeCloseTo(first!.from, 1);
  });
  it('goes there and back again', () => {
    const m = skyIn(at, LISBON);
    const way = wayTo(101.29, -16.72);
    turnedBack(m, turnedBy(m, way)).forEach((v, i) => expect(v).toBeCloseTo(way[i]!, 9));
  });
  it('has the sun high in the south at noon in June, and low in December', () => {
    // In Lisbon, the sun is highest at about 13:38 in summer and 12:36 in winter.
    const sun = (ms: number) => looks(turnedBy(skyIn(ms, LISBON), wanderers(ms, LISBON)[0]!.way));
    const june = sun(Date.UTC(2026, 5, 21, 12, 38));
    const december = sun(Date.UTC(2026, 11, 21, 12, 35));
    expect(june.high).toBeCloseTo(90 - 38.72 + 23.44, 0);
    expect(december.high).toBeCloseTo(90 - 38.72 - 23.44, 0);
    for (const { from } of [june, december]) expect(Math.abs(from - 180)).toBeLessThan(1.5);
  });
});

/** What JPL's Horizons says about the sky over Greenwich on the 24th of December 2026 at 22:00 UTC: from where, how high, how bright, and how much of it is lit. */
const HORIZONS = {
  sun: [309.296, -53.712, -26.8], moon: [111.302, 47.446, -12.6], mercury: [314.967, -56.979, -0.99], venus: [28.018, -49.407, -4.64], mars: [76.783, 3.67, 0.03],
  jupiter: [84.696, 13.01, -2.36], saturn: [241.846, 21.701, 0.71], uranus: [185.361, 58.962, 5.61], neptune: [246.512, 16.859, 7.75],
} as const;

describe('whatever wanders', () => {
  const at = Date.UTC(2026, 11, 24, 22);
  const greenwich = { lat: 51.4779, lon: 0 };
  const m = skyIn(at, greenwich);
  it.each(wanderers(at, greenwich))('has $id where Horizons has it', ({ id, way, mag }) => {
    const { high, from } = looks(turnedBy(m, way));
    const [azimuth, height, bright] = HORIZONS[id];
    // A tenth of a degree is a fifth of the moon.
    expect(Math.abs(high - height)).toBeLessThan(0.1);
    expect(Math.abs(from - azimuth) * Math.cos(height / deg)).toBeLessThan(0.1);
    expect(Math.abs(mag - bright)).toBeLessThan(0.25);
  });
  it('knows how much of the moon is lit, and whether there is more of it every night', () => {
    expect(moonAt(at).lit).toBeCloseTo(0.987, 2);
    expect(moonAt(at).waxing).toBe(false);
    expect(moonAt(at - 7 * 86_400_000).waxing).toBe(true);
  });
});
