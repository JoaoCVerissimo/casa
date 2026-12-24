import { fill, h, unique } from '../../casa/dom';
import { letters, names, search, symbolic, where, type Named } from '../market/names';

/** How many there are at once. More of them would not fit below the field. */
const MOST = 8;

/** Where to look something up. What fits comes up below it, and there is less of it with every letter. */
export function finder(label: string, hint: string, pick: (it: Named) => void): HTMLElement {
  const [field, list] = [unique('look'), unique('found')];
  let all: Named[] = [];
  /** The one that the arrow keys are on. */
  let at = -1;
  const found = h('ul', { id: list, role: 'listbox', 'aria-label': 'What fits' });
  const none = h('p', { class: 'none', role: 'status', hidden: true });
  const below = h('div', { class: 'found', hidden: true }, found, none);
  const input = h('input', {
    id: field, role: 'combobox', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: hint, enterKeyHint: 'search',
    'aria-controls': list, 'aria-expanded': 'false', 'aria-autocomplete': 'list',
    // The list is on its way before anybody has thought of a name.
    onfocus: () => void names().catch(() => undefined),
    oninput: () => void look(),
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
  function take(it: Named | undefined): void {
    if (!it) return;
    input.value = '';
    open(false);
    pick(it);
  }

  let turn = 0;
  async function look(): Promise<void> {
    const mine = ++turn;
    const text = input.value;
    if (!text.trim()) return open(false);
    let known: Named[] = [];
    try {
      known = search(await names(), text, MOST);
    } catch {
      // Without the list, whoever knows how something is called on its exchange can still get there.
    }
    if (mine !== turn || document.activeElement !== input) return;
    // There is more in the world than on the list.
    const symbol = known.length && !text.includes(':') ? null : symbolic(text);
    const other = symbol && !known.some((it) => it.symbol === symbol) ? { symbol, name: symbol } : null;
    all = other ? [...known, other] : known;
    fill(found, all.map((it, i) =>
      h('li', { id: `${list}-${i}`, role: 'option', 'aria-selected': 'false', onpointerdown: (e: PointerEvent) => e.preventDefault(), onclick: () => take(it) },
        it === other ? h('span', null, `Ask TradingView for ${it.symbol}`) : [h('span', { class: it.live ? 'on' : '' }, it.name), h('small', null, `${letters(it.symbol)}, ${where(it.symbol)}`)],
      ),
    ));
    none.hidden = all.length > 0;
    none.textContent = 'Nothing by that name. Try its short name at the stock exchange, like EDP or VWCE.';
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
