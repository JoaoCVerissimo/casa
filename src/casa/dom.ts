/** What can go inside of something. Nothing is skipped, so `yes && h('p', …)` works. */
export type Kid = Node | string | number | false | null | undefined | readonly Kid[];

type Props<E> = { [K in Exclude<keyof E, 'style' | 'list'>]?: E[K] } & {
  class?: string;
  for?: string;
  list?: string;
  style?: string;
  [data: `data-${string}`]: string | undefined;
  [aria: `aria-${string}`]: string | undefined;
};

const put = (to: Element, kid: Kid): void => {
  if (kid === false || kid === null || kid === undefined) return;
  if (Array.isArray(kid)) for (const k of kid) put(to, k as Kid);
  else to.append(kid instanceof Node ? kid : String(kid));
};

/** Makes an element. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props<HTMLElementTagNameMap[K]> | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const it = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined) continue;
    if (k === 'class') it.className = v as string;
    else if (k === 'style' || k === 'for' || k === 'list' || k.includes('-')) it.setAttribute(k, v as string);
    else (it as unknown as Record<string, unknown>)[k] = v;
  }
  put(it, kids);
  return it;
}

/** Puts other things inside of something. */
export function fill(to: Element, ...kids: Kid[]): void {
  to.replaceChildren();
  put(to, kids);
}

/** Makes something to draw with. */
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, props: Record<string, string | number> = {}, ...kids: Kid[]): SVGElementTagNameMap[K] {
  const it = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props)) it.setAttribute(k, String(v));
  put(it, kids);
  return it;
}

let names = 0;
/** A name nobody else on the page has. */
export const unique = (what: string): string => `${what}-${++names}`;

export interface Choice<T> {
  el: HTMLFieldSetElement;
  value: T;
}

/** A few words to pick one from. */
export function choice<T extends string>(label: string, options: readonly (readonly [value: T, text: Kid, title?: string])[], value: T, change: (value: T) => void, shown = false): Choice<T> {
  const name = unique('choice');
  const inputs = options.map(([v]) => h('input', { type: 'radio', name, value: v, checked: v === value }));
  const el = h('fieldset', { class: 'choice' },
    h('legend', { class: shown ? '' : 'aside' }, label),
    h('div', null, options.map(([, text, title], i) => h('label', { title: title ?? '' }, inputs[i], h('span', null, text)))),
  );
  el.addEventListener('change', () => {
    value = options[inputs.findIndex((i) => i.checked)]![0];
    change(value);
  });
  return {
    el,
    get value() {
      return value;
    },
    set value(v) {
      value = v;
      inputs.forEach((i) => (i.checked = i.value === v));
    },
  };
}

/**
 * Fetches the letters of a text before somebody draws with them. A font is in several files, and a browser takes every
 * one that has any of them. A space is in all of them, the Greek and the Cyrillic ones too, so nobody gets to ask for
 * that. Whoever does not say what they want has asked for a space as well.
 */
export const lettersFor = (font: string, text = ''): Promise<unknown> => document.fonts.load(font, text.replace(/\s/g, '') || 'A');

/** Something to fill in, with its name above it. */
export function field(label: Kid, control: HTMLElement, hint?: Kid): HTMLElement {
  control.id ||= unique('field');
  return h('div', { class: 'field' }, h('label', { for: control.id }, label), control, hint ? h('small', null, hint) : null);
}

/**
 * A line that says what is wrong with a field, and what would be right. It goes below the field, or below a few of them
 * that stand in a row, and says nothing as long as they are fine. The red line around a field comes at once. The words
 * wait for a moment, or they would jump in and out while somebody is still writing.
 */
export function amiss(patience = 500): { el: HTMLElement; say(control: HTMLInputElement, why: string): void } {
  const el = h('p', { class: 'problem amiss', role: 'status', id: unique('amiss') });
  const said = new Map<HTMLInputElement, string>();
  const write = () => (el.textContent = [...said.values()].find(Boolean) ?? '');
  const later = calm(patience, write);
  return {
    el,
    say(control, why) {
      // Where there are live prices, the same field gets looked at several times a second. Nobody wants to hear about it that often.
      if ((said.get(control) ?? '') === why) return;
      said.set(control, why);
      control.classList.toggle('wrong', !!why);
      if (why) {
        control.setAttribute('aria-invalid', 'true');
        control.setAttribute('aria-describedby', el.id);
      } else for (const it of ['aria-invalid', 'aria-describedby']) control.removeAttribute(it);
      if (why && patience) later();
      else write();
    },
  };
}

