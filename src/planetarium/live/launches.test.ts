import { expect, it } from 'vitest';
import { ahead, counted, flight, good, type Launch, next, quiet, span, type Theirs, tidy } from './launches';
import { tidy as stories, universal } from './news';

const starlink: Theirs = {
  id: 'a', name: 'Falcon 9 Block 5 | Starlink Group 15-21', net: '2026-12-23T23:08:47Z', net_precision: { abbrev: 'SEC' }, status: { id: 5 }, launch_designator: null,
  launch_service_provider: { name: 'SpaceX', abbrev: 'SpX' },
  rocket: { configuration: { name: 'Falcon 9 Block 5', full_name: 'Falcon 9 Block 5' }, launcher_stage: [{ launcher: { serial_number: 'B1095' }, launcher_flight_number: 10, landing: { attempt: true, success: null, landing_location: { name: 'Of Course I Still Love You' } } }] },
  mission: { name: 'Starlink Group 15-21', type: 'Communications', description: 'A batch of 27 satellites.\r\n\r\nMore of them.', orbit: { name: 'Low Earth Orbit', abbrev: 'LEO' }, agencies: [{ name: 'SpaceX', abbrev: 'SpX' }] },
  pad: { name: 'Space Launch Complex 4E', latitude: 34.632, longitude: -120.611, location: { name: 'Vandenberg SFB, CA, USA' } },
  timeline: [{ type: { abbrev: 'MECO', description: 'Cut-off of the main engine' }, relative_time: 'PT2M26S' }, { type: { abbrev: 'Prop Load', description: 'Start of loading' }, relative_time: '-PT35M' }, { type: { abbrev: 'Liftoff' }, relative_time: 'P0D' }],
  vid_urls: [{ priority: 8, url: 'https://www.youtube.com/watch?v=AAAAAAAAAAA', type: { name: 'Unofficial Re-stream' } }, { priority: 9, url: 'https://www.youtube.com/watch?v=BBBBBBBBBBB', type: { name: 'Unofficial Webcast' } }, { priority: 10, url: 'https://x.com/i/broadcasts/1', type: { name: 'Official Webcast' } }],
};

it('makes something short out of a long answer', () => {
  const l = tidy(starlink);
  expect(l).toMatchObject({ name: 'Starlink Group 15-21', rocket: 'Falcon 9', who: 'SpaceX', sure: 'time', status: 'hold', also: ['SpX'], kind: 'Communications', orbit: 'Low Earth Orbit', what: 'A batch of 27 satellites. More of them.', place: 'Vandenberg SFB, CA, USA', lat: 34.632 });
  expect(l.net).toBe(Date.parse('2026-12-23T23:08:47Z'));
  expect(l.boosters).toEqual([{ name: 'B1095', flight: 10, back: null, where: 'Of Course I Still Love You' }]);
  expect(l.steps.map(([name, at]) => [name, at])).toEqual([['Prop Load', -2100], ['Liftoff', 0], ['MECO', 146]]);
});
it('plays their own film, or that of somebody who was there, but never a copy', () => {
  expect(tidy(starlink)).toMatchObject({ film: { id: 'BBBBBBBBBBB', own: false }, link: 'https://x.com/i/broadcasts/1' });
  const [copy, , theirs] = starlink.vid_urls!;
  const only = tidy({ ...starlink, vid_urls: [copy!, theirs!] });
  expect(only.film).toBeUndefined();
  expect(only.link).toBe('https://x.com/i/broadcasts/1');
  const own = tidy({ ...starlink, vid_urls: [...starlink.vid_urls!, { priority: 1, url: 'https://youtu.be/CCCCCCCCCCC', type: { name: 'Official Webcast' } }] });
  expect(own.film).toEqual({ id: 'CCCCCCCCCCC', own: true });
  expect(tidy({ ...starlink, vid_urls: [{ url: 'javascript:alert(1)', type: { name: 'Official Webcast' } }] }).link).toBeUndefined();
});
it('gets by with almost nothing', () => {
  const l = tidy({ id: 'b', name: 'Long March 2C | Unknown Payload', net: '2026-12-31T00:00:00Z', net_precision: { abbrev: 'DAY' }, status: { id: 2 }, mission: { name: 'Unknown Payload', type: 'Unknown', description: 'Details TBD.', orbit: { name: 'Unknown' } }, pad: { name: 'Unknown Pad' } });
  expect(l).toMatchObject({ name: 'Nobody says what it is', rocket: 'Long March 2C', who: '', sure: 'day', status: 'open', pad: '', boosters: [], steps: [], live: false });
  expect(l.kind ?? l.orbit ?? l.film ?? l.link ?? l.number).toBeUndefined();
  for (const net_precision of [{ abbrev: 'M' }, { abbrev: 'Q1' }, { abbrev: 'Y' }]) expect(tidy({ ...starlink, net_precision }).sure).toBe('later');
});
it('keeps only a few words about what has flown in the last month', () => {
  // The long list comes without boosters, steps and films.
  const { timeline: _, vid_urls: __, ...rest } = starlink;
  const l = tidy({ ...rest, status: { id: 3 }, launch_designator: '2026-297', rocket: { configuration: { name: 'Falcon 9 Block 5' } } });
  expect(l).toMatchObject({ boosters: [], steps: [] });
  expect(flight(l)).toEqual({ id: 'a', name: 'Starlink Group 15-21', net: Date.parse('2026-12-23T23:08:47Z'), status: 'worked', lat: 34.632, lon: -120.611, number: '2026-297' });
  expect('number' in flight({ ...l, number: undefined } as unknown as Launch)).toBe(false);
});
it('counts in seconds', () => {
  expect(['-PT38M', 'PT8M21S', 'PT1H1M55S', 'P0D', '-PT3S', 'P1DT2H', '-P0D'].map(span)).toEqual([-2280, 501, 3715, 0, -3, 93600, 0]);
  expect(span('soon')).toBeNaN();
});
it('waits for the one that comes next, and looks after the one that has just left', () => {
  const now = 1e12;
  const l = (name: string, minutes: number, more: Partial<Launch> = {}): Launch => ({ ...tidy(starlink), name, net: now + minutes * 60_000, status: 'go', ...more });
  expect(next([l('b', 90), l('a', 30), l('day', 5, { sure: 'day' })], now)?.name).toBe('a');
  expect(next([l('b', 90), l('gone', -3), l('old', -40)], now)?.name).toBe('gone');
  expect(next([l('b', 90), l('stuck', -3, { status: 'hold' })], now)?.name).toBe('b');
  expect(next([], now)).toBeUndefined();
});

