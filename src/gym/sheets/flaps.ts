/** A number on flaps that fall over, the way stations and swimming pools used to have them. */
import { h } from '../../casa/dom';

const still = matchMedia('(prefers-reduced-motion: reduce)');

/** One digit. It is made of four halves: two that stand, and two that fall. */
class Flap {
  readonly el: HTMLElement;
  private halves = ['top', 'low', 'fall', 'rise'].map((name) => h('i', { class: name }, h('span')));
  private shown = '';

  constructor() {
    this.el = h('span', { class: 'flap' }, this.halves);
  }

  set(to: string): void {
    if (to === this.shown) return;
    const [top, low, fall, rise] = this.halves.map((it) => it.firstElementChild as HTMLElement) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    const from = this.shown;
    this.shown = to;
    top.textContent = to;
    if (!from || still.matches || !this.el.offsetParent) {
      low.textContent = fall.textContent = rise.textContent = to;
      return;
    }
    low.textContent = fall.textContent = from;
    rise.textContent = to;
    const [falling, rising] = [fall.parentElement!, rise.parentElement!];
    for (const it of [falling, rising]) for (const a of it.getAnimations()) a.cancel();
    falling.animate([{ transform: 'rotateX(0)', filter: 'none' }, { transform: 'rotateX(-90deg)', filter: 'brightness(0.55)' }], { duration: 110, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'forwards' });
    rising.animate([{ transform: 'rotateX(90deg)', filter: 'brightness(1.5)' }, { transform: 'rotateX(-7deg)', filter: 'none', offset: 0.72 }, { transform: 'rotateX(0)', filter: 'none' }], { duration: 190, delay: 110, easing: 'ease-out', fill: 'both' }).onfinish = () => (low.textContent = to);
  }
}

export class Flaps {
  readonly el: HTMLElement;
  private flaps: Flap[];

  constructor(many = 2) {
    this.flaps = Array.from({ length: many }, () => new Flap());
    this.el = h('div', { class: 'flaps', 'aria-hidden': 'true' }, this.flaps.map((f) => f.el));
  }

  set(n: number): void {
    const text = String(Math.min(10 ** this.flaps.length - 1, Math.max(0, n))).padStart(this.flaps.length, '0');
    this.flaps.forEach((f, i) => f.set(text[i]!));
  }
}
