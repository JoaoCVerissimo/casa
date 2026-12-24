import { calm, fill, h, key } from '../../casa/dom';
import { many, plain } from '../../lib/numbers';
import { dated } from '../../lib/written';
import type { Desk } from '../../casa/desk';
import type { News, Told } from '../desk';
import { Course, type Paths, STEP } from '../live/courses';
import raw from '../live/paths.json';
import { type Group, groupOf, last, type Mission, missions, moment, type Stop } from '../missions';
import { Ruler } from '../ruler';
import { ACROSS, AU, LIGHT, planetAt } from '../sky/orbits';
import { type Flight, lost, whereIs } from '../things/orrery';
import { now } from '../time';

const { asked, paths } = raw as unknown as Paths;
const DAY = 86_400_000;
const YEAR = 365.25 * DAY;

const flights = new Map<string, Flight>();
/** One of them, with its path. Those get unpacked when somebody wants to see them. */
function flightOf(mission: Mission): Flight {
  let it = flights.get(mission.id);
  if (!it) {
    const packed = paths[mission.id]!;
    const step = STEP[mission.world ?? 'sun'];
    const goals = Object.entries(packed.goals ?? {}).map(([id, path]) => ({ id, name: GOALS[id] ?? id[0]!.toUpperCase() + id.slice(1), course: new Course(path, step) }));
    flights.set(mission.id, (it = { mission, course: new Course(packed, step), goals }));
  }
  return it;
}
/** The names that need more than a capital letter. */
const GOALS: Record<string, string> = { comet: 'The comet' };

const TITLES: Record<Group, string> = { fly: 'On the way', work: 'There', leave: 'Leaving for good', near: 'Not far from home', over: 'Over' };

