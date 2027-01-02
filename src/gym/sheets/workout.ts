/** Today's workout: what to train, for how long, and with what. It becomes a clock once somebody starts. */
import { choice, fill, h, key, unique, type Kid } from '../../casa/dom';
import type { Desk, Hand } from '../../casa/desk';
import { whenever } from '../../casa/keep';
import { loudspeakers } from '../../casa/loud';
import type { News } from '../desk';
import { due, entries, lastOf, load, listen, thisWeek, write, type Entry } from '../training/diary';
import { exercise, MUSCLE_NAMES, ZONES, type Id, type Zone } from '../training/exercises';
import { instead, MINUTES, plan, type Pick, type Plan, type Wish } from '../training/session';
import { wish as kept } from '../training/wish';
import { INKS, type Inks } from '../coach/ink';
import { Inked } from './inked';
import { hush, settings } from './noise';
import { People, red, REST } from './people';
import { how, Row, watch } from './row';
import { forget, halfway, Run } from './run';
import { sources } from './sources';
import { ago, capital, lasting, many, needs, pair } from './words';

/** On leather instead of paper. */
const NIGHT: Inks = { body: '#f6e8cb', far: '#b79a76', work: '#e2523d', help: '#dd9560', paper: '#48291a', thing: '#94714a' };
/** What each part looks like at a glance. */
const FACES: Record<Zone, Id> = { push: 'push-up', pull: 'bent-over-row', legs: 'squat' };
const SPARING: Record<Zone, Id> = { push: 'squeeze-and-lift', pull: 'lying-w', legs: 'squat' };
/** Whoever comes with this at the end of the address gets the plan for hands that need a rest. */
const HANDS = '#hands';

