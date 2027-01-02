import { choice, copier, field, fill, h, key } from '../../../casa/dom';
import { keep } from '../../../casa/keep';
import { iso, moments, said, seconds, stamp, wall, within, type Unit } from '../../kit/stamps';
import { line, type Part } from './paper';

/** Where they live without having chosen a place, and what to call it. */
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const PLACES = [...new Set(['UTC', HERE, ...Intl.supportedValuesOf('timeZone')])];
const named = (zone: string) => zone.replaceAll('_', ' ');

export function stamps(): Part {
  const my = keep('drawer-stamps', { zone: HERE === 'America/New_York' ? 'Europe/Lisbon' : 'America/New_York', unit: 'guess' as Unit | 'guess' });
  // Another computer may know places that this one does not.
  if (!PLACES.includes(my.zone)) my.zone = 'UTC';
  let at = Math.floor(Date.now() / 1000) * 1000;

  const number = h('input', { inputMode: 'text', autocomplete: 'off', spellcheck: false, oninput: () => read() });
  const unit = choice<Unit | 'guess'>('It counts', [['guess', 'Tell by its length'], ['seconds', 'Seconds'], ['milliseconds', 'Milliseconds']], my.unit, (v) => {
    my.unit = v;
    read();
  }, true);
  const as = line();

  const day = h('input', { type: 'date', min: '0001-01-01', max: '9999-12-31', oninput: () => set() });
  const time = h('input', { type: 'time', step: '1', oninput: () => set() });
  const zone = h('select', { onchange: () => ((my.zone = zone.value), show('number')) }, PLACES.map((it) => h('option', { value: it, selected: it === my.zone }, named(it))));
  const odd = line();

  const places = [HERE, 'UTC', my.zone].map((_, i) => ({ name: h('span'), when: h('td'), off: h('small'), row: h('tr'), i }));
  for (const { name, when, row, i } of places) row.append(h('th', { scope: 'row' }, ['Where you are', 'In Greenwich', 'In the place below'][i]!, h('small', null, name)), when, h('td', null, copier(() => iso(zoneOf(i), at))));
  const zoneOf = (i: number) => [HERE, 'UTC', my.zone][i]!;
  const plain = (['Seconds', 'Milliseconds'] as const).map((name) => ({ name, code: h('code') }));
  const table = h('table', { class: 'prints stamps' }, h('caption', { class: 'aside' }, 'The same moment, written in every way'), h('tbody', null,
    places.map(({ row }) => row),
    plain.map(({ name, code }) => h('tr', null, h('th', { scope: 'row' }, name), h('td', null, code), h('td', null, copier(() => code.textContent!)))),
  ));

  /** Writes the moment into everything, except for where somebody is writing right now. */
  function show(from: 'number' | 'clock' | null): void {
    if (from !== 'number') number.value = my.unit === 'milliseconds' ? String(at) : seconds(at);
    if (from !== 'clock') {
      const it = wall(my.zone, at);
      [day.value, time.value] = [it.day, it.time];
      odd.say();
    }
    number.classList.remove('wrong');
    table.classList.remove('stale');
    places.forEach(({ name, when, off }, i) => {
      const it = said(zoneOf(i), at);
      name.textContent = named(zoneOf(i));
      off.textContent = `${it.off} · ${iso(zoneOf(i), at)}`;
      fill(when, it.when, off);
    });
    plain[0]!.code.textContent = seconds(at);
    plain[1]!.code.textContent = String(at);
  }

  function read(): void {
    const got = stamp(number.value, my.unit === 'guess' ? null : my.unit);
    const fits = got && within(got.at);
    number.classList.toggle('wrong', !fits);
    table.classList.toggle('stale', !fits);
    if (!got) return as.say(number.value.trim() && h('p', { class: 'problem' }, 'That is not a number.'));
    if (!fits) return as.say(h('p', { class: 'problem' }, my.unit === 'seconds' && within(got.at / 1000) ? 'In seconds, that is later than the year 9999. They may be milliseconds.' : 'That is outside of the years 1 to 9999, and I do not go any further.'));
    as.say(my.unit === 'guess' && h('p', { class: 'source' }, `Taken for ${got.unit}.`));
    at = got.at;
    show('number');
  }

  /** What is on the clock becomes a moment. Twice a year, that is not as simple as it sounds. */
  function set(): void {
    const got = moments(my.zone, day.value, time.value);
    table.classList.toggle('stale', !got);
    if (!got) return odd.say();
    const [first, second] = got.at;
    at = first ?? got.instead;
    as.say();
    if (first === undefined) odd.say(h('p', null, `That hour does not exist in ${named(my.zone)}. The clocks went forward and left it out, so this is ${wall(my.zone, at).time} instead.`));
    else if (second === undefined) odd.say();
    else {
      const pick = choice<'first' | 'second'>('The clocks went back that day, so this comes twice. Which one?', [['first', 'The first time'], ['second', 'The second time']], 'first', (v) => {
        at = v === 'first' ? first : second;
        show('clock');
      }, true);
      odd.say(pick.el);
    }
    show('clock');
  }

  const now = key('Now', () => {
    at = Date.now();
    as.say();
    show(null);
  }, true);
  show(null);
  return {
    el: h('div', { class: 'stack' },
      h('div', { class: 'row yours' }, now, field('Unix time', number)), unit.el, as.el, table,
      h('h3', null, 'From a date'),
      h('div', { class: 'row clocked' }, field('Day', day), field('Time', time), field('In', zone)), odd.el,
      h('p', { class: 'source' }, 'Unix time counts from the beginning of 1970 in Greenwich, and leaves out leap seconds. When clocks change, and where, is what your browser knows about it.')),
  };
}
