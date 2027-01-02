import type { Desk, Hand } from '../../casa/desk';
import { copier, fill, h, key, tick } from '../../casa/dom';
import type { News } from '../desk';
import { also, change, changes, clear, drop, entries, type Entry, type Kept, now, off, put, restore, tick as tickOff } from '../list';
import { all } from '../recipes/box';
import { AISLES } from '../sums/words';
import { how, many } from './bits';

const words = (it: Entry): string => [it.much, it.what].filter(Boolean).join(' ').replace(/\u00a0/g, ' ');

/** The shopping list. Everything on it is large enough for a thumb, because the other hand has the basket. */
export function mount({ body, tell }: Desk<News['list']>): Hand {
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  const whom = h('ul', { 'data-whom': '', 'aria-label': 'Recipes on the list' });
  const pick = h('select', { 'aria-label': 'Put a recipe on the list' });
  pick.addEventListener('change', () => {
    const it = all().find((r) => r.id === pick.value);
    if (it) put(it, how.serves[it.id] ?? it.serves);
  });
  const more = h('input', { type: 'text', 'aria-label': 'Something else', placeholder: 'Something else', maxLength: 200, autocomplete: 'off', enterKeyHint: 'done' });
  const form = h('form', null, h('div', { class: 'row yours', 'data-also': '' }, more, h('button', { type: 'submit', class: 'key' }, 'Add')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!more.value.trim()) return;
    also(more.value);
    more.value = '';
    more.focus();
  });
  const aisles = h('div', { 'data-aisles': '' });
  const count = h('p', { class: 'source', role: 'status' });
  const plain = () => {
    let last = '';
    return entries(now(), how.way).filter((it) => !it.done).flatMap((it) => {
      const name = AISLES[it.aisle];
      const head = name === last ? [] : [...(last ? [''] : []), name];
      last = name;
      return [...head, `- ${words(it)}`];
    }).join('\n');
  };
  const back = h('p', { role: 'status', class: 'row chips' });
  let old: Kept | null = null;
  const shares = 'share' in navigator && matchMedia('(hover: none)').matches;
  const keys = h('div', { class: 'row chips', 'data-keys': '' },
    shares && key('Send it', () => void navigator.share({ title: 'Shopping list', text: plain() }).catch(() => undefined), true), copier(plain), key('Print it', () => print(), true),
    key('Begin a new one', () => {
      old = clear();
      const undo = key('I did not mean that', () => old && restore(old), true);
      fill(back, h('span', null, 'The old one is gone.'), undo);
      undo.focus({ preventScroll: true });
    }, true));
  body.append(whom, form, count, aisles, back, keys);

  let drawn = '';
  const draw = () => {
    const it = now();
    const list = entries(it, how.way);
    tell({ lines: list.map((e) => ({ text: words(e), done: e.done })) });
    const on = Object.entries(it.recipes);
    // Whoever turns somebody up or down keeps their finger on that key, so those rows stay the same as long as they can.
    const names = JSON.stringify(on.map(([id, r]) => [id, r.title, r.base]));
    if (names !== drawn) {
      drawn = names;
      fill(whom, on.map(([id, r]) => h('li', { 'data-id': id }, h('a', { href: `${base}kitchen/recipes/#${id}` }, r.title), many(`${r.title}: for how many`, r.serves, (n) => change(id, n)).el, h('button', { type: 'button', 'data-off': '', 'aria-label': `Take ${r.title} off the list`, onclick: () => off(id) }, '×'))), h('li', null, pick));
      const free = all().filter((r) => !it.recipes[r.id] && r.lines.length);
      fill(pick, h('option', { value: '' }, 'Put a recipe on it'), free.map((r) => h('option', { value: r.id }, r.title)));
    }
    const left = list.filter((e) => !e.done).length;
    count.textContent = !list.length ? 'Nothing on it yet. Put a recipe on it, or write something down.' : left ? `${left} of ${list.length} still to get` : 'You have got everything.';
    keys.hidden = !list.length;
    if (list.length) fill(back);
    // The same row stays the same, or somebody who uses the keyboard would lose their place with every tick.
    const held = document.activeElement?.closest('[data-key]')?.getAttribute('data-key');
    const groups = [...new Set(list.map((e) => e.aisle))];
    fill(aisles, groups.map((aisle) => h('section', null, h('h3', null, AISLES[aisle]), h('ul', null, list.filter((e) => e.aisle === aisle).map((e) => h('li', { 'data-key': e.key, 'data-done': e.done ? '' : undefined },
      tick([e.much && h('b', null, e.much), e.much && ' ', e.what, e.for.length > 1 || (on.length > 1 && e.for.length) ? h('small', null, e.for.join(', ')) : null], e.done, (done) => tickOff(e, done)).el,
      e.own ? h('button', { type: 'button', 'data-off': '', 'aria-label': `Remove ${e.what}`, onclick: () => drop(e.key) }, '×') : null))))));
    if (held) aisles.querySelector<HTMLElement>(`[data-key="${CSS.escape(held)}"] input`)?.focus({ preventScroll: true });
  };
  changes(draw);
  return {
    here(on) {
      drawn = '';
      if (on) draw();
    },
  };
}