it('looks forward to what has not flown yet, and to nothing else', () => {
  const now = 1e12;
  const l = (id: string, minutes: number, status: Launch['status'], more: Partial<Launch> = {}): Launch => ({ ...tidy(starlink), id, net: now + minutes * 60_000, status, ...more });
  const all = [
    l('forgotten', -300, 'flying'), l('silent', -300, 'go'), l('worked', -74, 'worked'), l('failed', -60, 'failed'), l('partly', -50, 'partly'),
    l('held', -9000, 'hold'), l('some day', -600, 'open', { sure: 'day' }), l('late', -30, 'go'), l('up there', -20, 'flying'), l('next', 30, 'go'), l('then', 90, 'open'),
  ];
  const still = ['held', 'some day', 'late', 'up there', 'next', 'then'];
  expect(ahead(all, now).map(({ id }) => id)).toEqual(still);
  // Whoever has watched it leave gets to know how that went. But not for the rest of the day.
  expect(ahead(all, now, 'worked').map(({ id }) => id)).toEqual(['worked', ...still]);
  expect(ahead(all, now + 3 * 3_600_000, 'worked').map(({ id }) => id)).not.toContain('worked');
});

it('asks more often when something is about to fly', () => {
  const now = 1e12;
  const l = (minutes: number, more: Partial<Launch> = {}): Launch => ({ ...tidy(starlink), net: now + minutes * 60_000, status: 'go', ...more });
  for (const minutes of [29, 10, 0, -14]) expect([minutes, good([l(minutes), l(1440)], now)]).toEqual([minutes, 4]);
  for (const minutes of [1440, 31, -16, -60]) expect([minutes, good([l(minutes)], now)]).toEqual([minutes, 20]);
  // Nobody knows when on that day, so nobody has to look.
  expect(good([l(10, { sure: 'day' })], now)).toBe(20);
  expect(good([], now)).toBe(20);
});
it('stops the clock when somebody stops the countdown', () => {
  const now = 1e12;
  const l: Launch = { ...tidy(starlink), id: 'held', net: now + 600_000, status: 'go' };
  const held: Launch = { ...l, status: 'hold' };
  expect([counted(l, now), counted(l, now + 540_000)]).toEqual([-600, -60]);
  expect([counted(held, now + 560_000), counted(held, now + 580_000), counted(held, now + 900_000)]).toEqual([-40, -40, -40]);
  // Somebody has found a new time for it, and still holds it.
  expect(counted({ ...held, net: now + 1_500_000 }, now + 900_000)).toBe(-600);
  // It goes on, and is stopped once more.
  expect(counted({ ...l, net: now + 1_500_000 }, now + 1_480_000)).toBe(-20);
  expect(counted({ ...held, net: now + 1_500_000 }, now + 1_490_000)).toBe(-10);
  // Whoever hears of it too late does not know where the clock has stopped.
  expect(counted({ ...held, id: 'late' }, now + 700_000)).toBeNull();
  expect(counted({ ...l, sure: 'day' }, now)).toBeNull();
});

