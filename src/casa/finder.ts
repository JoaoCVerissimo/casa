import { fill, h, type Kid, unique } from './dom';

/** Something that fits: what it says, and what happens when somebody takes it. */
export interface Fit {
  says: Kid;
  take(): void;
}
export interface Shelf {
  /** Whatever fits, the best one first. */
  look(text: string): Fit[] | Promise<Fit[]>;
  /** What it says if nothing does. */
  none: string;
  /** It has a window for itself, and Escape closes that. */
  alone?: boolean;
  /** Somebody is about to write something, so this is the moment to fetch what it needs. */
  ready?(): void;
}

/** Where to look something up. What fits comes up below it, and there is less of it with every letter. */
export function finder(label: string, hint: string, { look, none: nothing, ready, alone }: Shelf): HTMLElement {
  const [field, list] = [unique('look'), unique('fits')];
  let all: Fit[] = [];
  /** The one that the arrow keys are on. */
  let at = -1;
  const found = h('ul', { id: list, role: 'listbox', 'aria-label': 'What fits' });
  const none = h('p', { class: 'none', role: 'status', hidden: true });
  const below = h('div', { class: 'fits', hidden: true }, found, none);
  const input = h('input', {
    id: field, role: 'combobox', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: hint, enterKeyHint: 'search',
    'aria-controls': list, 'aria-expanded': 'false', 'aria-autocomplete': 'list',
    onfocus: () => ready?.(),
    oninput: () => (typed = type()),
    onblur: () => open(false),
  });

  function open(on: boolean): void {
    below.hidden = !on;
    input.setAttribute('aria-expanded', String(on && all.length > 0));
    if (!on) move(-1);
  }
  function move(to: number): void {
    at = to;
    [...found.children].forEach((it, i) => it.setAttribute('aria-selected', String(i === to)));
    const it = found.children[to];
    if (it) input.setAttribute('aria-activedescendant', it.id);
    else input.removeAttribute('aria-activedescendant');
    it?.scrollIntoView({ block: 'nearest' });
  }
  function take(it: Fit | undefined): void {
    if (!it) return;
    input.value = '';
    open(false);
    it.take();
  }

  /** The field keeps the keyboard, or the list would be gone before the click. An older Safari only asks about that with the second of the two. */
  const stay = (e: Event) => e.preventDefault();

  let turn = 0;
  let typed = Promise.resolve();
  async function type(): Promise<void> {
    const mine = ++turn;
    const text = input.value;
    // What fitted before does not count any more, even if it is still to be seen for a moment.
    all = [];
    if (!text.trim()) return open(false);
    let says = nothing;
    let fits: Fit[] = [];
    try {
      fits = await look(text);
    } catch {
      says = 'The list did not get here. Is there a connection?';
      // It comes by itself as soon as there is one, for whoever is still waiting for it.
      addEventListener('online', () => mine === turn && document.activeElement === input && void type(), { once: true });
    }
    // Somebody may have gone on writing, or gone away.
    if (mine !== turn || document.activeElement !== input) return;
    all = fits;
    fill(found, all.map((it, i) =>
      h('li', { id: `${list}-${i}`, role: 'option', 'aria-selected': 'false', onpointerdown: stay, onmousedown: stay, onclick: () => take(it) }, it.says),
    ));
    move(-1);
    none.hidden = all.length > 0;
    none.textContent = says;
    open(true);
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      // It is used up here, or it would also press whatever gets the focus next.
      e.preventDefault();
      // Whoever is quicker than the list still gets what they wrote.
      return void typed.then(() => take(all[Math.max(0, at)]));
    }
    if (below.hidden) return;
    if (e.key === 'Escape' && alone) return;
    if (e.key === 'Escape') open(false);
    else if (e.key === 'ArrowDown') move((at + 1) % Math.max(1, all.length));
    else if (e.key === 'ArrowUp') move((at <= 0 ? all.length : at) - 1);
    else return;
    // Nobody wants to leave the room because of this, or to go to the other end of the word.
    e.preventDefault();
  });
  return h('div', { class: 'field finder' }, h('label', { for: field }, label), input, below);
}
