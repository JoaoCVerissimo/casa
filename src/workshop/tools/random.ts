import type { Desk, Hand } from '../desk';
import { draw } from '../kit/dice';
import { copier, field, fill, h, key, tick } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { read } from '../../lib/numbers';
import type { RandomNews } from '../things/random';

const COMMON: [name: string, from: string, to: string][] = [['Dice', '1', '6'], ['1 to 10', '1', '10'], ['1 to 100', '1', '100'], ['0 to 1', '0', '1.000']];

export function mount({ body, tell }: Desk<RandomNews>): Hand {
  const my = keep('random', { from: '1', to: '100', many: '1', once: true, sorted: false });
  let result: string[] = [];
  const before: string[] = [];

  const from = h('input', { value: my.from, inputMode: 'decimal', autocomplete: 'off', oninput: () => (my.from = from.value) });
  const to = h('input', { value: my.to, inputMode: 'decimal', autocomplete: 'off', oninput: () => (my.to = to.value) });
  const many = h('input', { value: my.many, inputMode: 'numeric', autocomplete: 'off', size: 4, oninput: () => ((my.many = many.value), rules()) });
  const once = tick('No number twice', my.once, (on) => (my.once = on));
  const sorted = tick('In order', my.sorted, (on) => (my.sorted = on));
  const extra = h('div', { class: 'row' }, once.el, sorted.el);
  const rules = () => (extra.hidden = (read(many.value) ?? 1) < 2);

  const out = h('output', { class: 'drawn', 'aria-live': 'polite' });
  const copy = copier(() => result.join('\n'));
  const past = h('p', { class: 'source' });
  const under = h('div', { class: 'row' }, copy);
  copy.hidden = true;

  let busy = 0;
  function go(): void {
    const got = draw({ from: from.value, to: to.value, many: read(many.value) ?? NaN, once: my.once, sorted: my.sorted });
    clearTimeout(busy);
    if (typeof got === 'string') {
      fill(out, h('span', { class: 'problem' }, got));
      return;
    }
    if (result.length) before.unshift(result.length > 6 ? `${result.slice(0, 6).join(', ')} and ${result.length - 6} more` : result.join(', '));
    result = got;
    copy.hidden = true;
    const show = () => {
      out.className = got.length === 1 ? 'drawn one' : got.length < 40 ? 'drawn few' : 'drawn lots';
      out.style.setProperty('--long', String(Math.max(3, got[0]!.length)));
      fill(out, got.map((n) => [h('span', null, n), ' ']));
      copy.hidden = false;
      fill(past, before.length ? `Before: ${before.slice(0, 5).join(' · ')}` : null);
    };
    // The ball needs a moment to roll out.
    if (!tell({ drawn: got[0]! })) return show();
    out.className = 'drawn one rolling';
    fill(out, '…');
    busy = window.setTimeout(show, 2100);
  }

  const form = h('form', { onsubmit: (e: SubmitEvent) => (e.preventDefault(), go()) },
    h('div', { class: 'row three' }, field('From', from), field('To', to), field('How many', many)),
    h('div', { class: 'row chips' }, COMMON.map(([name, a, b]) => key(name, () => {
      my.from = from.value = a;
      my.to = to.value = b;
      go();
    }, true))),
    extra,
    h('button', { class: 'key large' }, 'Draw'),
  );
  rules();
  fill(body, form, out, under, past, h('p', { class: 'source' }, 'Both ends can come up. Every number is as likely as any other: the randomness is the kind your browser uses for encryption. Type 0 and 1.00 to get two decimals.'));
  return {};
}