export function mount({ body, tell }: Desk<News>): Hand {
  loudspeakers();
  let zone = due(entries());
  /** Somebody has chosen it, so it does not change by itself anymore. */
  let chosen = false;
  let today: Plan;
  let here = false;

  /* For whom ------------------------------------------------------------------------------------ */

  const kinds = choice<'usual' | 'hands'>('Which kind of plan', [['usual', 'The usual'], ['hands', 'Easy on the hands']], kept.hands ? 'usual' : 'hands', (kind) => spare(kind === 'hands'));
  kinds.el.classList.add('kinds');
  /** From one kind of plan to the other. What is open says things that only count for this one. */
  function spare(on: boolean): void {
    kept.hands = !on;
    if (!on && location.hash === HANDS) history.replaceState(history.state, '', location.pathname + location.search);
    faced();
    show();
    demo(today.blocks[0]!.picks[0]!.id);
  }
  function faced(): void {
    kinds.value = kept.hands ? 'usual' : 'hands';
    if (open) open.open = false;
    open = null;
    rows.clear();
    for (const { id, figure } of cards) figure.show((kept.hands ? FACES : SPARING)[id]);
  }
  function asked(): void {
    if (here && !run.on && location.hash === HANDS && kept.hands) spare(true);
  }

  /* What to train ----------------------------------------------------------------------------- */

  const cards = (Object.keys(ZONES) as Zone[]).map((id) => ({ id, figure: new Inked((kept.hands ? FACES : SPARING)[id], 138, 92), when: h('small') }));
  const zones = choice<Zone>('What to train', cards.map(({ id, figure, when }) => [id, h('span', { class: 'card' }, figure.el, h('b', null, ZONES[id].name), h('small', null, ZONES[id].about), when)] as const), zone, (to) => {
    zone = to;
    chosen = true;
    cards.find((c) => c.id === to)!.figure.play(2);
    show();
    demo(today.blocks[0]!.picks[0]!.id);
  });
  zones.el.classList.add('zones');
  for (const { figure } of cards) {
    const label = figure.el.closest('label')!;
    label.addEventListener('pointerenter', () => figure.play());
    label.addEventListener('pointerleave', () => figure.rest());
  }

  /* For how long, and with what ----------------------------------------------------------------- */

  const long = h('output', { class: 'minutes' });
  const slider = h('input', {
    type: 'range', class: 'level time', id: unique('minutes'), min: String(MINUTES.least), max: String(MINUTES.most), step: String(MINUTES.step), value: String(kept.minutes),
    oninput: () => {
      kept.minutes = Number(slider.value);
      show();
    },
  });
  const yesNo = (label: string, what: 'dumbbells' | 'impact', title: [string, string]) =>
    choice<'yes' | 'no'>(label, [['yes', 'With', title[0]], ['no', 'Without', title[1]]], kept[what] ? 'yes' : 'no', (v) => {
      kept[what] = v === 'yes';
      show();
    }, true);
  const dumbbells = yesNo('Dumbbells', 'dumbbells', ['', '']);
  const impact = yesNo('Impact', 'impact', ['With jumps', 'Easy on the joints']);
  const extras = h('div', { class: 'row' }, dumbbells.el, impact.el);
  const gentle = h('p', { class: 'source' }, 'No jumps, and nothing that is rough on loose joints. Every exercise tells what to mind.');
  const easy = h('p', { class: 'care' }, 'Nothing in here puts weight on the palms, needs a grip or bends the wrists back, and nothing jumps. Stop if a hand hurts, tingles or goes numb. Before the first time, show the list to a doctor or a physiotherapist who knows those hands.');
  const hard = h('p');

  /* The plan ------------------------------------------------------------------------------------ */

  const start = key('Start', () => begin(today));
  start.classList.add('large');
  const sum = h('p', { class: 'sum' });
  const list = h('div', { class: 'plan' });
  const rows = new Map<string, Row>();
  let open: Row | null = null;

  /** Has the coach show something. */
  function demo(id: Id): void {
    if (here && !run.on) tell({ show: id });
  }

  function toggle(row: Row): void {
    const on = !row.open;
    if (open && open !== row) open.open = false;
    row.open = on;
    open = on ? row : null;
    if (on) demo(row.id);
  }

  /** A row, the same one as before if there was one. */
  function rowOf(part: string, id: Id, note: string, more: (row: Row) => Kid): Row {
    const name = `${part} ${id}`;
    let row = rows.get(name);
    if (!row) rows.set(name, (row = new Row(id, { toggle, more })));
    row.note = note;
    return row;
  }

  /** What there is to know about one of them, and what could be done instead. */
  function details(pick: Pick | null, id: Id): Kid {
    const it = exercise(id);
    const taken = today.blocks.flatMap((b) => b.picks.map((p) => p.id));
    const others = pick ? instead(pick, today.wish, taken) : [];
    const kg = unique('kg');
    return [
      how(id, today.wish),
      it.needs?.includes('dumbbells') && h('p', { class: 'weigh' },
        h('label', { for: kg }, 'My weight'),
        h('input', {
          id: kg, inputMode: 'decimal', autocomplete: 'off', value: String(kept.weights[id] ?? ''), size: 4,
          onchange: (e) => {
            const n = Number((e.target as HTMLInputElement).value.replace(',', '.'));
            kept.weights = { ...kept.weights, [id]: n > 0 && n < 500 ? Math.round(n * 10) / 10 : undefined };
            (e.target as HTMLInputElement).value = String(kept.weights[id] ?? '');
          },
        }), `kg${pair(id) ? ' each' : ''}. The right one makes the last few hard.`),
      !!others.length && h('div', { class: 'others' }, h('p', null, 'Or something else instead:'), h('div', { class: 'row chips' }, others.map((o) => {
        const it = key([exercise(o.id).name, ' ', h('small', null, o.than === 'as hard' ? '' : o.than)], () => swap(pick!, o.id), true);
        return it;
      }))),
      h('p', null, watch(id)),
    ];
  }

  function swap({ first, id }: Pick, to: Id): void {
    const swaps = { ...kept.swaps };
    // Back to what it was before is no swap at all.
    if (to === first) delete swaps[first];
    else swaps[first] = to;
    kept.swaps = swaps;
    if (open) open.open = false;
    open = null;
    show();
    const row = [...rows].find(([name, r]) => r.id === to && name.startsWith('circle') && r.el.isConnected)?.[1];
    if (!row) return;
    toggle(row);
    row.button.focus({ preventScroll: true });
    row.el.classList.add('new');
    setTimeout(() => row.el.classList.remove('new'), 900);
    rows.delete(`circle ${id}`);
  }

  const wish = (): Wish => ({ zone, minutes: kept.minutes, dumbbells: kept.dumbbells, impact: kept.impact, hands: kept.hands });

  function show(): void {
    today = plan(wish(), { done: entries().filter((e) => e.zone === zone).length, swaps: kept.swaps });
    const { blocks, warm, cool, work, side, rest } = today;
    const picks = blocks.flatMap((b) => b.picks);
    long.textContent = `${today.wish.minutes} minutes`;
    slider.setAttribute('aria-valuetext', `${today.wish.minutes} minutes`);
    slider.style.setProperty('--share', String((today.wish.minutes - MINUTES.least) / (MINUTES.most - MINUTES.least)));
    gentle.hidden = kept.impact || !kept.hands;
    extras.hidden = !kept.hands;
    easy.hidden = kept.hands;
    hard.textContent = kept.hands
      ? 'By the end of each set it should be hard, with about two or three more left in you.'
      : 'Without weights it is you who makes it hard. Press about seven out of ten, never as much as you can, and keep breathing. The slower you move, the more you need.';
    const all = needs(today.steps.map((s) => s.id));
    fill(sum,
      `${many(picks.length, 'exercise')}, ${many(blocks[0]!.rounds, 'round')}. ${work} seconds of work, then ${rest} to rest.`,
      all && ` You need ${all}.`,
    );
    const section = (title: string, text: string, items: Row[]) => [
      h('h3', null, title, ' ', h('small', null, text)),
      h('ol', { class: 'moves' }, items.map((r) => r.el)),
    ];
    const seconds = (s: { seconds: number }[]) => s.reduce((t, x) => t + x.seconds, 0);
    fill(list,
      section('Warm-up', lasting(seconds(warm)), warm.map((w) => rowOf('warm', w.id, `${w.seconds} s`, (r) => details(null, r.id)))),
      blocks.map((b, i) => section(
        blocks.length > 1 ? (i ? 'Second circle' : 'First circle') : 'The circle',
        `${many(b.rounds, 'round')}, one after the other`,
        b.picks.map((p) => rowOf('circle', p.id, exercise(p.id).sides ? `2 × ${side} s` : `${work} s`, () => details(pickOf(p.id), p.id))),
      )),
      !!cool.length && section('Cool-down', lasting(seconds(cool)), cool.map((c) => rowOf('cool', c.id, exercise(c.id).sides ? `2 × ${Math.floor(c.seconds / 2)} s` : `${c.seconds} s`, (r) => details(null, r.id)))),
    );
    // What is open may offer other things now.
    if (open?.el.isConnected) open.refresh();
    else if (open) {
      open.open = false;
      open = null;
      demo(picks[0]!.id);
    }
    for (const { id, figure } of cards) figure.ink(id === zone ? NIGHT : INKS);
  }
  const pickOf = (id: Id): Pick => today.blocks.flatMap((b) => b.picks).find((p) => p.id === id)!;

  /** When each part was done, and which one is waiting the longest. */
  function remember(): void {
    const all = entries();
    const next = due(all);
    if (!chosen && !run.on) zones.value = zone = next;
    for (const { id, when } of cards) {
      const last = lastOf(all, id);
      when.textContent = id === next && all.length ? 'It’s its turn' : last ? capital(ago(last.at)) : all.length ? 'Not yet' : '';
    }
  }

  /* Somebody stopped in the middle of it ---------------------------------------------------------- */

  const again = h('div', { class: 'again', hidden: true });
  function offer(): void {
    const it = halfway();
    again.hidden = !it || run.on;
    if (!it) return;
    fill(again, h('p', null, `You stopped in the middle of ${ZONES[it.plan.wish.zone].name.toLowerCase()} day, with ${lasting(Math.ceil(it.left / 30) * 30)} left.`), h('div', { class: 'row' }, key('Go on', () => begin(it.plan, true)), key('Forget it', () => {
      forget();
      again.hidden = true;
      start.focus({ preventScroll: true });
    }, true)));
  }

  /* Off we go --------------------------------------------------------------------------------------- */

  const planner = h('div', { class: 'stack' },
    again,
    kinds.el,
    easy,
    zones.el,
    h('div', { class: 'field how-long' }, h('label', { for: slider.id }, 'How long do you have?'), long, slider, h('p', { class: 'scale', 'aria-hidden': 'true' }, [10, 20, 30, 40, 50, 60].map((n) => h('span', null, n)))),
    extras,
    gentle,
    h('div', { class: 'off' }, start, sum),
    hard,
    list,
    h('div', { class: 'low sounds' }),
    h('p', { class: 'source' }, 'I’m neither a coach nor a doctor, and these plans are the same for everybody. If something hurts, stop, and ask somebody who knows your body.'),
    sources(),
  );
  const after = h('div', { class: 'stack after', hidden: true });
  const run = new Run(tell, (id) => kept.weights[id], (entry, whole) => {
    chosen = false;
    if (entry) write([...entries(), entry]);
    sheet.classList.remove('running');
    hushed();
    if (entry) done(entry, whole);
    else back();
  });
  const sheet = body.closest<HTMLElement>('.sheet')!;
  const place = body.closest<HTMLElement>('.place')!;
  const sounds = planner.querySelector('.sounds')!;
  /** The switches for the sounds come back to the plan. */
  const hushed = () => sounds.append(settings);

  function begin(it: Plan, goOn = false): void {
    today = it;
    planner.hidden = after.hidden = true;
    sheet.classList.add('running');
    place.scrollTop = 0;
    run.begin(it, goOn);
  }

  /** All of it is over. */
  function done(entry: Entry, whole: boolean): void {
    const sets = Object.values(entry.sets).reduce((a, b) => a + b, 0);
    const week = thisWeek(entries()).length;
    const had = load([entry]);
    const most = Math.max(...Object.values(had));
    const people = new People();
    people.paint((m) => (had[m] ? red(had[m] / most) : REST));
    const best = (Object.keys(had) as (keyof typeof had)[]).filter((m) => had[m]! >= most * 0.6).map((m) => MUSCLE_NAMES[m].toLowerCase());
    const title = h('h3', { tabIndex: -1 }, whole ? 'Well done.' : 'Good enough for today.');
    fill(after,
      title,
      h('p', null, `${many(entry.minutes, 'minute')} and ${many(sets, 'set')}, mostly for ${best.slice(0, 3).join(', ')}. ${week === 1 ? 'That’s the first one this week.' : `That’s number ${week} this week.`}`),
      people.el,
      h('div', { class: 'row' }, h('a', { class: 'key', href: place.dataset.diary }, 'See the diary'), key('Back to the plan', back, true)),
    );
    after.hidden = false;
    planner.hidden = true;
    sheet.classList.add('over');
    title.focus({ preventScroll: true });
    tell({ show: null });
    tell({ cheer: true });
  }

  function back(): void {
    sheet.classList.remove('over');
    after.hidden = true;
    planner.hidden = false;
    remember();
    show();
    offer();
    demo(today.blocks[0]!.picks[0]!.id);
    start.focus({ preventScroll: true });
  }

  body.append(planner, run.el, after);
  hushed();
  remember();
  show();
  offer();
  listen(() => {
    remember();
    show();
  });
  // Somebody has been at it in another window, or on another device.
  whenever('gym:wish', () => {
    slider.value = String(kept.minutes);
    dumbbells.value = kept.dumbbells ? 'yes' : 'no';
    impact.value = kept.impact ? 'yes' : 'no';
    if ((kinds.value === 'usual') !== kept.hands) faced();
    show();
  });

  addEventListener('hashchange', asked);

  return {
    here(on) {
      here = on;
      if (on) {
        if (run.on) return;
        if (!after.hidden) back();
        asked();
        remember();
        show();
        offer();
        demo(open?.id ?? today.blocks[0]!.picks[0]!.id);
      } else {
        run.hold();
        hush();
        tell({ show: null });
      }
    },
  };
}
