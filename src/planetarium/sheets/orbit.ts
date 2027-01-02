import type { Desk } from '../../casa/desk';
import { choice, field, fill, h, key, svg } from '../../casa/dom';
import { Screening } from '../../casa/screening';
import { now } from '../../lib/now';
import { many, plain } from '../../lib/numbers';
import { dated } from '../../lib/written';
import type { News, Told } from '../desk';
import { flow } from '../flow';
import { local, named, onSpot, picker, spot } from '../ground';
import { type Flight, flown, lately } from '../live/launches';
import { type Person, people } from '../live/people';
import { above, CAMERA, type Group, lookAt, type Pass, passes, type Path, paths, station, sunny } from '../live/satellites';
import { whereabouts } from '../live/whereabouts';
import { byLaunch, claimed } from '../live/whose';
import { under } from '../sky/heaven';
import { land } from '../sky/coasts';
import { compass } from '../words';

type Which = 'iss' | 'tiangong' | 'hubble' | 'new';
const NAMES: Record<Which, string> = { iss: 'The space station', tiangong: 'Tiangong', hubble: 'Hubble', new: 'The new ones' };
const ABOUT: Record<Exclude<Which, 'new'>, string> = {
  iss: 'As large as a football field, and somebody has lived on it all the time since November 2000. When it comes by, it is about as bright as Venus.',
  tiangong: 'The Chinese space station. Its name means palace in the sky. It never gets further north than 41 degrees, and that is just enough to come by right above Lisbon.',
  hubble: 'The telescope has been up there since April 1990. It never gets further north than 28 degrees, so from Lisbon it is low in the south, if at all.',
};
const HOURS = 24 * 10;

/** The way it takes across the sky, on a small round map: north is up, and east is on the left, as on every map that somebody holds over their head. */
function map(path: Path, pass: Pass, look: (path: Path, ms: number) => { up: number; from: number } | null): SVGSVGElement {
  const at = (ms: number): [number, number] | null => {
    const it = look(path, ms);
    if (!it) return null;
    const r = (1 - Math.max(0, it.up) / 90) * 30;
    const a = (it.from * Math.PI) / 180;
    return [32 - Math.sin(a) * r, 32 - Math.cos(a) * r];
  };
  const line = (from: number, to: number) => {
    const all = Array.from({ length: 25 }, (_, i) => at(from + ((to - from) * i) / 24)).filter((p) => !!p);
    return all.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  };
  return svg('svg', { viewBox: '0 0 64 64', class: 'overhead', 'aria-hidden': 'true' },
    svg('circle', { cx: 32, cy: 32, r: 30, class: 'night' }),
    svg('circle', { cx: 32, cy: 32, r: 15, class: 'half' }),
    svg('path', { d: line(pass.rise, pass.set), class: 'dark' }),
    pass.seen && svg('path', { d: line(...pass.seen), class: 'lit' }),
  );
}

