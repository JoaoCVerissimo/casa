/** An exercise in a list. Open it, and it tells how it is done, while the coach shows it. */
import { fill, h, unique, type Kid } from '../../casa/dom';
import { exercise, type Id } from '../training/exercises';
import { alone, Inked } from './inked';
import { muscles } from './words';

export class Row {
  readonly el: HTMLLIElement;
  readonly button: HTMLButtonElement;
  private figure: Inked;
  private more: HTMLElement;
  private right = h('span', { class: 'long' });
  private full = false;
  /** A big one, for when the coach is not there to show it. */
  private big?: Inked;

  constructor(readonly id: Id, private on: { toggle(row: Row): void; more(row: Row): Kid }, about: string = muscles(id)) {
    const name = unique('more');
    this.figure = new Inked(id, 92, 72);
    this.button = h('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': name, onclick: () => on.toggle(this) },
      this.figure.el, h('span', { class: 'who' }, h('span', null, exercise(id).name), h('small', null, about)), this.right);
    this.more = h('div');
    this.el = h('li', { class: 'move' }, h('h4', null, this.button), h('div', { class: 'more', id: name }, this.more));
    // It moves as long as somebody is interested.
    for (const type of ['pointerenter', 'focus'] as const) this.button.addEventListener(type, () => this.figure.play());
    for (const type of ['pointerleave', 'blur'] as const) this.button.addEventListener(type, () => !this.open && this.figure.rest());
  }

  /** How long it takes, for example. */
  set note(text: string) {
    this.right.textContent = text;
  }

  get open(): boolean {
    return this.el.classList.contains('open');
  }
  set open(on: boolean) {
    if (on && !this.full) this.refresh();
    this.full ||= on;
    this.el.classList.toggle('open', on);
    this.button.setAttribute('aria-expanded', String(on));
    for (const figure of [this.figure, this.big]) {
      if (on) figure?.play();
      else figure?.rest();
    }
  }

  /** Something about it has changed. */
  refresh(): void {
    if (alone()) this.big ??= new Inked(this.id, 300, 230);
    fill(this.more, this.big && h('div', { class: 'drawn' }, this.big.el), this.on.more(this));
  }
}

/** How to do it, and what to mind. Whoever has to spare their hands also gets told what those do meanwhile. */
export function how(id: Id, { impact, hands }: { impact: boolean; hands?: boolean }): Kid {
  const it = exercise(id);
  const spare = hands === false && it.hands;
  return [
    h('ul', { class: 'how' }, it.how.map((t) => h('li', null, t))),
    (!impact || spare) && it.care && h('p', { class: 'care' }, it.care),
    spare && h('p', { class: 'care' }, h('b', null, 'Hands: '), spare),
  ];
}

/** The coach is made of wood. This finds somebody who is not. */
export const watch = (id: Id): HTMLElement =>
  h('a', { class: 'key quiet', href: `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${exercise(id).name.toLowerCase()} exercise`)}`, target: '_blank', rel: 'noopener noreferrer' }, 'Watch a person do it');