/** A box to tick. */
export function tick(label: Kid, checked: boolean, change: (on: boolean) => void): { el: HTMLLabelElement; box: HTMLInputElement } {
  const box = h('input', { type: 'checkbox', checked, onchange: () => change(box.checked) });
  return { el: h('label', { class: 'tick' }, box, h('span', null, label)), box };
}

export const key = (text: Kid, onclick: () => void, quiet = false): HTMLButtonElement => h('button', { type: 'button', class: quiet ? 'key quiet' : 'key', onclick }, text);

/** Copies some text, and says so for a moment. */
export function copier(text: () => string, label = 'Copy'): HTMLButtonElement {
  let back = 0;
  const it = key(label, async () => {
    try {
      await navigator.clipboard.writeText(text());
      it.textContent = 'Copied';
    } catch {
      it.textContent = 'Not allowed';
    }
    clearTimeout(back);
    back = window.setTimeout(() => (it.textContent = label), 1600);
  }, true);
  return it;
}

/** Whether somebody would rather not have things move. Browsers do not take care of that when a page scrolls by itself. */
export const calmly = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/**
 * Turns pages with one finger, sideways: 1 is on, and -1 is back. What it happens on needs `touch-action: pan-y pinch-zoom`,
 * or the browser keeps the finger to itself. A mouse has other ways, and marks words with this one.
 */
export function swiped(it: HTMLElement, turn: (way: 1 | -1) => void): void {
  let from: PointerEvent | null = null;
  it.addEventListener('pointerdown', (e) => {
    // A second finger wants to have a closer look.
    from = !e.isPrimary || e.pointerType === 'mouse' || (e.target as Element).closest('input, button') ? null : e;
  });
  it.addEventListener('pointerup', (e) => {
    if (!from) return;
    const [dx, dy] = [e.clientX - from.clientX, e.clientY - from.clientY];
    from = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 2) turn(dx < 0 ? 1 : -1);
  });
  it.addEventListener('pointercancel', () => (from = null));
}

/** When there is no room for a sheet next to the thing it belongs to, so that it goes underneath. `sheet.css` says the same. */
export const STACKED = '(max-width: 920px) and (min-height: 561px), (max-width: 920px) and (orientation: portrait)';
/**
 * Back up to where a page begins. If the page gets shorter in the same moment, Firefox only goes as far as its new end,
 * and forgets the rest. So whoever stands still on the way gets sent on, unless they have taken it into their own hands.
 */
export function rise(page: Element | null | undefined): void {
  if (!page) return;
  const up = (smooth: boolean) => page.scrollTo({ top: 0, behavior: smooth && !calmly() ? 'smooth' : 'auto' });
  const own = new AbortController();
  for (const it of ['wheel', 'touchstart', 'pointerdown', 'keydown']) page.addEventListener(it, () => own.abort(), { passive: true, signal: own.signal });
  let was = page.scrollTop;
  const look = (left: number) => setTimeout(() => {
    const now = page.scrollTop;
    if (own.signal.aborted) return;
    if (now <= 0 || !left) return own.abort();
    if (now === was) up(left > 6);
    was = now;
    look(left - 1);
  }, 250);
  up(true);
  look(8);
}

/** Waits until nobody has called it for a while. */
export function calm(ms: number, then: () => void): () => void {
  let t = 0;
  return () => {
    clearTimeout(t);
    t = window.setTimeout(then, ms);
  };
}

/** Follows a link that nobody sees. If it is one of our own, the house walks there. */
export function follow(a: HTMLAnchorElement): void {
  document.body.append(a);
  a.click();
  a.remove();
}

/**
 * Puts on the looks of a part that only comes along later. They have to be asked for with `?inline`: Astro puts every
 * other style sheet into the head of every page, no matter who asks for it, and everybody has to wait for that.
 */
export const dress = (css: string): void => document.head.append(h('style', {}, css));