it('knows when nobody has said yet how it went', () => {
  const now = 1e12;
  const l = (minutes: number, more: Partial<Launch> = {}): Launch => ({ ...tidy(starlink), net: now + minutes * 60_000, status: 'go', ...more });
  expect(quiet(l(-30), now)).toBe(true);
  expect(quiet(l(-30, { status: 'open' }), now)).toBe(true);
  // It has only just left, it is being held, it has worked, or it will fly.
  for (const it of [l(-5), l(-30, { status: 'hold' }), l(-30, { status: 'worked' }), l(30)]) expect(quiet(it, now)).toBe(false);
  // When only the day is known, the day has to be over. When not even that is, nobody can tell.
  expect(quiet(l(-600, { sure: 'day' }), now)).toBe(false);
  expect(quiet(l(-1500, { sure: 'day' }), now)).toBe(true);
  expect(quiet(l(-60_000, { sure: 'later' }), now)).toBe(false);
});
it('writes a long name in a few letters', () => {
  const by = (name: string, abbrev: string) => tidy({ ...starlink, launch_service_provider: { name, abbrev } });
  expect(by('SpaceX', 'SpX').letters).toBe('SpaceX');
  expect(by('China Aerospace Science and Technology Corporation', 'CASC')).toMatchObject({ who: 'China Aerospace Science and Technology Corporation', letters: 'CASC' });
  expect(by('Somebody with a name that never ends at all', '').letters).toBe('Somebody with a name that never ends at all');
  expect(tidy({ ...starlink, launch_service_provider: null })).toMatchObject({ who: '', letters: '' });
});

it('gathers the news, each only once and with its address', () => {
  const all = stories([
    { title: 'A rocket flies', summary: 'It did.\nThe post A rocket flies appeared first on Rockets Today.', news_site: 'Rockets Today', url: 'https://example.com/a', published_at: '2026-12-23T10:00:00Z' },
    { title: 'A Rocket Flies', url: 'https://example.org/b', published_at: '2026-12-23T11:00:00Z' },
    { title: 'Long', summary: 'word '.repeat(100), url: 'https://example.org/c', published_at: 'nobody knows' },
    { title: 'Bad', url: 'javascript:alert(1)' },
    { title: '', url: 'https://example.org/d' },
  ]);
  expect(all.map((s) => [s.title, s.site])).toEqual([['A rocket flies', 'Rockets Today'], ['Long', 'example.org']]);
  expect(all[0]!.text).toBe('It did.');
  expect(all[1]!.text.length).toBeLessThan(262);
  expect(all[1]!.text.endsWith('word…')).toBe(true);
  expect(all[1]!.at).toBe(0);
});
it('knows the universe from rockets that are called after it', () => {
  // All of them but the last are real, from December 2026.
  for (const title of ['Webb Telescope Brings Hidden Stars to Light', 'APOD: 2026 December 29 – The Rings and Moons of Uranus', 'NASA’s Hubble Telescope Spots Host Star Stripping Planet’s Atmosphere', 'Hybrid Observatory for Earthlike Exoplanets (HOEE)'])
    expect([title, universal({ title })]).toEqual([title, true]);
  for (const title of ['Live coverage: Falcon 9 to launch 27 Starlink satellites from the West Coast after delays', 'Starship Demonstrates Full Reusability on Flight 16', 'Italian startup Space Industries maps growth plans for new factory', 'MitoMars Phase II: Targeted Mitochondria Replacement Therapy to Boost Deep Space Endurance', 'A talk with Tim Marshall'])
    expect([title, universal({ title })]).toEqual([title, false]);
});
