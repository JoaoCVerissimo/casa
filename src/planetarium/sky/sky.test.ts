import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { trimmed } from './dome';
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

it('has the Milky Way where it is, all the way around, and nowhere else', async () => {
  const { data, info } = await sharp(new URL('./milkyway.webp', import.meta.url).pathname).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels } = info;
  /** How bright it is somewhere along it, in degrees from the middle of our galaxy, and somewhere off to the side. */
  const at = (along: number, off: number) => {
    // Towards the middle of the galaxy, and towards its north pole.
    const [middle, pole] = [wayTo(266.405, -28.936), wayTo(192.859, 27.128)];
    const side = [pole[1] * middle[2] - pole[2] * middle[1], pole[2] * middle[0] - pole[0] * middle[2], pole[0] * middle[1] - pole[1] * middle[0]];
    const [a, b] = [(along * Math.PI) / 180, (off * Math.PI) / 180];
    const [x, y, z] = [0, 1, 2].map((i) => Math.cos(b) * (Math.cos(a) * middle[i]! + Math.sin(a) * side[i]!) + Math.sin(b) * pole[i]!) as [number, number, number];
    const [px, py] = [Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * w), Math.floor((0.5 - Math.asin(z) / Math.PI) * h)];
    return data[(Math.min(h - 1, py) * w + Math.min(w - 1, px)) * channels]! / 255;
  };
  const around = Array.from({ length: 72 }, (_, i) => i * 5);
  for (const along of around) {
    expect(Math.max(...[-8, -4, 0, 4, 8].map((off) => at(along, off))), `${along} degrees along`).toBeGreaterThan(0.05);
    for (const off of [-80, -60, -42, 42, 60, 80]) expect(at(along, off), `${along} degrees along, ${off} off`).toBeLessThan(0.012);
  }
  // It is brightest towards the middle, and there is not much of it on the other side.
  expect(Math.max(...[-6, -3, 0].map((off) => at(3, off)))).toBeGreaterThan(3 * Math.max(...[-6, -3, 0, 3].map((off) => at(180, off))));
});

it('cuts off whatever is below the horizon', () => {
  const sizeOfAll = (all: [number, number][]) => Math.abs(all.reduce((sum, [x, y], i) => sum + x * all[(i + 1) % all.length]![1] - all[(i + 1) % all.length]![0] * y, 0)) / 2;
  expect(trimmed(() => 1)).toEqual([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]);
  expect(trimmed(() => -1)).toEqual([]);
  // Half of it, a quarter of it, and all but one corner.
  expect(sizeOfAll(trimmed((_, y) => y))).toBeCloseTo(0.5, 9);
  expect(sizeOfAll(trimmed((_, y) => y - 0.25))).toBeCloseTo(0.25, 9);
  const five = trimmed((x, y) => x + y + 0.5);
  expect(five).toHaveLength(5);
  expect(sizeOfAll(five)).toBeCloseTo(0.875, 9);
  for (const [x, y] of five) expect(x + y + 0.5).toBeGreaterThanOrEqual(-1e-9);
});
