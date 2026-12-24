// Brings the paths of the spacecraft in the planetarium up to date: src/planetarium/live/paths.json. JPL Horizons knows
// where each of them was, is and is going to be (https://ssd.jpl.nasa.gov/horizons/). It does not answer pages, only
// programs, and wants to be asked one thing after the other. So this takes a few minutes.
//
//   node scripts/refresh-space.mjs [folder]
//
// With a folder, all answers are kept in there, and nobody gets asked for the same thing twice.
//
// Of each path, only so many points are left that a curve through them is never further from the real one than what can
// be seen on the table. Every point knows how fast it goes, and in which direction, so there is no need for many.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const OUT = new URL('../src/planetarium/live/paths.json', import.meta.url);
const [, , folder] = process.argv;
const DAY = 86_400_000;
/** Their clocks do not know about leap seconds. That makes 69 of them by now, and nobody in here can tell. */
const LATE = 69_184;

/** Around the sun, in astronomical units. `spans` are from when to when, and how often to ask in between. */
const SUN = {
  'voyager-1': { is: '-31', spans: [['1977-09-06', '1981-01-02', '1d'], ['1981-01-02', '2050-01-01', '60d']] },
  'voyager-2': { is: '-32', spans: [['1977-08-21', '1989-10-01', '1d'], ['1989-10-01', '2050-01-01', '60d']] },
  'new-horizons': { is: '-98', spans: [['2006-01-20', '2008-01-01', '1d'], ['2008-01-01', '2050-01-01', '30d']] },
  parker: { is: '-96', spans: [['2018-08-12 09:00', '2029-12-31', '6h']] },
  juno: { is: '-61', spans: [['2011-08-05 18:00', '2016-07-05', '1d']] },
  clipper: { is: '-159', spans: [['2024-10-14 18:00', '2030-04-11', '1d']] },
  psyche: { is: '-255', spans: [['2023-10-13 16:00', '2030-12-31', '1d']] },
  hera: { is: '-91', spans: [['2024-10-07 17:00', '2027-01-12', '1d']] },
  juice: { is: '-28', spans: [['2023-04-14 14:00', '2031-07-20', '1d']] },
  bepicolombo: { is: '-121', spans: [['2018-10-20 03:00', '2026-11-20', '1d']] },
  mmx: { is: '-239', spans: [['2026-10-19 22:00', '2027-08-31', '12h']] },
  escapade: { is: '-9', spans: [['2025-11-13 22:00', '2027-09-12', '12h']] },
  lucy: { is: '-49', spans: [['2021-10-16 11:00', '2033-03-12', '1d']] },
  osiris: { is: '-64', spans: [['2016-09-09', '2030-12-31', '1d']] },
  starman: { is: '-143205', spans: [['2018-02-07 04:00', '2047-04-01', '2d']] },
  cassini: { is: '-82', spans: [['1997-10-15 10:00', '2004-07-01', '1d']] },
  galileo: { is: '-77', spans: [['1989-10-19 02:00', '1995-12-07', '1d']] },
  rosetta: { is: '-226', spans: [['2004-03-02 10:00', '2016-09-30', '1d']] },
  dart: { is: '-135', spans: [['2021-11-24 08:00', '2022-09-26 23:14', '12h']] },
  perseverance: { is: '-168', spans: [['2020-07-30 13:00', '2021-02-17 20:00', '12h']] },
};
/** What they fly to, if it is not one of the planets. */
const GOALS = {
  psyche: { psyche: 'DES=2000016;' },
  hera: { didymos: 'DES=20065803;' },
  dart: { didymos: 'DES=20065803;' },
  osiris: { bennu: 'DES=2101955;', apophis: 'DES=2099942;' },
  'new-horizons': { pluto: '999', arrokoth: 'DES=2486958;' },
  rosetta: { comet: 'DES=67P;CAP;NOFRAG' },
  lucy: { eurybates: 'DES=2003548;', polymele: 'DES=2015094;', leucus: 'DES=2011351;', orus: 'DES=2021900;', patroclus: 'DES=2000617;' },
};
/** These two stay with their asteroid once they are there, for longer than anybody has written down where they are going to be. */
const LATER = { psyche: '2031-12-31', hera: '2028-01-01' };
/** Around the earth, in thousands of kilometres. */
const EARTH = {
  'artemis-1': { is: '-1023', spans: [['2022-11-16 08:50', '2022-11-17 08:50', '10m'], ['2022-11-17 08:50', '2022-12-11 17:19', '30m']] },
  'artemis-2': { is: '-1024', spans: [['2026-04-02 02:00', '2026-04-04 02:00', '5m'], ['2026-04-04 02:00', '2026-04-10 23:50', '15m']] },
};
/** The same, but the sun is always on the left. That is the only way to see what these two do. */
const BEHIND = {
  webb: { is: '-170', spans: [['2021-12-25 13:10', '2022-02-25 13:10', '6h'], ['2022-02-25 13:10', '2031-12-12', '2d']] },
  roman: { is: '-211', spans: [['2026-08-30 12:10', '2026-11-30 12:10', '6h'], ['2026-11-30 12:10', '2028-12-05', '2d']] },
};

