import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sunOver } from '../lib/sun';
import { lightAt } from './light';
import { closest, MOMENTS, year } from './moments';
import frames from './postcards/frames.json';

/** The digit the page looks up, worked out the way the page does it. */
const at = (all: string, now: Date) =>
  Number(all[(now.getUTCMonth() * 2 + Number(now.getUTCDate() > 15)) * 48 + now.getUTCHours() * 2 + Number(now.getUTCMinutes() > 29)]);

describe('the postcards', () => {
  const all = year();

  it('knows one for every half hour of the year', () => {
    expect(all).toHaveLength(24 * 48);
    expect(new Set(all)).toEqual(new Set(MOMENTS.map((_, i) => `${i}`)));
  });

  it('finds the one that was taken at that very moment', () => {
    MOMENTS.forEach((degrees, i) => expect(closest(lightAt({ height: (degrees * Math.PI) / 180, from: 0 }))).toBe(i));
  });

  it('shows the day by day and the night by night', () => {
    for (const month of ['01', '04', '07', '10']) {
      expect(at(all, new Date(`2026-${month}-10T13:00Z`))).toBeGreaterThanOrEqual(MOMENTS.indexOf(10));
      expect(at(all, new Date(`2026-${month}-10T01:00Z`))).toBe(0);
    }
  });

  it('is never far from how the room looks at that moment', () => {
    let worst = 0;
    for (let i = 0; i < 2000; i++) {
      const now = new Date(Date.UTC(2027, 0, 1) + i * 4.37 * 3_600_000);
      const [there, best] = [at(all, now), closest(lightAt(sunOver(now)))];
      worst = Math.max(worst, Math.abs(there - best));
    }
    expect(worst).toBeLessThanOrEqual(1);
  });

  it('has a full set for every room', () => {
    const rooms = readdirSync('src', { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'casa' && existsSync(`src/${d.name}/room.ts`)).map((d) => d.name);
    expect(Object.keys(frames).sort()).toEqual(rooms.sort());
    for (const room of rooms) for (const kind of ['wide', 'tall']) MOMENTS.forEach((_, i) => expect(existsSync(`src/casa/postcards/${room}-${kind}-${i}.avif`), `${room}-${kind}-${i}`).toBe(true));
  });
});
