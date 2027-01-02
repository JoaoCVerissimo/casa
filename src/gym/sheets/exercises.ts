/** Every exercise there is, by muscle. The coach shows whichever is opened. */
import { calmly, choice, fill, h } from '../../casa/dom';
import type { Desk, Hand } from '../../casa/desk';
import { keep } from '../../casa/keep';
import type { Muscle } from '../coach/body';
import type { News } from '../desk';
import { every, exercise, EXERCISES, isId, MUSCLE_NAMES, type Group, type Id } from '../training/exercises';
import { suits } from '../training/session';
import { People, red, REST } from './people';
import { how, Row, watch } from './row';
import { and, capital, LEVELS, many, muscles, needs } from './words';

const ALL = Object.keys(EXERCISES) as Id[];
/** The parts of the list, and what belongs to each. */
const PARTS: readonly (readonly [title: string, groups: readonly Group[]])[] = [
  ['Push', ['chest', 'shoulders', 'triceps']],
  ['Pull', ['back', 'rear', 'biceps', 'lower', 'grip']],
  ['Legs', ['squat', 'hinge', 'lunge', 'glutes', 'calves']],
  ['The middle', ['core', 'side']],
  ['Out of breath', ['pulse']],
];
const partOf = (id: Id): string | undefined => PARTS.find(([, groups]) => groups.some((g) => every(g).includes(id)))?.[0];
/** What is not part of any circle, but opens or closes the day. Those that calm down come last in the list. */
const CALM = ALL.slice(ALL.indexOf('child'));

export function mount({ body, tell }: Desk<News>): Hand {
  const kept = keep('list', { dumbbells: true, impact: true, hands: true }, 'gym');
  let muscle: Muscle | 'all' = 'all';
  let here = false;
  let open: Row | null = null;
  /** The one from the address. It is in the list even if it needs something that nobody has. */
  let wanted: Id | null = null;
  const rows = new Map<Id, Row>();

  const people = new People((m) => {
    names.value = muscle = m === muscle ? 'all' : m;
    show(true);
  });
  const names = choice<Muscle | 'all'>('Muscle', [['all', 'Everything'], ...(Object.entries(MUSCLE_NAMES) as [Muscle, string][])], muscle, (m) => {
    muscle = m;
    show(true);
  });
  names.el.classList.add('loose');
  const yesNo = (label: string, what: 'dumbbells' | 'impact' | 'hands', title = '') =>
    choice<'yes' | 'no'>(label, [['yes', 'With'], ['no', 'Without', title]], kept[what] ? 'yes' : 'no', (v) => {
      kept[what] = v === 'yes';
      show();
    }, true).el;
  const count = h('p', { 'aria-live': 'polite' });
  const list = h('div', { class: 'plan' });

  /** The coach shows an exercise, or where a muscle is, or nothing. */
  function ask(): void {
    if (!here) return;
    if (open) tell({ show: open.id });
    else tell({ show: null, muscle: muscle === 'all' ? undefined : muscle });
  }

  function toggle(row: Row): void {
    const on = !row.open;
    if (open && open !== row) open.open = false;
    row.open = on;
    open = on ? row : null;
    if (location.hash && !(on && row.id === wanted)) history.replaceState(history.state, '', location.pathname + location.search);
    ask();
  }
  const rowOf = (id: Id): Row => {
    let row = rows.get(id);
    if (!row) {
      const more = () => {
        const { helps, level } = exercise(id);
        const all = needs([id]);
        return [
          how(id, kept),
          h('p', { class: 'source' }, `${LEVELS[level]}.${all ? ` You need ${all}.` : ''}${helps ? ` It works the ${and(helps.map((m) => MUSCLE_NAMES[m].toLowerCase()))} a bit as well.` : ''}`),
          h('p', null, watch(id)),
        ];
      };
      rows.set(id, (row = new Row(id, { toggle, more }, muscles(id))));
      row.note = ['', 'easy', '', 'hard'][exercise(id).level]!;
    }
    return row;
  };

  function show(asked = false): void {
    const fit = ALL.filter((id) => suits(id, kept) || id === wanted);
    const section = (title: string, ids: readonly Id[]) => !!ids.length && [h('h3', null, title), h('ol', { class: 'moves' }, ids.map((id) => rowOf(id).el))];
    if (muscle === 'all') {
      const left = fit.filter((id) => !partOf(id));
      count.textContent = `${many(fit.length, 'exercise')}.`;
      fill(list,
        PARTS.map(([title]) => section(title, fit.filter((id) => partOf(id) === title))),
        section('To warm up', left.filter((id) => !CALM.includes(id))),
        section('To calm down', left.filter((id) => CALM.includes(id))),
      );
    } else {
      const m = muscle;
      const [works, helps] = [fit.filter((id) => exercise(id).works.includes(m)), fit.filter((id) => exercise(id).helps?.includes(m))];
      const name = MUSCLE_NAMES[m].toLowerCase();
      count.textContent = `${works.length} for the ${name}, and ${helps.length} more that help.`;
      fill(list, section(capital(`For the ${name}`), works), section('They help as well', helps));
    }
    people.paint((m) => (m === muscle ? red(1) : REST));
    if (open && !open.el.isConnected) {
      open.open = false;
      open = null;
      asked = true;
    }
    if (open) open.refresh();
    if (asked) ask();
  }

  body.append(h('div', { class: 'row chart-row' }, people.el, h('div', { class: 'stack' }, h('div', { class: 'row' }, yesNo('Dumbbells', 'dumbbells'), yesNo('Impact', 'impact'), yesNo('Hands', 'hands', 'Nothing to hold, and nothing to lean on with them')), count)), names.el, list);
  show();

  /** Somebody came for one of them. */
  function read(): void {
    const id = location.hash.slice(1);
    if (!here || !isId(id)) return;
    wanted = id;
    names.value = muscle = 'all';
    show();
    const row = rowOf(id);
    if (!row.open) toggle(row);
    row.el.scrollIntoView({ block: 'center', behavior: calmly() ? 'auto' : 'smooth' });
    row.button.focus({ preventScroll: true });
  }
  addEventListener('hashchange', read);

  return {
    here(on) {
      here = on;
      if (on) ask();
      else tell({ show: null });
      if (on) read();
    },
  };
}