/** How far that is, with as many digits as anybody can be sure of. */
export function far(km: number): string {
  const [n, word] = km >= 1e9 ? [km / 1e9, ' billion'] : km >= 1e6 ? [km / 1e6, ' million'] : [Math.round(km / 1000) * 1000, ''];
  return `${plain(n, word ? (n < 10 ? 2 : n < 100 ? 1 : 0) : 0)}${word} km`;
}
/** How long somebody there waits for a word from here, in seconds. */
export function delay(seconds: number): string {
  if (seconds < 1.95) return `${plain(seconds, 1)} seconds`;
  if (seconds < 90) return many(Math.round(seconds), 'second');
  if (seconds < 5400) return many(Math.round(seconds / 60), 'minute');
  const minutes = Math.round(seconds / 60);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
/** A date the way it is known: a day, a month, or a year. All of them are in the time of Greenwich, or else some launches would be a day late. */
export const known = (when: string): string =>
  when.length === 4 ? when : dated(moment(when), { month: 'long', year: 'numeric', timeZone: 'UTC', ...(when.length !== 7 && { day: 'numeric' }) });

/** Where it is, in numbers. */
export function facts(flight: Flight, ms: number): { away: number; light: number; speed: number | null } | null {
  const { mission, course } = flight;
  const p = whereIs(flight, ms);
  if (!p) return null;
  const [k, from] = mission.world ? [1000, [0, 0, 0]] : [AU, planetAt('earth', ms)];
  const away = Math.max(0, Math.hypot(p[0] - from[0]!, p[1] - from[1]!, p[2] - from[2]!) * k - ACROSS.earth / 2);
  // What stays with a planet goes around it much faster than the planet itself, and nobody has told us how fast.
  const goes = ms >= course.from && ms <= course.till && mission.world !== 'behind';
  return { away, light: (away / AU) * LIGHT, speed: goes ? (Math.hypot(...course.way(ms)) * k) / 24 : null };
}

/** From when to when there is something to see. */
function ends({ mission: m, course, goals }: Flight): [from: number, to: number] {
  const from = Math.min(course.from, moment(m.stops[0]![0]));
  if (m.end) return [from, m.stays || m.world ? moment(m.end) : Math.min(moment(m.end), course.till)];
  const host = goals.find((g) => g.id === m.beside);
  return [from, m.stays ? Math.max(course.till, moment(m.stops.at(-1)![0]), now() + YEAR) : (host?.course.till ?? course.till)];
}

export function mount({ body, tell }: Desk<News['missions']>): Told {
  let on: Flight | null = null;
  /** The moment that somebody looks at. Null is now, and goes on with it. */
  let at: number | null = null;
  let ruler = new Ruler([0, 1]);
  let playing = 0;
  let here = false;

  const back = key('← All of them', () => pick(null), true);
  const title = h('h3');
  const state = h('p', { class: 'state', role: 'status' });
  const what = h('p');
  const one = h('div', { class: 'one stack' }, h('div', null, back), title, state, what);
  const date = h('p', { class: 'date' });
  const slider = h('input', { type: 'range', class: 'level plain', min: '0', max: '1000', step: '1', oninput: () => slide() });
  slider.setAttribute('aria-label', 'Time');
  const marks = h('div', { class: 'marks', 'aria-hidden': 'true' });
  const play = key('Play', () => (playing ? stop() : start()));
  const today = key('Today', () => (stop(), go(null)), true);
  const time = h('div', { class: 'time stack' }, date, h('div', { class: 'ruler' }, marks, slider), h('div', { class: 'row' }, play, today));
  const cells = { away: h('strong'), light: h('strong'), speed: h('strong') };
  const speed = h('div', null, h('dt', null, 'Speed'), h('dd', null, cells.speed));
  const figures = h('dl', { class: 'figures' }, h('div', null, h('dt', null, 'From here'), h('dd', null, cells.away)), h('div', null, h('dt', null, 'A signal takes'), h('dd', null, cells.light)), speed);
  const more = h('div', { class: 'stack' });
  const rest = h('div', { class: 'stack' });
  const source = h('p', { class: 'source' });
  body.append(one, time, figures, more, rest, source);

  const shown = () => at ?? now();
  const thumb = (share: number) => `calc(8.5px + (100% - 17px) * ${share.toFixed(4)})`;

  /** What the time is, and how things are at that moment. */
  let step = -1;
  function read(): void {
    const ms = shown();
    const close = on?.mission.world === 'earth';
    date.textContent = dated(ms, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    if (close) date.append(h('small', null, `${dated(ms, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC`));
    if (at === null) date.append(h('small', null, 'today'));
    slider.setAttribute('aria-valuetext', [...date.childNodes].map((n) => n.textContent).join(', '));
    if (!playing) slider.value = String(Math.round(ruler.of(ms) * 1000));
    today.disabled = at === null;
    if (!on) return;
    const { mission: m } = on;
    const it = facts(on, ms);
    figures.hidden = !it;
    if (it) {
      cells.away.textContent = far(it.away);
      cells.light.textContent = delay(it.light);
      speed.hidden = it.speed === null;
      if (it.speed !== null) cells.speed.textContent = `${plain(Math.round(it.speed / 100) * 100, 0)} km/h`;
    }
    const k = last(m, ms);
    if (k === step) return;
    step = k;
    state.textContent = m.stops[k]![2];
    state.className = `state ${groupOf(m, ms)}`;
    more.querySelectorAll('.stops button').forEach((b, i) => {
      if (i === k) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
  }

  function go(to: number | null): void {
    at = to;
    tell({ kind: 'when', at });
    read();
  }
  function slide(): void {
    stop();
    go(ruler.at(Number(slider.value) / 1000));
  }

  /** All of it, in about half a minute. */
  function start(): void {
    let share = ruler.of(shown());
    if (share > 0.995) share = 0;
    play.textContent = 'Stop';
    let was = performance.now();
    let told = 0;
    const long = on ? Math.min(32, 12 + on.mission.stops.length * 2) : 26;
    const frame = (t: number) => {
      share += Math.min(0.1, (t - was) / 1000) / long;
      was = t;
      const over = share >= 1;
      at = ruler.at(Math.min(1, share));
      tell({ kind: 'when', at });
      slider.value = String(Math.round(share * 1000));
      if (t - told > 90 || over) {
        told = t;
        read();
      }
      if (over) stop();
      else playing = requestAnimationFrame(frame);
    };
    playing = requestAnimationFrame(frame);
  }
  function stop(): void {
    cancelAnimationFrame(playing);
    playing = 0;
    play.textContent = 'Play';
  }

  const link = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
  const row = ([when, name, , words]: Stop, from: number, to: number) => {
    const ms = moment(when);
    // Before anybody knows where it is going to be, there is nothing to look at.
    const there = ms >= from - DAY && ms <= to + DAY;
    return h('li', null, h('button', { type: 'button', disabled: !there, onclick: () => (stop(), go(Math.min(to, Math.max(from, ms)))) }, h('span', { class: 'when' }, known(when)), h('b', null, name), words && h('small', null, words)));
  };

  /** Puts one of them on the table, or all of them. */
  function pick(mission: Mission | null, remember = true): void {
    stop();
    step = -1;
    on = mission && flightOf(mission);
    one.hidden = !on;
    const t = now();
    if (on) {
      const { mission: m, course } = on;
      const [from, to] = ends(on);
      ruler = new Ruler([from, ...m.stops.map(([when]) => moment(when)).filter((v) => v > from + DAY / 50 && v < to - DAY / 50), to]);
      const over = groupOf(m, t) === 'over';
      at = over ? moment(m.best ?? m.stops.at(-1)![0]) : null;
      title.textContent = m.name;
      what.textContent = m.what;
      today.hidden = over;
      fill(more,
        h('h3', null, 'What happens when'),
        h('ol', { class: 'stops' }, m.stops.map((s) => row(s, from, to))),
        m.note && h('p', null, m.note),
        h('dl', null, [['Whose', m.whose], ['Went up with', m.rocket], ['From', m.pad]].map(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
        h('p', null, link(m.page, `More about it at ${new URL(m.page).host.replace(/^www\.|^science\./, '')}`)));
      if (lost(on, t) && !over) more.append(h('p', { role: 'status' }, `Its path is only known until ${dated(course.till, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}, so that is where it is on the table.`));
    } else {
      at = null;
      ruler = new Ruler([t - 2 * YEAR, t, t + 5 * YEAR]);
      today.hidden = false;
      figures.hidden = true;
      const soon = missions.flatMap((m) => m.stops.filter(([when]) => moment(when) > t).slice(0, 1).map((s) => [m, s] as const)).sort((a, b) => moment(a[1][0]) - moment(b[1][0])).slice(0, 5);
      fill(more,
        h('p', null, 'Every dot is one of ours, and its tail is where it has been in the last half a year. There are more of them out there than these.'),
        soon.length > 0 && h('h3', null, 'What comes next'),
        h('ol', { class: 'stops' }, soon.map(([m, [when, name]]) => h('li', null, h('button', { type: 'button', onclick: () => open(m) }, h('span', { class: 'when' }, known(when)), h('b', null, m.name), h('small', null, name))))));
    }
    marks.replaceChildren(...ruler.marks.slice(1, -1).map((x) => h('i', { style: `left: ${thumb(x)}` })));
    fill(rest, (['fly', 'work', 'leave', 'near', 'over'] as const).map((g) => {
      const mine = missions.filter((m) => groupOf(m, t) === g && m !== mission);
      return mine.length > 0 && [h('h3', null, TITLES[g]), h('ul', { class: 'flights' }, mine.map((m) => h('li', null, h('button', { type: 'button', onclick: () => open(m) }, h('b', null, m.name), h('span', { class: `state ${g}` }, m.stops[last(m, t)]![2]), h('span', null, m.whose.split(/,| and | to /)[0]!)))))];
    }));
    const flat = !on ? 'So that everybody fits, the table squeezes together what is far away from the sun. Seen that way, Voyager 1 would be out in the garden.' : on.mission.world === 'earth' ? 'The Earth, the Moon and the way between them are as large as they should be. The spacecraft is not.' : on.mission.world === 'behind' ? 'The Earth and the Moon are as large as they should be, and the sun is always on the left. It is a hundred times as far away as the table goes.' : 'The paths are right, but nothing else is as small as it should be. On this table, the Earth would be a speck of dust.';
    fill(source, flat, ' The paths come from ', link('https://ssd.jpl.nasa.gov/horizons/', 'Horizons'), `, where NASA’s Jet Propulsion Laboratory keeps track of everything. Asked on ${dated(Date.parse(asked), { day: 'numeric', month: 'long', year: 'numeric' })}.`);
    tell({ kind: 'mission', flight: on, others: on ? [] : missions.filter((m) => m.world !== 'earth' && groupOf(m, t) !== 'over').map(flightOf) });
    go(at);
    if (remember && here) history.replaceState(history.state, '', on ? `#${on.mission.id}` : location.pathname + location.search);
  }

  /** Somebody picks one further down, or on the table. It is at the top of the page. */
  function open(mission: Mission | null): void {
    pick(mission);
    body.closest('.place')?.scrollTo({ top: 0, behavior: 'smooth' });
    body.closest('.sheet')?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }

  const wanted = () => missions.find((m) => `#${m.id}` === location.hash) ?? null;
  addEventListener('hashchange', () => {
    const it = wanted();
    if (here && it && it !== on?.mission) open(it);
  });
  const lay = calm(0, () => read());

  let ticking = 0;
  return {
    here(is) {
      here = is;
      clearInterval(ticking);
      if (!is) return stop();
      const it = wanted();
      if (it ? it !== on?.mission : !more.firstChild) pick(it, false);
      else if (on) history.replaceState(history.state, '', `#${on.mission.id}`);
      lay();
      ticking = window.setInterval(() => at === null && read(), 5000);
    },
    touched(id) {
      const it = missions.find((m) => m.id === id);
      if (it) open(it);
    },
  };
}