export function mount({ body, tell }: Desk<News['orbit']>): Told {
  let which: Which = 'iss';
  let on: Path | null = null;
  let mine: Path[] = [];
  /** A launch, if somebody has come here to look for it: the year and the number, or how the Launch Library calls it. */
  let wanted = '';

  const pick = choice<Which>('What to follow', (['iss', 'tiangong', 'hubble', 'new'] as const).map((w) => [w, NAMES[w]] as const), which, (v) => {
    which = v;
    void load();
  });
  const says = h('p', { role: 'status', hidden: true });
  const over = h('h3', { class: 'over' });
  const about = h('p');
  const cells = { high: h('strong'), fast: h('strong'), round: h('strong'), light: h('strong') };
  const figures = h('dl', { class: 'figures' }, h('div', null, h('dt', null, 'Above the ground'), h('dd', null, cells.high)), h('div', null, h('dt', null, 'Speed'), h('dd', null, cells.fast)), h('div', null, h('dt', null, 'Once around in'), h('dd', null, cells.round)), h('div', null, h('dt', null, 'Up there it is'), h('dd', null, cells.light)));
  const pace = choice('How fast the time goes', [['1', 'As it is'], ['60', 'A minute in a second'], ['600', 'Ten minutes']], '1', (v) => {
    flow.pace = Number(v);
    tick();
  });
  /** Only for whoever has turned the globe away from it. */
  const back = key('Turn the globe back to it', () => {
    back.hidden = true;
    tell({ paths: mine, first: on, follow: true });
  }, true);
  back.hidden = true;
  const some = h('select', { onchange: () => follow(mine.find((p) => String(p.id) === some.value) ?? null) });
  const each = field('Follow', some);
  const others = h('div', { class: 'stack', hidden: true });
  const when = h('div', { class: 'stack' });
  const list = h('ul', { class: 'passes' });
  const looks = h('p', { role: 'status' });
  const film = new Screening();
  const crew = h('div', { class: 'stack' });
  const source = h('p', { class: 'source' });
  fill(when, h('h3', null, 'When to look up'), picker(), looks, list);
  body.append(pick.el, says, others, over, about, figures, h('div', { class: 'row' }, pace.el, back), when, film.el, crew, source);

  let ticking = 0;
  function tick(): void {
    clearTimeout(ticking);
    if (!on) return;
    const ms = flow.at();
    const it = above(on, ms);
    if (!it) {
      over.textContent = 'It has come down by now';
      figures.hidden = true;
      return;
    }
    figures.hidden = false;
    over.textContent = `Right now above ${whereabouts(it, land)}`;
    if (flow.pace !== 1) over.textContent = `${dated(ms, { hour: '2-digit', minute: '2-digit' })}: above ${whereabouts(it, land)}`;
    cells.high.textContent = `${plain(it.high, 0)} km`;
    cells.fast.textContent = `${plain(Math.round(it.fast / 100) * 100, 0)} km/h`;
    const minutes = 1440 / on.often;
    cells.round.textContent = minutes < 180 ? `${plain(minutes, 0)} minutes` : `${plain(minutes / 60, 1)} hours`;
    cells.light.textContent = sunny(it, under(ms)) ? 'day' : 'night';
    ticking = window.setTimeout(tick, flow.pace === 1 ? 1000 : 250);
  }

  let turn = 0;
  /** Works out when it comes by. That takes a moment, so everything else goes first. */
  function look(): void {
    const mine = ++turn;
    const path = on;
    fill(list);
    looks.hidden = false;
    looks.textContent = 'Working it out…';
    if (!path) return;
    setTimeout(() => {
      if (mine !== turn) return;
      const at = spot();
      const begin = now();
      const all = passes(path, at, begin, HOURS, under);
      const seen = all.filter((p) => p.seen);
      const time = (ms: number) => local(ms, { hour: '2-digit', minute: '2-digit' });
      const day = (ms: number) => local(ms, { weekday: 'long', day: 'numeric', month: 'long' });
      looks.textContent = seen.length
        ? `It can be seen from ${named(at)} ${seen.length === 1 ? 'once' : many(seen.length, 'time')} in the next ten days: when it is dark down here, and the sun still shines up there. It looks like a star that crosses the sky in a few minutes, without any blinking.`
        : all.length
          ? `It comes by ${many(all.length, 'time')} in the next ten days, but never when it is dark over ${named(at)} and the sun still shines up there. So there is nothing to see until then.`
          : `In the next ten days, it does not get far enough above the horizon to be seen from ${named(at)}.`;
      fill(list, seen.slice(0, 8).map((p) => h('li', null, map(path, p, sight), h('div', null,
        h('b', null, `${day(p.seen![0])}, ${time(p.seen![0])}`),
        h('span', null, `From the ${compass(sight(path, p.seen![0])!.from)}, up to ${plain(p.up, 0)}° in the ${compass(p.ways[1])}. ${p.seen![1] < p.set - 20_000 ? `At ${time(p.seen![1])} it goes out, in the ${compass(sight(path, p.seen![1])!.from)}.` : `Gone at ${time(p.seen![1])}, in the ${compass(p.ways[2])}.`}`)))));
    }, 60);
  }
  const sight = (path: Path, ms: number) => {
    const it = above(path, ms);
    return it && lookAt(spot(), it);
  };

  function follow(path: Path | null): void {
    on = path;
    tell({ paths: mine, first: path, follow: true });
    back.hidden = true;
    for (const it of [over, figures, when, pace.el]) it.hidden = !path;
    about.textContent = which === 'new' ? (path ? `${path.name[0]}${path.name.slice(1)} is number ${path.id} in the catalogue.` : '') : ABOUT[which];
    about.hidden = !about.textContent;
    tick();
    look();
  }

  let asked = 0;
  async function load(): Promise<void> {
    const me = ++asked;
    says.hidden = true;
    others.hidden = which !== 'new';
    film.offer(which === 'iss' ? { id: CAMERA, label: 'Look down from there', by: 'Live pictures from a camera of Sen, on the outside of the station.' } : null);
    const group: Group = which === 'hubble' ? 'hubble' : which === 'new' ? 'new' : 'stations';
    try {
      const got = await paths(group).catch((why) => {
        if (which === 'iss') return station();
        throw why;
      });
      if (me !== asked) return;
      const { it, at, old } = got;
      if (which === 'new') await fresh(it, me);
      else {
        const id = { iss: 25544, tiangong: 48274, hubble: 20580 }[which];
        const own = it.find((p) => p.id === id) ?? null;
        mine = own ? [own] : [];
        follow(own);
      }
      const days = on ? (now() - on.epoch) / 86_400_000 : 0;
      fill(source, 'The paths come from ', h('a', { href: 'https://celestrak.org', target: '_blank', rel: 'noopener' }, 'CelesTrak'), `. Where that is now gets worked out here, on your computer. Asked on ${dated(at, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}${old ? ', because nobody answers right now' : ''}.${days > 7 ? ' That is a while ago, so all of this can be off by some minutes.' : ' When it comes by can still change by a minute or so, for example when the station moves out of the way of something.'}`);
    } catch (why) {
      if (me !== asked) return;
      console.info(why);
      mine = [];
      follow(null);
      says.hidden = false;
      says.textContent = 'CelesTrak does not answer, and without it nobody in here knows where that is. It only wants to be asked every two hours, so try again later.';
    }
  }

  /** What has been launched in the last month, launch by launch. */
  async function fresh(all: Path[], me: number): Promise<void> {
    // Some of them only got a new number, but have been up there for years.
    const by = byLaunch(all.filter((p) => Number(p.number.slice(0, 4)) >= new Date(now()).getFullYear() - 1));
    // Whoever comes from a launch has just seen the last ten, and that one may be too new for the long list.
    const lists = await Promise.allSettled(wanted ? [flown(), lately()] : [lately()]);
    const launches: Flight[] = [];
    // If nobody answers, the first name on the list has to do.
    for (const l of lists.flatMap((a): Flight[] => (a.status === 'fulfilled' ? a.value.it : []))) if (!launches.some(({ id }) => id === l.id)) launches.push(l);
    if (me !== asked) return;
    const whose = claimed(launches, by);
    const numbers = [...by.keys()].sort().reverse();
    const nameOf = (n: string) => whose.get(n)?.name ?? by.get(n)![0]!.name;
    // Whoever comes from a launch wants to see what that one has taken up there, whatever number somebody has guessed for it.
    const theirs = launches.find((l) => l.id === wanted || l.number === wanted);
    const right = theirs ? [...whose].find(([, l]) => l === theirs)?.[0] : wanted;
    const lost = !!wanted && !(right && by.has(right));
    const wrong = lost && !!theirs?.number && by.has(theirs.number);
    let number = !lost && right ? right : (numbers.find((n) => by.get(n)!.length > 5) ?? numbers[0] ?? '');
    const launch = h('select', { onchange: () => show(launch.value) }, numbers.map((n) => h('option', { value: n }, `${nameOf(n)} (${many(by.get(n)!.length, 'object')})`)));
    const show = (n: string) => {
      number = n;
      mine = by.get(n) ?? [];
      launch.value = n;
      fill(some, mine.map((p) => h('option', { value: String(p.id) }, p.name)));
      each.hidden = mine.length < 2;
      follow(mine[0] ?? null);
    };
    fill(others,
      lost && h('p', { role: 'status' }, wrong
        ? `The Launch Library thinks that ${theirs.name} got the number ${theirs.number}. But whatever has that number does not come by where that one took off, so it has to be something else. The right one is not in the catalogue yet. Here is what else is new.`
        : `Nobody has catalogued yet what ${theirs?.name ?? 'that one'} has taken up there. That can take a day or two. Here is what else is new.`),
      h('p', null, 'Everything that has been launched in the last month and is still up there: satellites, and what is left of the rockets.'),
      field('Launch', launch), each);
    show(number);
  }

  let crewed = false;
  async function up(): Promise<void> {
    if (crewed) return;
    crewed = true;
    try {
      const { it } = await people();
      const since = (p: Person) => (p.since ? dated(p.since, { day: 'numeric', month: 'long' }) : '');
      fill(crew, it.length > 0 && [h('h3', null, `${many(it.length, 'person', 'people')[0]!.toUpperCase()}${many(it.length, 'person', 'people').slice(1)} up there`), h('ul', { class: 'crew' }, it.map((p) => h('li', null, h('b', null, p.name), h('span', null, [p.by, since(p) && `since ${since(p)}`].filter(Boolean).join(', ')))))]);
    } catch (why) {
      console.info(why);
      crewed = false;
    }
  }

  /** Somebody comes from a launch, and wants to know where that is now. */
  const address = () => {
    const number = /^#(\d{4}-\d{3}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/.exec(location.hash)?.[1];
    if (!number || number === wanted) return false;
    wanted = number;
    which = pick.value = 'new';
    return true;
  };
  onSpot(() => {
    if (here) {
      tell({ paths: mine, first: on, follow: false });
      look();
    }
  });

  let here = false;
  return {
    here(is) {
      here = is;
      clearTimeout(ticking);
      if (!is) {
        flow.pace = 1;
        pace.value = '1';
        wanted = '';
        return film.leave();
      }
      address();
      void load();
      void up();
    },
    touched() {
      back.hidden = !on;
    },
  };
}
