import type { Desk } from '../../casa/desk';
import { calm, field, fill, h, key, rise, tick } from '../../casa/dom';
import { finder } from '../../casa/finder';
import { keep } from '../../casa/keep';
import { Patience } from '../../casa/patience';
import { now } from '../../lib/now';
import { plain } from '../../lib/numbers';
import { moment, there } from '../../lib/zones';
import type { News, Told } from '../desk';
import { local, named, onSpot, picker, spot } from '../ground';
import { type Ground, nameOf } from '../sky/heaven';
import { planets, shapes, type Thing, things, type Things } from '../sky/things';
import { daylight, type Eclipse, moonDark, moonIn, type Night, night, phase, type Shower, shower, type Sighting, sightings, sunCovered, sunIn } from '../sky/tonight';
import { bright, compass } from '../words';
import { called, Card, time } from './card';
import { holding } from './held';

const DAY = 86_400_000;
const [FIRST, LAST] = ['1600-01-01', '2399-12-31'];
/** In a year, the sky turns once more than there are days. That is how far it gets in one of them, compared to a whole turn. */
const DRIFT = 0.985647 / 360.985647;

const date = (ms: number, year = false): string => local(ms, { day: 'numeric', month: 'long', ...(year && { year: 'numeric' }) });
const zone = (): string => spot().zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
const link = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

/** What colour the sky has when the sun is that high, for a strip of paper. */
function sky(up: number): string {
  const TONES: [number, [number, number, number]][] = [[-18, [24, 34, 60]], [-12, [50, 58, 92]], [-6, [112, 96, 128]], [-1, [206, 136, 92]], [4, [232, 200, 138]], [12, [238, 218, 174]]];
  const next = TONES.findIndex(([v]) => v > up);
  if (next === 0) return `rgb(${TONES[0]![1].join(' ')})`;
  if (next < 0) return `rgb(${TONES.at(-1)![1].join(' ')})`;
  const [[a, from], [b, to]] = [TONES[next - 1]!, TONES[next]!];
  return `rgb(${from.map((v, i) => Math.round(v + ((to[i]! - v) * (up - a)) / (b - a))).join(' ')})`;
}

/** When there is something to see. */
export const span = ({ dusk, dawn, from, to }: Pick<Sighting, 'dusk' | 'dawn' | 'from' | 'to'>, sayTime: (ms: number) => string): string =>
  dusk && dawn ? 'All night' : dusk ? `Until ${sayTime(to)}` : dawn ? `From ${sayTime(from)}` : `${sayTime(from)} – ${sayTime(to)}`;

/** What there is to say about the dark, and about the sun. */
export function darkness({ dark, set, rise, low, middle }: Night, sayTime: (ms: number) => string): string {
  if (low > -0.83) return 'On this day, the sun does not go down here.';
  if (!dark) return 'In this night, it does not get really dark.';
  if (dark[1] - dark[0] > DAY * 0.98) return 'On this day, the sun does not come up here, and it is dark all the time.';
  if (set === null && rise === null && dark[0] > middle - DAY / 2) return `On this day, the sun does not come up here. It is really dark from ${sayTime(dark[0])} until ${sayTime(dark[1])}.`;
  return `It is really dark from ${sayTime(dark[0])} until ${sayTime(dark[1])}.`;
}

