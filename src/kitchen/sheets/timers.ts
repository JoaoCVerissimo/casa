import { Awake } from '../../casa/awake';
import type { Desk, Hand } from '../../casa/desk';
import { field, h, tick } from '../../casa/dom';
import type { News } from '../desk';
import { waits } from '../sums/times';
import { add, listen, open, rings, sound, timers } from '../timers/bell';
import { leftOf, typed } from '../timers/timers';
import { row } from './row';

const QUICK = [1, 3, 5, 10, 15, 20, 30, 45, 60] as const;

/** As many timers as there are pots. One touch starts one, and whoever wants to can give it a name first. */
export function mount({ body, tell }: Desk<News['timers']>): Hand {
  let here = false;
  const awake = new Awake();
  const name = h('input', { type: 'text', maxLength: 60, placeholder: 'Potatoes', autocomplete: 'off' });
  const long = h('input', { type: 'text', maxLength: 20, placeholder: '12 or 1:30:00', autocomplete: 'off', enterKeyHint: 'go' });
  const problem = h('p', { class: 'problem', role: 'alert' });
  const begin = (ms: number) => {
    open();
    add(name.value || `${ms / 60_000} minutes`.replace(/^1 minutes$/, '1 minute'), ms);
    name.value = long.value = problem.textContent = '';
    long.classList.remove('wrong');
  };
  const form = h('form', { noValidate: true },
    h('div', { class: 'row yours' }, field('How long', long, 'Just a number is minutes.'), field('What for', name, 'If you like.')),
    h('div', { class: 'row chips' }, h('button', { type: 'submit', class: 'key large' }, 'Start')), problem);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ms = typed(long.value, waits);
    if (ms) return begin(ms);
    long.classList.add('wrong');
    problem.textContent = 'How long? Something like 12, 1:30:00 or half an hour.';
    long.focus();
  });
  const list = row(() => here);
  const loud = tick('Let it ring', sound.on, (on) => (sound.on = on));
  body.append(list.el,
    h('div', { 'data-quick': '', role: 'group', 'aria-label': 'Start one right away' }, QUICK.map((m) => h('button', { type: 'button', 'aria-label': `${m} ${m === 1 ? 'minute' : 'minutes'}`, onclick: () => begin(m * 60_000) }, h('b', null, String(m)), ' min'))),
    form, loud.el,
    h('p', { class: 'source' }, `A timer goes by the clock, so it is right even after this page has slept. But a phone with a dark screen can’t ring, it only catches up when you wake it. ${Awake.possible ? 'So the screen stays on as long as this sheet is open and something is running.' : 'This browser can’t keep the screen on for you.'}`));

  let said = '';
  const look = () => {
    const [first] = timers().filter(([, t]) => t.ends !== null);
    awake.on = here && !!first;
    // The egg turns a little every few seconds. More often than that, nobody would see it.
    const left = first ? Math.round((leftOf(first[1], Date.now()) / 60_000) * 6) / 6 : null;
    const news = { left, rings: rings() };
    if (JSON.stringify(news) === said) return;
    said = JSON.stringify(news);
    tell(news);
  };
  listen(look);
  setInterval(() => here && look(), 1000);
  return {
    here(on) {
      here = on;
      loud.box.checked = sound.on;
      list.look();
      look();
    },
  };
}
