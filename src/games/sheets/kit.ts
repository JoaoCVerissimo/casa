import { h, key, rise, STACKED } from '../../casa/dom';

/** A button for something that cannot be taken back. As long as there is something to lose, it says so first, and only does it when it is touched again. */
export function twice(text: string, sure: string, loses: () => boolean, act: () => void): HTMLButtonElement {
  let back = 0;
  let asked = false;
  const calm = () => {
    clearTimeout(back);
    asked = false;
    it.textContent = text;
  };
  const it = key(text, () => {
    if (!asked && loses()) {
      asked = true;
      it.textContent = sure;
      back = window.setTimeout(calm, 5000);
      return;
    }
    calm();
    act();
  }, true);
  it.addEventListener('blur', calm);
  return it;
}

/** On a phone, whoever has scrolled down to a button does not see the table any more. If it changes something over there, this brings them back. */
export const toTable = (it: HTMLElement): void => {
  if (matchMedia(STACKED).matches) rise(it.closest('section'));
};

/** What is going on. Whoever cannot see the table hears about it. */
export const news = (): HTMLParagraphElement => h('p', { class: 'news', role: 'status' });
/** Only says it if it is something new. */
export function say(it: HTMLElement, text: string): void {
  if (it.textContent !== text) it.textContent = text;
}

/** Keys and what they do, for whoever has some. */
export const keys = (all: readonly (readonly [string, string])[]): HTMLElement =>
  h('details', { class: 'keys by-mouse' }, h('summary', null, 'With the keyboard'), h('dl', null, all.map(([k, what]) => h('div', null, h('dt', null, k.split(' ').map((one) => h('kbd', null, one))), h('dd', null, what)))));
