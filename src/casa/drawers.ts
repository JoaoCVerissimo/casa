/**
 * The drawers of the card catalogue, for whoever does not know what to write. They stand below the field for as long as
 * that is empty. What is in them comes from `things.ts`.
 */
import { fill, h, unique } from './dom';
import { drawers, type Drawer, type Thing } from './things';

export interface Chest {
  el: HTMLElement;
  /** The way back to all of them. It is only there while one of them is open. */
  back: HTMLButtonElement;
  /** Puts the cards in, once they have arrived. */
  stock(all: readonly Thing[]): void;
  /** Shuts the one that is open. Says whether there was one. */
  shut(): boolean;
}

/** `input` is the field above it, and `card` makes the link that is on a card. */
export function chest(input: HTMLInputElement, card: (it: Thing) => HTMLAnchorElement): Chest {
  const list = h('ul', { id: unique('cards'), class: 'cards' });
  const rows = h('div', { class: 'fronts' });
  const el = h('div', { class: 'chest', role: 'group', 'aria-label': 'The drawers' }, rows, list);
  const back = h('button', { type: 'button', class: 'key quiet', onclick: () => shut() }, 'All the drawers');
  let fronts: HTMLButtonElement[] = [];
  let open: HTMLButtonElement | null = null;

  function show(): void {
    el.hidden = !fronts.length || !!input.value.trim();
    list.hidden = back.hidden = !open;
    for (const it of fronts) {
      it.hidden = !!open && it !== open;
      it.setAttribute('aria-expanded', String(it === open));
    }
  }
  function pull(it: HTMLButtonElement, { name, cards }: Drawer): void {
    if (shut()) return;
    open = it;
    list.setAttribute('aria-label', name);
    fill(list, cards.map((one) => h('li', null, card(one))));
    show();
    list.scrollTop = 0;
    // A phone only puts its keyboard away when something else has the focus, and a finger alone does not give it to a button everywhere.
    it.focus();
  }
  function shut(): boolean {
    const was = open;
    if (!was) return false;
    const at = document.activeElement;
    open = null;
    show();
    // Whoever was in there stands in front of it again.
    if (at === back || list.contains(at)) was.focus();
    return true;
  }

  input.addEventListener('input', () => {
    shut();
    show();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' || el.hidden) return;
    e.preventDefault();
    (open ?? fronts[0])!.focus();
  });
  el.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const all: HTMLElement[] = open ? [open, ...list.querySelectorAll('a')] : fronts;
    const at = all.indexOf(document.activeElement as HTMLElement);
    // How many stand next to each other depends on the window.
    const wide = open ? 1 : all.filter((it) => it.offsetTop === all[0]!.offsetTop).length;
    const to = { ArrowDown: at + wide, ArrowUp: at - wide, Home: 0, End: all.length - 1, ...(!open && { ArrowRight: at + 1, ArrowLeft: at - 1 }) }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    if (to < 0) input.focus();
    else (all[to] ?? all.at(-1)!).focus();
  });
  show();

  return {
    el,
    back,
    shut,
    stock(all) {
      if (fronts.length) return;
      fronts = drawers(all).map((it) => {
        const front = h('button', { type: 'button', class: 'front', 'aria-controls': list.id, onclick: () => pull(front, it) }, h('span', null, it.name));
        return front;
      });
      fill(rows, fronts);
      show();
    },
  };
}