export function mount({ body, tell }: Desk<News['sky']>): Told {
  const my = keep('sky', { figures: true, names: true, way: true }, 'planetarium');
  /** The moment that somebody looks at. Null is now, and goes on with it. */
  let at: number | null = null;
  let all: Things | null = null;
  let on: Thing | null = null;
  let [mine, ground]: [Night | null, Ground | null] = [null, null];
  let playing = 0;
  let here = false;
  /** When somebody watches a year go by, this is where it has begun. */
  let turning = 0;
  /** While it does, only whole days count: whatever is written here is about that hour. */
  const shown = () => (turning ? turning + Math.round((at! - turning) / DAY) * DAY : at ?? now());

  const card = new Card(() => all, {
    open: (it) => open(it, true),
    turn: () => tell({ kind: 'about', on, go: true }),
    wait: (to) => jump(to, on),
    leave: () => pick(null, false),
  });

  /* The time ---------------------------------------------------------------------------------- */

  const says = h('p', { class: 'date' });
  const slider = h('input', { type: 'range', class: 'level plain', min: '0', max: '1440', step: '2', oninput: () => slide() });
  slider.setAttribute('aria-label', 'Time of the night');
  const strip = h('div', { class: 'marks', 'aria-hidden': 'true' });
  const hours = h('div', { class: 'hours', 'aria-hidden': 'true' });
  const run = key('Play the night', () => (playing ? stop() : start(false)));
  const turn = key('Play a year', () => (playing ? stop() : start(true)), true);
  const today = key('Now', () => (stop(), go(null)), true);
  const dusk = key('Nightfall', () => {
    stop();
    const { dark, middle } = settle();
    go(dark?.[0] ?? middle);
  }, true);
  const which = h('input', { type: 'date', min: FIRST, max: LAST, onchange: () => another() });
  const dark = h('p');
  const lamp = h('p', { hidden: true }, 'The sun is up. In here, the daylight is turned off, so that you can see what is behind it.');

  /** The night that all of this is about. It begins at noon. */
  function settle(): Night {
    const t = shown();
    if (!mine || ground !== spot() || Math.abs(t - mine.middle) > DAY / 2 + 60_000) {
      ground = spot();
      mine = night(t, ground);
      const it = mine;
      const steps = 48;
      strip.style.background = `linear-gradient(90deg, ${daylight(it, ground, steps).map((up, i) => `${sky(up)} calc(8.5px + (100% - 17px) * ${(i / steps).toFixed(3)})`).join(', ')})`;
      const from = it.middle - DAY / 2;
      // Every third hour, by the clocks over there.
      const { minutes } = there(zone(), from);
      const first = from + (180 - (minutes % 180)) * 60_000;
      hours.replaceChildren(...Array.from({ length: 8 }, (_, i) => first + i * 3 * 3_600_000).filter((t) => t < from + DAY * 0.985).map((t) => h('span', { style: `left: calc(8.5px + (100% - 17px) * ${((t - from) / DAY).toFixed(4)})` }, local(t, { hour: '2-digit' }))));
      dark.textContent = darkness(it, time);
      which.value = there(zone(), Math.max(from, it.middle - DAY / 4)).day;
      if (!playing) lists();
      else later();
    }
    return mine;
  }
  /** What the time is, and how things are at that moment. */
  function read(): void {
    const t = shown();
    const it = settle();
    fill(says, turning ? date(t, true) : time(t), h('small', null, turning ? `always at ${time(turning)}` : `${local(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${at === null ? ', now' : ''}`));
    slider.setAttribute('aria-valuetext', [...says.childNodes].map((n) => n.textContent).join(', '));
    slider.value = String(Math.round((t - it.middle + DAY / 2) / 60_000));
    today.disabled = at === null;
    lamp.hidden = !(t < (it.set ?? (it.low > -0.83 ? Infinity : 0)) || t > (it.rise ?? Infinity));
    card.tick(t, it);
    held.tick();
  }
  function go(to: number | null): void {
    at = to;
    tell({ kind: 'when', at });
    read();
  }
  function slide(): void {
    stop();
    const { middle } = settle();
    go(Math.min(middle + DAY / 2, middle - DAY / 2 + Number(slider.value) * 60_000));
  }
  /** Another night: at ten in the evening, or as soon as it is dark. */
  function another(): void {
    const day = which.value;
    if (!day || day < FIRST || day > LAST) return;
    stop();
    const ten = moment(zone(), day, 22 * 60);
    const { dark: from } = night(ten, spot());
    go(from ? Math.max(ten, from[0]) : ten);
  }

  /** The night in about half a minute, or the year. */
  function start(year: boolean): void {
    const { set, rise, middle } = settle();
    const [from, to] = [set ?? middle - DAY / 2 + 1, rise ?? middle + DAY / 2 - 1];
    const begin = !year && (shown() < from || shown() > to - 600_000) ? from : shown();
    if (year) [at, turning] = [begin, begin];
    run.textContent = year ? 'Play the night' : 'Stop';
    turn.textContent = year ? 'Stop' : 'Play a year';
    const patience = new Patience(0.1);
    let was = performance.now();
    let [gone, told] = [0, 0];
    const frame = (t: number) => {
      gone += patience.counts((t - was) / 1000);
      was = t;
      const days = gone * 9;
      at = year ? begin + days * DAY : Math.min(to, begin + gone * 1200_000);
      tell({ kind: 'when', at, ...(year && { turned: begin + days * DAY * DRIFT }) });
      if (t - told > 90) {
        told = t;
        read();
      }
      if (year ? days >= 365 : at >= to) stop();
      else playing = requestAnimationFrame(frame);
    };
    playing = requestAnimationFrame(frame);
  }
  function stop(): void {
    if (!playing) return;
    cancelAnimationFrame(playing);
    playing = 0;
    // A whole number of days later, the sky is where somebody has just seen it.
    at = shown();
    turning = 0;
    run.textContent = 'Play the night';
    turn.textContent = 'Play a year';
    tell({ kind: 'when', at });
    read();
    lists();
  }

  /* Looking around ----------------------------------------------------------------------------- */

  const KINDS: Record<Thing['kind'], string> = { planet: 'Solar system', figure: 'Constellation', star: 'Star' };
  const find = finder('Find something', 'Orion, Saturn, the Big Dipper', {
    look: async (text) => (await things()).find(text).map((it) => {
      const name = it.kind === 'figure' ? called(it.figure) : it.name;
      return { says: [h('span', null, name), h('small', null, KINDS[it.kind])], does: `shows ${name}`, take: () => open(it, true) };
    }),
    none: 'Nothing up there is called that. Only the brightest stars have a name.',
    ready: () => void things().catch(() => undefined),
  });
  const held = holding(body, tell, {
    // What is behind the phone is there now.
    begin() {
      stop();
      pick(null, false);
      go(null);
    },
    sunny: () => !lamp.hidden,
    read: () => open(on, false),
  });
  const ways = h('div', { class: 'row chips', role: 'group', 'aria-label': 'Look to the' }, (['north', 'east', 'south', 'west', 'up'] as const).map((way) => key(way === 'up' ? 'Right above' : way[0]!.toUpperCase() + way.slice(1), () => tell({ kind: 'look', way }), true)));
  const show = () => tell({ kind: 'show', figures: my.figures, names: my.names, way: my.way });
  const ticks = h('div', { class: 'row' }, ([['figures', 'Lines between the stars'], ['names', 'Names'], ['way', 'The way of the sun']] as const).map(([k, text]) => tick(text, my[k], (is) => {
    my[k] = is;
    show();
  }).el));

  /* What there is to see ------------------------------------------------------------------------ */

  const tonight = h('div', { class: 'stack' });
  const next = h('div', { class: 'stack' });
  const signs = h('div', { class: 'stack' });
  const planet = (id: string): Thing => planets.find((p) => p.id === id)!;
  const row = (when: string, name: string, words: string, then: () => void) => h('li', null, h('button', { type: 'button', onclick: then }, h('span', { class: 'when' }, when), h('b', null, name), h('small', null, words)));

  function lists(): void {
    const it = settle();
    const where = spot();
    const moon = moonIn(it, where);
    const look = phase(moon?.best ?? it.middle);
    const lit = look.lit > 0.02 && look.lit < 0.98 ? ` ${plain(look.lit * 100, 0)} % of it is lit.` : '';
    const up = (high: number, way: number, best: number) => `Highest at ${time(best)}, ${Math.round(high)} degrees up in the ${compass(way)}.`;
    const evening = there(zone(), it.middle - DAY / 4).day;
    fill(tonight,
      h('h3', null, evening === there(zone(), night(now(), where).middle - DAY / 4).day ? 'Tonight' : `The night of ${date(it.middle - DAY / 4, true)}`),
      dark,
      h('ol', { class: 'stops' },
        row(moon ? span(moon, time) : 'Only by day', nameOf('moon'), `${look.name}.${lit}${moon ? ` ${up(moon.high, moon.way, moon.best)}` : ''}`, () => jump(moon?.best ?? it.middle, planet('moon'))),
        sightings(it, where).map((s) =>
          row(span(s, time), nameOf(s.id), `${bright(s.mag)}. ${up(s.high, s.way, s.best)}`, () => jump(s.best, planet(s.id))))));
    const { sign, figure } = sunIn(it.middle - DAY / 2);
    const really = shapes.find((s) => s.name === figure)!;
    const same = ({ Scorpio: 'Scorpius', Capricorn: 'Capricornus' } as Record<string, string>)[sign] ?? sign;
    fill(signs,
      h('h3', null, 'Stars and signs'),
      h('p', null, `Whoever is born on ${date(it.middle - DAY / 2)} is ${/^[AEIOU]/.test(sign) ? 'an' : 'a'} ${sign}. `, same === figure ? 'For once, that is right: the sun really stands in front of ' : 'But the sun really stands in front of ', h('button', { type: 'button', class: 'word', onclick: () => jump(noon(it), planet('sun')) }, really.kind === 'figure' ? called(really.figure) : figure), '.'),
      h('p', null, 'The signs have the names of the figures that were there more than 2,000 years ago. Since then, the axis of the earth has turned a bit further, and all of them are off by nearly one. Put your birthday in further up, and see what was behind the sun on that day.'));
    later();
  }
  const noon = ({ middle }: Night) => middle - DAY / 2 + 60_000;

  const RAIN = (s: Shower) => `Shooting stars: up to ${s.many} in an hour, for whoever gets away from the lights. Most of them at ${time(s.best)}${s.moon > 0.35 ? ', but the moon is in the way' : ''}.`;
  const much = (e: Eclipse) => (e.kind === 'total' ? 'all' : `${plain((e.much ?? 0) * 100, 0)} %`);
  /** All of that takes a moment to work out, so it waits until nobody moves the time any more. */
  const later = calm(260, () => {
    if (playing) return later();
    if (!here) return;
    const where = spot();
    const t = shown();
    const { full, empty } = phase(t);
    const all: { at: number; when?: string; el: () => HTMLElement }[] = [
      { at: full, el: () => row(date(full), 'Full moon', `At ${time(full)}.`, () => jump(moonIn(night(full, where), where)?.best ?? full, planet('moon'))) },
      { at: empty, el: () => row(date(empty), 'New moon', 'The darkest nights are around this one.', () => jump(night(empty, where).dark?.[0] ?? empty, null)) },
    ];
    const rain = shower(t, where);
    if (rain) all.push({ at: rain.best, el: () => row(date(rain.best), rain.name, RAIN(rain), () => jump(rain.best, shapes.find((s) => s.name === rain.figure)!)) });
    const sun = sunCovered(t, where);
    if (sun) all.push({ at: sun.at, el: () => row(date(sun.at, true), `The moon covers ${much(sun)} of the sun`, `From ${time(sun.from)} until ${time(sun.to)}, seen from ${named(spot())}. Never look at it without a filter that is made for that.`, () => jump(sun.at, planet('sun'))) });
    const moon = moonDark(t, where);
    if (moon) all.push({ at: moon.at, el: () => row(date(moon.at, true), `The moon goes through our shadow`, `${moon.kind === 'total' ? 'With all of it, and that makes it red' : 'But only with a part of it'}. From ${time(moon.from)} until ${time(moon.to)}.`, () => jump(moon.at, planet('moon'))) });
    fill(next, h('h3', null, 'What comes next'), h('ol', { class: 'stops' }, all.sort((a, b) => a.at - b.at).map((e) => e.el())));
  });

  const source = h('p', { class: 'source' },
    'The stars are the ones that ESA’s satellite ', link('https://www.cosmos.esa.int/web/hipparcos', 'Hipparcos'), ' has measured, and the lines between them come from ', link('https://github.com/ofrohn/d3-celestial', 'Olaf Frohn'), ' (', link('/licences.txt', 'his terms'), '). When there are shooting stars is what the ', link('https://www.imo.net/', 'International Meteor Organization'), ' says. Everything else gets worked out here, on your computer, with ', link('https://github.com/cosinekitty/astronomy', 'Astronomy Engine'), '. The moon is drawn more than twice as large as it is, because nobody believes how small it is.');

  body.append(held.strip, card.el, held.up, h('div', { class: 'stack' }, says, h('div', null, h('div', { class: 'ruler' }, strip, slider), hours), lamp, h('div', { class: 'row' }, run, turn, dusk, today)), find, h('div', { class: 'stack' }, ways, ticks), h('div', { class: 'row halves' }, field('Which night', which), picker('From where')), tonight, next, signs, source);

  /* What it is about ---------------------------------------------------------------------------- */

  function pick(it: Thing | null, turns: boolean, remember = true): void {
    on = it;
    card.show(it);
    held.about(it);
    tell({ kind: 'about', on: it, go: turns });
    read();
    // The ones without a name have no address either.
    if (remember && here) history.replaceState(history.state, '', it && !(it.kind === 'star' && !it.star.name) ? `#${it.id}` : location.pathname + location.search);
  }
  /** Somebody has touched it, or picks it further down. It is at the top of the page. */
  function open(it: Thing | null, turns: boolean): void {
    pick(it, turns);
    rise(body.closest('.place'));
    body.closest('.sheet')?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
  /** Goes to another moment, and looks at something there. */
  function jump(to: number, it: Thing | null): void {
    stop();
    at = to;
    tell({ kind: 'when', at });
    open(it, !!it);
  }

  onSpot(() => here && read());
  const wanted = async () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id || id === on?.id) return;
    all = await things();
    const it = all.at(id);
    if (here && it) open(it, true);
  };
  addEventListener('hashchange', () => here && void wanted().catch(() => undefined));
  show();

  let ticking = 0;
  return {
    here(is) {
      here = is;
      clearInterval(ticking);
      if (!is) {
        held.stop();
        return stop();
      }
      read();
      lists();
      void things().then((them) => {
        all = them;
        if (on) read();
      }, () => undefined);
      if (on && !location.hash) pick(on, false);
      void wanted().catch(() => undefined);
      ticking = window.setInterval(() => at === null && !playing && read(), 5000);
    },
    touched(id) {
      const it = all?.at(id);
      // Nobody reads while they hold up the phone. The strip says what it is.
      if (it) (held.on ? pick : open)(it, false);
    },
  };
}
