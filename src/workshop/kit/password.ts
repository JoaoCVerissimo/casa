import { copier, field, fill, h, key, unique } from '../../casa/dom';
import { invent, strength } from './strength';

export interface Password {
  el: HTMLElement;
  value: string;
  /** What is wrong with it, or null. */
  wrong(): string | null;
  focus(): void;
}

const box = (name: string, change: () => void) => h('input', { type: 'password', name, autocomplete: 'new-password', autocapitalize: 'off', spellcheck: false, oninput: change });

/** Asks for a new password, says how good it is, and can think of one. */
export function newPassword(change: () => void = () => {}, optional = false): Password {
  let own = '';
  const first = box('password', update);
  const again = box('again', update);
  const show = key('Show', () => look(first.type === 'password'), true);
  const copy = copier(() => first.value);
  const says = h('small', { id: unique('strength') });
  const meter = h('div', { class: 'strength', 'aria-hidden': 'true' }, [1, 2, 3, 4].map(() => h('i')));
  first.setAttribute('aria-describedby', says.id);
  const twice = field('Once more, so that there is no mistake in it', again);

  function look(on: boolean) {
    first.type = on ? 'text' : 'password';
    show.textContent = on ? 'Hide' : 'Show';
    show.setAttribute('aria-label', `${show.textContent} the password`);
    update();
  }
  function update() {
    const { level, says: text } = first.value && first.value === own ? { level: 4, says: 'Very good. Nobody is going to guess this. Write it down somewhere.' } : strength(first.value);
    meter.dataset.level = String(level);
    fill(says, text);
    // What everybody can read, nobody has to type twice.
    twice.hidden = first.type === 'text' || !first.value;
    copy.hidden = first.type !== 'text' || !first.value;
    meter.hidden = !first.value;
    change();
  }
  const el = h('div', { class: 'stack' },
    h('div', { class: 'field password' }, h('label', { for: (first.id = unique('field')) }, optional ? 'Password, if you want one' : 'Password'),
      h('div', { class: 'row' }, first, show, copy, key('Think of one', () => {
        first.value = own = invent();
        again.value = '';
        look(true);
      }, true)), meter, says),
    twice,
  );
  look(false);
  return {
    el,
    get value() {
      return first.value;
    },
    set value(v) {
      first.value = again.value = v;
      if (!v) look(false);
      update();
    },
    wrong: () => (!first.value ? 'It needs a password.' : first.type === 'password' && first.value !== again.value ? (again.value ? 'The two passwords are not the same.' : 'Type the password once more.') : null),
    focus: () => (first.value && first.type === 'password' && first.value !== again.value ? again : first).focus(),
  };
}

/** Asks for the password of something that is locked. */
export function askPassword(open: (password: string) => void): { el: HTMLElement; input: HTMLInputElement; go: HTMLButtonElement } {
  const input = box('password', () => {});
  input.autocomplete = 'off';
  const show = key('Show', () => {
    input.type = input.type === 'password' ? 'text' : 'password';
    show.textContent = input.type === 'text' ? 'Hide' : 'Show';
    show.setAttribute('aria-label', `${show.textContent} the password`);
  }, true);
  show.setAttribute('aria-label', 'Show the password');
  const go = h('button', { type: 'submit', class: 'key' }, 'Open');
  const el = h('form', { onsubmit: (e: SubmitEvent) => (e.preventDefault(), input.value ? open(input.value) : input.focus()) }, h('div', { class: 'field password' }, h('label', { for: (input.id = unique('field')) }, 'Password'), h('div', { class: 'row' }, input, show, go)));
  return { el, input, go };
}
