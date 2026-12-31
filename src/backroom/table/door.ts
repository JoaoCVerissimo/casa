import { field, h, key } from '../../casa/dom';
import { open } from '../../games/sounds';
import type { Evening } from './evening';
import type { Host } from './host';
import { LONGEST, NAME, named, type Common } from './wire';

/** How somebody comes to a table: with a name, by opening one, by its link, or with a code. */
export interface Door {
  el: HTMLElement;
  problem: HTMLElement;
  /** Where they write what the others call them. */
  name: HTMLInputElement;
  /** Does something that takes a name. If theirs is none, it says so instead. */
  calls(then: (name: string) => void): () => void;
  /** `room` is whether there is a chair left for whoever has none. */
  show(room: boolean): void;
}

/** `up` brings whoever has scrolled down to the door back to the table. */
export function doorTo<State extends Common, At extends Evening<State>>(game: Host<State, At>, nameNow: string, sit: (name: string) => void, up: () => void): Door {
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });
  const name = h('input', { type: 'text', autocomplete: 'given-name', maxLength: LONGEST, spellcheck: false, value: nameNow });
  const naming = field('What the others call you', name, 'Any name will do. Only whoever is at your table can read it.');
  const calls = (then: (name: string) => void) => () => {
    open();
    const it = named(name.value);
    const good = NAME.test(it);
    problem.hidden = good;
    if (good) return then(it);
    problem.textContent = it ? 'A name begins with a letter or a number, and has nothing but those, spaces, dots and dashes in it.' : 'The others have to call you something.';
    name.focus();
  };
  const code = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, placeholder: 'k7m-p2x' });
  const opens = key('Open a table', calls((it) => void game.open(it).then(up)));
  const goes = (table: string) => {
    game.enter(table);
    up();
  };
  const enters = key('Go to that table', () => goes(code.value), true);
  const goOn = key('Back to your table', () => goes(game.left), true);
  const sits = key('Sit down', calls(sit));
  /** Whoever has written something presses Enter, or the key on a phone that says so. That only works in a form with a single line in it. */
  const form = (name: string, then: () => HTMLButtonElement, ...all: HTMLElement[]) => h('form', { class: name, onsubmit: (e) => {
    e.preventDefault();
    then().click();
  } }, all);
  const joining = form('join', () => (sits.hidden ? opens : sits), naming, h('div', { class: 'row' }, opens, sits));
  const coding = form('code', () => enters, field('Or somebody has given you a code', code), h('div', { class: 'row' }, enters, goOn));
  const el = h('div', { class: 'door' }, joining, coding);
  return {
    el, problem, name, calls,
    show(room) {
      const { at, state, problem: trouble } = game;
      problem.hidden = !trouble;
      problem.textContent = trouble;
      el.hidden = !!at?.chair || (!!at && !state && !trouble);
      opens.hidden = coding.hidden = !!state;
      opens.disabled = game.opening;
      goOn.hidden = !game.left;
      sits.hidden = !state;
      // Whoever only watches has nothing to do here, until somebody gets up.
      joining.hidden = !!state && !room;
    },
  };
}
