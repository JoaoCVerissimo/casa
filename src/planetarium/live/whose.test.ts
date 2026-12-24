import { expect, it } from 'vitest';
import type { Launch } from './launches';
import { pathOf, rows } from './satellites';
import { byLaunch, claimed, misses } from './whose';

/** What CelesTrak and the Launch Library said on 23 December 2026. The library took Starship's satellites for number 291, and that was somebody else's. */
const CSV = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
YAOGAN-50 05,2026-288A,2026-12-22T20:38:51.431136,14.08348034,.01127002,141.9765,227.0499,133.8685,227.1407,0,U,101715,999,59,.39442899E-4,.272E-5,0
KUIPER-00736,2026-289A,2026-12-22T16:00:01.999584,15.40836150,.00048991,51.8955,137.5868,187.3064,294.6242,0,U,101717,999,130,-.2519149E-3,-.10898E-3,0
HULIANWANG DIGUI-259,2026-290A,2026-12-22T11:27:09.757728,13.56546104,.00124998,49.9984,45.8145,254.0795,105.8711,0,U,101741,999,20,-.160411E-6,-.134E-5,0
CENTISPACE-7 01,2026-291A,2026-12-22T23:23:41.910432,13.88872233,.00123548,55.0864,322.2524,288.3616,71.6002,0,U,101751,999,17,.13183484E-4,-.127E-5,0`;
const by = byLaunch(rows(CSV).map((r) => pathOf(r)!));
const launch = (name: string, net: string, lat: number, lon: number, number?: string): Launch => ({ id: name, name, rocket: '', who: '', letters: '', also: [], net: Date.parse(net), sure: 'time', status: 'worked', pad: '', place: '', lat, lon, boosters: [], steps: [], live: false, ...(number && { number }) });
const yaogan = launch('Yaogan 50-05', '2026-12-18T17:12:00Z', 38.8583, 111.5802, '2026-288');
const leo = launch('Amazon Leo (LF-04)', '2026-12-19T11:18:00Z', 28.56194, -80.57736, '2026-289');
const satnet = launch('SatNet LEO Group 32', '2026-12-21T00:46:00Z', 19.597275, 110.930753, '2026-290');
const centispace = launch('CentiSpace-1 Group 07-01 & 02', '2026-12-21T18:37:00Z', 40.969117, 100.343333);
const starship = launch('Starship Flight 16', '2026-12-21T21:13:57Z', 25.99677, -97.15799, '2026-291');
const all = [starship, centispace, satnet, leo, yaogan];

it('sees whether a path goes over the place where something took off', () => {
  for (const l of [yaogan, leo, satnet]) expect(misses(by.get(l.number!)![0]!, l)).toBeLessThan(3);
  expect(misses(by.get('2026-291')![0]!, centispace)).toBeLessThan(1);
  expect(misses(by.get('2026-291')![0]!, starship)).toBeGreaterThan(20);
  // The same place, but twelve hours later: the earth has turned away from under it.
  expect(misses(by.get('2026-289')![0]!, { ...leo, net: leo.net + 43_200_000 })).toBeGreaterThan(20);
  expect(misses(by.get('2026-289')![0]!, { ...leo, lat: NaN })).toBeNaN();
});
it('takes a wrong number away, and gives it to the one it belongs to', () => {
  const names = [...claimed(all, by)].map(([n, l]) => `${n} ${l.name}`).sort();
  expect(names).toEqual(['2026-288 Yaogan 50-05', '2026-289 Amazon Leo (LF-04)', '2026-290 SatNet LEO Group 32', '2026-291 CentiSpace-1 Group 07-01 & 02']);
});
it('leaves it open when it cannot tell', () => {
  // Without anybody else around, nothing says which numbers could be meant.
  expect(claimed([centispace], by).size).toBe(0);
  // Two of them at once from the same place.
  expect(claimed([...all, { ...centispace, id: 'x', name: 'Another one' }], by).has('2026-291')).toBe(false);
  // It was held or it failed: then it has not taken anything up there.
  for (const status of ['hold', 'failed'] as const) expect(claimed([yaogan, leo, satnet, { ...centispace, status }], by).has('2026-291')).toBe(false);
  // Nobody knows where it took off, so the library has to be believed.
  expect(claimed([{ ...starship, lat: NaN, lon: NaN }], by).get('2026-291')?.name).toBe('Starship Flight 16');
  expect(claimed(all, new Map()).size).toBe(0);
});
