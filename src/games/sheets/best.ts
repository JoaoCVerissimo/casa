import { field, fill, h } from '../../casa/dom';
import { List } from '../scores/list';
import type { BoardName } from '../scores/wire';

const SORRY = {
  rude: 'Other letters, please.',
  wrong: 'I have played it again, and it came out differently. So it cannot go on the list.',
  full: 'So many people want to be on a list today that there is no more room. Try it again tomorrow.',
  closed: 'The list is closed at the moment.',
  silent: 'Nobody answers. Are you online?',
} as const;

export interface Words {
  title: string;
  /** The game that has just ended, if there is one, and how it was played. */
  done: () => { value: number; proof: () => string[] } | null;
}

/** The ten best, and three letters for whoever is one of them. Without a server there is no list, and nobody misses it. */
export function honours({ title, done }: Words): { el: HTMLElement; look(board: BoardName | null): void; show(): void } {
  const list = new List();
  const best = h('ol');
  const none = h('p', { class: 'source' }, 'Nobody is on this list yet.');
  const note = h('p', { class: 'source' }, 'Everything on this list has been played once more by the house, move for move. So it is true.');
  const name = h('input', { type: 'text', required: true, pattern: '[A-Z]{3}', title: 'Three letters', autocomplete: 'off', spellcheck: false, autocapitalize: 'characters', placeholder: 'ABC', value: list.name });
  name.addEventListener('input', () => (name.value = name.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)));
  const send = h('button', { type: 'submit', class: 'key' }, 'Put me on it');
  const what = h('p', { role: 'status' });
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });
  const form = h('form', {
    hidden: true,
    onsubmit: (e: SubmitEvent) => {
      e.preventDefault();
      const it = done();
      if (it) void list.claim(name.value, it.value, it.proof());
    },
  }, h('div', { class: 'row written' }, field('Your three letters', name), send));
  const el = h('section', { class: 'best', hidden: true }, h('h3', null, title), what, form, problem, best, none, note);

  const show = () => {
    const { best: all, why, sending } = list;
    el.hidden = !on || !all;
    if (!all) return;
    const it = done();
    const place = it ? list.place(it.value) : 0;
    const held = el.contains(document.activeElement);
    form.hidden = !place;
    send.disabled = sending;
    const own = it ? all.findIndex((b) => b.name === list.name && b.value === it.value) + 1 : 0;
    const text = sending ? 'One moment. The house plays it again.' : place ? `That is good enough for number ${place}.` : own ? `You are number ${own}.` : '';
    if (what.textContent !== text) what.textContent = text;
    what.hidden = !text;
    problem.hidden = !why;
    problem.textContent = why && SORRY[why];
    none.hidden = !!all.length;
    note.hidden = !all.length;
    fill(best, all.map((b, i) => h('li', i + 1 === own ? { 'aria-current': 'true' } : null, h('span', null, b.name), ' ', h('span', null, b.value.toLocaleString('en-GB')))));
    // The form is gone, and whoever has just used it would be nowhere.
    if (held && form.hidden) best.focus({ preventScroll: true });
  };
  best.tabIndex = -1;
  let on = false;
  list.hear(show);
  return {
    el,
    look(board) {
      on = !!board;
      if (board) void list.look(board);
      show();
    },
    show,
  };
}
