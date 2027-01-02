/** Small things that more than one sheet in the kitchen needs. */
import { h, type Kid, svg } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { add, open } from '../timers/bell';
import { spoken } from '../timers/timers';
import { waits } from '../sums/times';
import type { Way } from '../sums/write';

/** How somebody likes to have it, for the next time as well. */
export const how = keep<{ way: Way; serves: Record<string, number> }>('how', { way: 'as', serves: {} }, 'kitchen');
export const WAYS = [['as', 'As written'], ['metric', 'Grams'], ['cups', 'Cups and oz']] as const satisfies readonly (readonly [Way, string])[];

const clock = () => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('circle', { cx: 12, cy: 13, r: 8.2 }), svg('path', { d: 'M12 8.6V13l3 2M9.4 2.4h5.2' }));

/** A step, in which everything one waits for starts a timer. */
export function timed(step: string, of: string): Kid[] {
  const kids: Kid[] = [];
  let at = 0;
  for (const it of waits(step)) {
    const text = step.slice(it.at, it.end);
    const start = h('button', {
      type: 'button', 'data-wait': '', title: `Start a timer: ${it.name}`, 'aria-label': `${text}. Start a timer for ${spoken(it.from * 1000)}: ${it.name}`,
      onclick: () => {
        open();
        add(it.name, it.from * 1000, of);
        // It says what has happened for a moment, because the timer itself may be somewhere else on the page.
        start.toggleAttribute('data-going', true);
        setTimeout(() => start.removeAttribute('data-going'), 1600);
      },
    }, clock(), text);
    kids.push(step.slice(at, it.at), start);
    at = it.end;
  }
  return [...kids, step.slice(at)];
}

/** How many, with a large key on both sides. It goes in whole ones, and below two in halves. */
export function many(label: string, value: number, change: (value: number) => void): { el: HTMLElement; value: number } {
  const out = h('output', { 'aria-live': 'polite' });
  const show = () => (out.textContent = value % 1 ? `${Math.floor(value) || ''}½` : String(value));
  const go = (by: number) => {
    const next = by > 0 ? (value < 1 ? 1 : value < 2 && value % 1 ? 2 : value + 1) : value <= 1 ? 0.5 : Math.ceil(value) - 1;
    if (next === value || next > 99) return;
    value = next;
    show();
    change(value);
  };
  const el = h('div', { 'data-many': '', role: 'group', 'aria-label': label },
    h('button', { type: 'button', 'aria-label': 'Fewer', onclick: () => go(-1) }, '−'), out,
    h('button', { type: 'button', 'aria-label': 'More', onclick: () => go(1) }, '+'));
  show();
  return {
    el,
    get value() {
      return value;
    },
    set value(it) {
      value = it;
      show();
    },
  };
}
