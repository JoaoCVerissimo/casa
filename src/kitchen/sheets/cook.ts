/**
 * Cooking along: one step at a time, as large as it goes, with what one needs for it. It takes all of the window, because
 * somebody looks at it from two steps away and touches it with an elbow. The screen stays on for as long as it is open.
 */
import { Awake } from '../../casa/awake';
import { calmly, h, key, swiped } from '../../casa/dom';
import { keep } from '../../casa/keep';
import type { Recipe } from '../recipes/recipe';
import { heading } from '../sums/gather';
import { read } from '../sums/read';
import { needs } from '../sums/times';
import { say, type Way } from '../sums/write';
import { open as unlock, settle } from '../timers/bell';
import { timed } from './bits';
import { row } from './row';

/** Where somebody was, in case a phone forgets the page. */
export const place = keep('cook', { id: '', step: 0, serves: 0, at: 0 }, 'kitchen');

export class Cook {
  readonly el: HTMLDialogElement;
  private head = h('p', { 'data-cook-of': '' });
  private count = h('p', { 'data-cook-count': '', 'aria-live': 'polite' });
  private step = h('div', { 'data-cook-step': '', tabIndex: -1 });
  private needs = h('ul', { 'data-cook-needs': '', 'aria-label': 'What you need for this' });
  private back = key('Back', () => this.turn(-1), true);
  private on = key('Next', () => this.turn(1));
  private timers = row(() => this.el.open);
  private recipe?: Recipe;
  private at = 0;
  private serves = 1;
  /** Nobody wants to touch a phone with dough on their fingers. */
  private awake = new Awake();
  private way: Way = 'as';

  constructor(private left: () => void) {
    this.back.classList.add('large');
    this.on.classList.add('large');
    const page = h('div', { 'data-cook-page': '' }, this.count, this.step, this.needs);
    this.el = h('dialog', { class: 'sheet', 'data-kitchen-cook': '', 'aria-label': 'Cooking along' },
      h('header', null, this.head, key('Done', () => this.el.close(), true)), page, this.timers.el, h('footer', null, this.back, this.on));
    this.el.addEventListener('close', () => {
      this.awake.on = false;
      settle();
      this.left();
    });
    this.el.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Whatever a key means in the house, here it means this. Only Escape closes the dialog, and nothing behind it.
      e.stopPropagation();
      const by = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
      if (by) {
        e.preventDefault();
        this.turn(by);
      }
    });
    swiped(page, (way) => this.turn(way));
  }

  open(recipe: Recipe, serves: number, way: Way, at = 0): void {
    Object.assign(this, { recipe, serves, way });
    this.at = Math.min(Math.max(0, at), recipe.steps.length - 1);
    if (!this.el.isConnected) document.querySelector('.casa')!.append(this.el);
    unlock();
    this.el.showModal();
    this.awake.on = true;
    settle();
    this.show();
  }

  private turn(by: number): void {
    const last = this.recipe!.steps.length - 1;
    if (by > 0 && this.at === last) return this.el.close();
    const next = Math.min(last, Math.max(0, this.at + by));
    if (next === this.at) return;
    this.at = next;
    this.show();
    this.step.animate?.([{ opacity: 0, translate: calmly() ? '0' : `${by * 24}px` }, { opacity: 1, translate: '0' }], { duration: 180, easing: 'ease-out' });
  }

  private show(): void {
    const { recipe, at, serves, way } = this;
    const { title, steps, lines } = recipe!;
    Object.assign(place, { id: recipe!.id, step: at, serves, at: Date.now() });
    this.head.textContent = title;
    this.count.textContent = `Step ${at + 1} of ${steps.length}`;
    this.step.replaceChildren(h('p', null, timed(steps[at]!, title)));
    const some = needs(steps[at]!, lines).filter((i) => !heading(lines[i]!));
    this.needs.replaceChildren(...some.map((i) => {
      const it = say(read(lines[i]!), serves / recipe!.serves, way);
      return h('li', null, it.much ? h('b', null, it.much) : null, it.much ? ' ' : null, it.what, it.note ? h('small', null, it.note) : null);
    }));
    this.needs.hidden = !some.length;
    this.back.disabled = at === 0;
    this.on.textContent = at === steps.length - 1 ? 'Done' : 'Next';
    this.timers.look();
    this.el.querySelector('[data-cook-page]')!.scrollTop = 0;
    this.step.focus({ preventScroll: true });
  }
}
/** What to say about the screen, before somebody puts the phone next to the stove. */
export const STAYS = (): string => (Awake.possible ? 'The screen stays on for as long as you cook.' : 'This browser can’t keep the screen on. You may have to tell your phone to.');