/* Asking ----------------------------------------------------------------------------------------- */

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let asked = 0;
async function horizons(what) {
  const query = new URLSearchParams({ format: 'json', OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'VECTORS', CSV_FORMAT: 'YES', VEC_TABLE: '2', REF_PLANE: 'ECLIPTIC', ...Object.fromEntries(Object.entries(what).map(([k, v]) => [k, `'${v}'`])) });
  const url = `https://ssd.jpl.nasa.gov/api/horizons.api?${query}`;
  const kept = folder && new URL(`${createHash('sha1').update(url).digest('hex').slice(0, 16)}.txt`, `file://${folder.replace(/\/?$/, '/')}`);
  if (kept) {
    await mkdir(new URL('.', kept), { recursive: true });
    const before = await readFile(kept, 'utf8').catch(() => null);
    if (before) return before;
  }
  for (let again = 0; ; again++) {
    if (asked++) await wait(1200);
    const answer = await fetch(url, { headers: { 'User-Agent': 'path-list-builder/1.0' } }).catch((e) => e);
    if (answer.ok) {
      const { result, error } = await answer.json();
      const text = result ?? error;
      if (kept) await writeFile(kept, text);
      return text;
    }
    if (again > 2) throw new Error(`Horizons said ${answer.status ?? answer.message}`);
    await wait(20_000);
  }
}

/** Where something was and how fast, all the time: [ms, x, y, z, vx, vy, vz], with speeds for each day. */
async function vectors(is, center, unit, [from, to, step]) {
  for (let tries = 0; tries < 4; tries++) {
    const text = await horizons({ COMMAND: is, CENTER: center, OUT_UNITS: unit, START_TIME: from, STOP_TIME: to, STEP_SIZE: step });
    const body = /\$\$SOE\n([\s\S]*?)\$\$EOE/.exec(text)?.[1];
    if (body) {
      const k = unit === 'KM-S' ? 86_400 : 1;
      return body.trim().split('\n').map((line) => {
        const [jd, , ...v] = line.split(',').map((t) => t.trim());
        const [x, y, z, vx, vy, vz] = v.map(Number);
        return [(Number(jd) - 2440587.5) * DAY - LATE, x, y, z, vx * k, vy * k, vz * k];
      });
    }
    // They say how far it goes. Then that is as far as it goes.
    const edge = /No ephemeris for target .* (prior to|after) A\.D\. (\d{4}-[A-Z]{3}-\d{2} \d{2}:\d{2})/i.exec(text);
    if (!edge) throw new Error(`Horizons has nothing about ${is}: ${text.trim().split('\n').slice(-6).join(' ').slice(0, 300)}`);
    const at = new Date(Date.parse(`${edge[2]} UTC`) + (edge[1] === 'after' ? -120_000 : 120_000)).toISOString().slice(0, 16).replace('T', ' ');
    if (edge[1] === 'after') to = at;
    else from = at;
  }
  throw new Error(`There is no path of ${is}`);
}
async function whole(is, center, unit, spans) {
  const all = [];
  for (const span of spans) for (const row of await vectors(is, center, unit, span)) if (!all.length || row[0] > all.at(-1)[0] + 1000) all.push(row);
  return all;
}

/* Leaving most of it out --------------------------------------------------------------------------- */

