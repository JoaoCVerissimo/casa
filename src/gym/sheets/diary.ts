/** What was done so far: which days, which muscles, and how much. */
import { fill, h, key, type Kid } from '../../casa/dom';
import type { Desk, Hand } from '../../casa/desk';
import { MUSCLES } from '../coach/body';
import type { News } from '../desk';
import { ENOUGH, entries, listen, load, merge, monday, read, thisWeek, write, type Entry } from '../training/diary';
import { MUSCLE_NAMES, ZONES, type Id, type Zone } from '../training/exercises';
import { Inked } from './inked';
import { People, red, REST } from './people';
import { many } from './words';

const FACES: Record<Zone, Id> = { push: 'push-up', pull: 'bent-over-row', legs: 'squat' };
const WEEKS = 6;
const LIST = 8;
const setsOf = (e: Entry): number => Object.values(e.sets).reduce((a, b) => a + b, 0);
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export function mount({ body }: Desk<News>): Hand {
  const place = body.closest<HTMLElement>('.place')!;
  let all = false;
  let gone: Entry | null = null;

  /** The last few weeks, with somebody on every day that was a good one. */
  function calendar(diary: readonly Entry[], now: Date): Kid {
    const first = monday(now);
    first.setDate(first.getDate() - 7 * (WEEKS - 1));
    const weeks = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + w * 7 + d)));
    return h('table', { class: 'calendar' },
      h('caption', null, `The last ${WEEKS} weeks`),
      h('thead', null, h('tr', null, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => h('th', { scope: 'col' }, h('abbr', { title: d }, d[0]!))))),
      h('tbody', null, weeks.map((week) => h('tr', null, week.map((day) => {
        const done = diary.filter((e) => sameDay(new Date(e.at), day));
        const later = +day > +now;
        const label = done.map((e) => `${ZONES[e.zone].name}, ${many(e.minutes, 'minute')}`).join('. ');
        return h('td', { class: [sameDay(day, now) && 'today', later && 'later'].filter(Boolean).join(' '), title: label },
          h('span', null, day.getDate() === 1 || (day === weeks[0]![0]) ? day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : day.getDate()),
          !!done.length && [new Inked(FACES[done.at(-1)!.zone], 52, 40).el, h('span', { class: 'aside' }, label)]);
      })))));
  }

  /** How much each muscle has had, as a table whose cells are bars. */
  function bars(diary: readonly Entry[], now: Date): Kid {
    const had = load(diary, now);
    const most = Math.max(ENOUGH * 2, ...Object.values(had));
    const people = new People();
    people.paint((m) => (had[m] ? red(had[m] / (ENOUGH * 2)) : REST));
    const share = (n: number) => (n / most).toFixed(4);
    return [
      h('h3', null, 'The last seven days'),
      h('div', { class: 'row week' }, people.el, h('table', { class: 'bars', style: `--enough: ${share(ENOUGH)}` },
        h('caption', null, `Sets for each muscle. The line is at ${ENOUGH} hard ones, which is enough to get somewhere. Ten or more are better for growing.`),
        h('tbody', null, MUSCLES.map((m) => h('tr', null, h('th', { scope: 'row' }, MUSCLE_NAMES[m]), h('td', null, h('i', { style: `--share: ${share(had[m] ?? 0)}` }), h('span', null, String(had[m] ?? 0).replace('.5', '½').replace(/^0½/, '½')))))),
      )),
    ];
  }

  /** Every workout, the latest first. */
  function past(diary: readonly Entry[]): Kid {
    const latest = [...diary].reverse();
    return [
      h('h3', null, 'Every workout'),
      gone && h('p', null, 'It’s gone. ', key('Put it back', () => {
        const back = gone!;
        gone = null;
        write(merge(entries(), [back]));
      }, true)),
      h('table', { class: 'past' },
        h('thead', { class: 'aside' }, h('tr', null, ['Day', 'What', 'Time', 'Sets', 'Remove'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, latest.slice(0, all ? undefined : LIST).map((e) => {
          const day = DAY.format(new Date(e.at));
          return h('tr', null, h('td', null, day), h('td', null, ZONES[e.zone].name), h('td', { class: 'number' }, `${e.minutes} min`), h('td', { class: 'number' }, many(setsOf(e), 'set')),
            h('td', { class: 'number' }, h('button', {
              type: 'button', class: 'plain', 'aria-label': `Remove ${ZONES[e.zone].name} on ${day}`,
              onclick: () => {
                gone = e;
                write(entries().filter((x) => x.at !== e.at));
              },
            }, 'Remove')));
        })),
      ),
      latest.length > LIST && !all && key(`Show all ${latest.length}`, () => {
        all = true;
        show();
      }, true),
    ];
  }

  const file = h('input', {
    type: 'file', accept: 'application/json,.json', class: 'aside', tabIndex: -1, 'aria-hidden': 'true',
    onchange: async () => {
      const [it] = file.files ?? [];
      file.value = '';
      if (!it) return;
      const got = read(await it.text().catch(() => null));
      const before = entries().length;
      if (got.length) write(merge(entries(), got));
      said.textContent = got.length ? `${many(entries().length - before, 'new workout')} from ${it.name}.` : `There is no diary in ${it.name}.`;
    },
  });
  const said = h('p', { 'aria-live': 'polite' });
  function take(): void {
    const url = URL.createObjectURL(new Blob([JSON.stringify(entries(), null, 1)], { type: 'application/json' }));
    h('a', { href: url, download: 'gym-diary.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const page = h('div', { class: 'stack' });
  const saveKey = key('Save it as a file', take, true);
  const low = h('div', { class: 'stack' }, h('p', { class: 'source' }, 'All of this is kept in this browser. It only goes anywhere else in a file, or in the trunk of the workshop.'), h('div', { class: 'row' }, saveKey, key('Read one', () => file.click(), true), file), said);

  function show(): void {
    const now = new Date();
    const diary = entries();
    const minutes = diary.reduce((sum, e) => sum + e.minutes, 0);
    const hours = Math.floor(minutes / 60);
    saveKey.hidden = !diary.length;
    fill(page, diary.length
      ? [
          h('p', { class: 'sum' }, `${many(thisWeek(diary, now).length, 'workout')} this week, and ${diary.length} in all. That makes ${hours ? `${many(hours, 'hour')} and ` : ''}${many(minutes % 60, 'minute')}.`),
          calendar(diary, now),
          bars(diary, now),
          past(diary),
        ]
      : [
          gone && h('p', null, 'It’s gone. ', key('Put it back', () => {
            const back = gone!;
            gone = null;
            write(merge(entries(), [back]));
          }, true)),
          h('p', null, 'Nothing in here yet. Everything you finish gets written down: the day, the muscles, and how long it took.'),
          h('p', null, h('a', { class: 'key', href: place.dataset.workout }, 'Today’s workout')),
        ]);
  }

  body.append(page, low);
  show();
  listen(show);
  return { here: (on) => on && show() };
}
