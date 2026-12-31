import { expect, it } from 'vitest';
import { LISBON } from '../../planetarium/sky/heaven';
import { night } from '../../planetarium/sky/tonight';
import { there } from '../../lib/zones';
import { daylight } from './daylight';


it('knows when the sun comes up and goes down, as well as the planetarium does', () => {
  for (let day = 0; day < 365; day += 9) {
    const noon = Date.UTC(2027, 0, 1 + day, 12);
    const { up, down } = daylight(noon);
    const [before, after] = [night(noon - 43_200_000, LISBON).rise!, night(noon + 43_200_000, LISBON).set!];
    expect(Math.abs(up - before), `up on day ${day}`).toBeLessThan(120_000);
    expect(Math.abs(down - after), `down on day ${day}`).toBeLessThan(120_000);
  }
});
it('means the whole day, from one midnight in Lisbon to the next, and also when the clocks change', () => {
  for (const day of ['2026-12-31', '2027-03-28', '2027-10-31', '2027-06-21'])
    for (const time of ['00:30', '12:00', '22:30']) {
      const { up, down } = daylight(Date.parse(`${day}T${time}:00Z`));
      for (const t of [up, down]) expect(there('Europe/Lisbon', t).day, `${day} ${time}`).toBe(day);
      expect(down - up).toBeGreaterThan(9 * 3_600_000);
    }
});
