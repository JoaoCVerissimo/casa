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
  /** Somebody is about to write something, so this is the moment to fetch what it needs. */
  ready?(): void;
}

/** Where to look something up. What fits comes up below it, and there is less of it with every letter. */
export function finder(label: string, hint: string, { look, none: nothing, ready }: Shelf): HTMLElement {
  const [field, list] = [unique('look'), unique('found')];
  let all: Fit[] = [];
  /** The one that the arrow keys are on. */
  let at = -1;
  const found = h('ul', { id: list, role: 'listbox', 'aria-label': 'What fits' });
  const none = h('p', { class: 'none', role: 'status', hidden: true });
  const below = h('div', { class: 'found', hidden: true }, found, none);
  const input = h('input', {
    id: field, role: 'combobox', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: hint, enterKeyHint: 'search',
    'aria-controls': list, 'aria-expanded': 'false', 'aria-autocomplete': 'list',
    onfocus: () => ready?.(),
    oninput: () => void type(),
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

  let turn = 0;
  async function type(): Promise<void> {
    const mine = ++turn;
    const text = input.value;
    if (!text.trim()) return open(false);
    const fits = await look(text);
    // Somebody may have gone on writing, or gone away.
    if (mine !== turn || document.activeElement !== input) return;
    all = fits;
    fill(found, all.map((it, i) =>
      h('li', { id: `${list}-${i}`, role: 'option', 'aria-selected': 'false', onpointerdown: (e: PointerEvent) => e.preventDefault(), onclick: () => take(it) }, it.says),
    ));
    none.hidden = all.length > 0;
    none.textContent = nothing;
    open(true);
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') return take(all[Math.max(0, at)]);
    if (below.hidden) return;
    if (e.key === 'Escape') open(false);
    else if (e.key === 'ArrowDown') move((at + 1) % Math.max(1, all.length));
    else if (e.key === 'ArrowUp') move((at <= 0 ? all.length : at) - 1);
    else return;
    // Nobody wants to leave the room because of this, or to go to the other end of the word.
    e.preventDefault();
  });
  return h('div', { class: 'field finder' }, h('label', { for: field }, label), input, below);
}