/** Where it is between two points, if it goes from one to the other the way both say. */
function between([t0, ...a], [t1, ...b], t) {
  const long = (t1 - t0) / DAY;
  const s = (t - t0) / (t1 - t0);
  const [s2, s3] = [s * s, s * s * s];
  return [0, 1, 2].map((i) => (2 * s3 - 3 * s2 + 1) * a[i] + (s3 - 2 * s2 + s) * long * a[i + 3] + (3 * s2 - 2 * s3) * b[i] + (s3 - s2) * long * b[i + 3]);
}
/** `fine` says how far off it may be, for something so far away from the middle. */
function fewer(all, fine) {
  const good = (i, j) => {
    for (let k = i + 1; k < j; k++) {
      const p = between(all[i], all[j], all[k][0]);
      const [, x, y, z] = all[k];
      if (Math.hypot(p[0] - x, p[1] - y, p[2] - z) > fine(Math.hypot(x, y, z))) return false;
    }
    return true;
  };
  const left = [all[0]];
  for (let i = 0; i < all.length - 1; ) {
    let [low, step] = [i + 1, 1];
    while (low + step < all.length && good(i, low + step)) {
      low += step;
      step *= 2;
    }
    for (step = Math.floor(step / 2); step >= 1; step = Math.floor(step / 2)) if (low + step < all.length && good(i, low + step)) low += step;
    left.push(all[low]);
    i = low;
  }
  return left;
}
/** Whole numbers: minutes since it began, and then places and speeds in as many steps as it takes. */
const packed = (all, unit) => {
  const from = Math.round(all[0][0] / 60_000) * 60_000;
  return { from, path: all.flatMap(([t, ...v]) => [Math.round((t - from) / 60_000), ...v.map((n, i) => Math.round((n / unit) * (i > 2 ? 100 : 1)))]) };
};

const paths = {};
const say = (id, all, left) => console.log(id.padEnd(24), new Date(all[0][0]).toISOString().slice(0, 10), new Date(all.at(-1)[0]).toISOString().slice(0, 10), `${left.length} of ${all.length}`);

for (const [id, { is, spans }] of Object.entries(SUN)) {
  const all = await whole(is, '500@10', 'AU-D', spans);
  // Far out there it can be further off, but never by more than light goes in five seconds.
  const left = fewer(all, (far) => Math.min(0.01, Math.max(0.0005, far * 0.0009)));
  say(id, all, left);
  // An astronomical unit has a hundred thousand steps.
  paths[id] = packed(left, 1e-5);
  for (const [goal, what] of Object.entries(GOALS[id] ?? {})) {
    // A bit longer than the trip itself, so that it is still there when somebody arrives.
    const day = (ms) => new Date(ms).toISOString().slice(0, 10);
    const slow = id === 'new-horizons';
    const span = [day(all[0][0]), LATER[id] ?? day(all.at(-1)[0] + (slow ? 0 : 12) * DAY), slow ? '30d' : '5d'];
    const there = await whole(what, '500@10', 'AU-D', [span]);
    const some = fewer(there, (far) => Math.max(0.001, far * 0.001));
    say(`  ${goal}`, there, some);
    (paths[id].goals ??= {})[goal] = packed(some, 1e-5);
  }
}
for (const [id, { is, spans }] of Object.entries(EARTH)) {
  const all = (await whole(is, '500@399', 'KM-S', spans)).map(([t, ...v]) => [t, ...v.map((n) => n / 1000)]);
  const left = fewer(all, (far) => Math.max(0.15, far * 0.002));
  say(id, all, left);
  // Ten kilometres to a step.
  paths[id] = packed(left, 0.01);
}
for (const [id, { is, spans }] of Object.entries(BEHIND)) {
  const [all, sun] = [await whole(is, '500@399', 'KM-S', spans), await whole('10', '500@399', 'KM-S', spans)];
  const turned = all.map(([t, x, y, z], i) => {
    // Away from the sun is to the right.
    const a = Math.atan2(-sun[i][2], -sun[i][1]);
    return [t, (x * Math.cos(a) + y * Math.sin(a)) / 1000, (y * Math.cos(a) - x * Math.sin(a)) / 1000, z / 1000];
  });
  const moving = turned.map((row, i) => {
    const [p, q] = [turned[Math.max(0, i - 1)], turned[Math.min(turned.length - 1, i + 1)]];
    return [...row, ...[1, 2, 3].map((k) => ((q[k] - p[k]) / (q[0] - p[0])) * DAY)];
  });
  const left = fewer(moving, () => 3);
  say(id, moving, left);
  paths[id] = packed(left, 0.01);
}

const text = JSON.stringify({ asked: new Date().toISOString().slice(0, 10), paths });
await writeFile(OUT, `${text}\n`);
console.log(`${Math.round(text.length / 1024)} kB`);
