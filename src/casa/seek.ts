/**
 * Finds whatever there is in the house, from wherever somebody stands: one key, a few letters, and they are there. Whoever
 * does not know what to write leafs through the drawers.
 */
import type { Casa } from './casa';
import { follow, h, type Kid } from './dom';
import { chest } from './drawers';
import { finder } from './finder';
import { everything, look } from './things';

const typing = (at: EventTarget | null) => at instanceof Element && !!at.closest('input, textarea, select, [contenteditable]');
/** On a Mac, Control and K cut off the rest of a line. */
const apple = /Mac|iPhone|iPad/.test(navigator.platform);

export function seek(root: HTMLElement, casa: Pick<Casa, 'seeking' | 'next'>): void {
  const base = root.dataset.base!;
  const all = everything(base);
  let box: HTMLDialogElement | null = null;
  const seeking = (on: boolean) => {
    casa.seeking = on;
    casa.next();
  };

  function link(to: string, ...says: Kid[]): HTMLAnchorElement {
    const out = to.startsWith('https:');
    return h('a', { href: out ? to : base + to, ...(out && { target: '_blank', rel: 'noopener' }) }, says);
  }
  function go(to: string): void {
    box?.close();
    const a = link(to);
    // Whoever is there already stays there. But they may have closed or left what they are looking for again.
    if (a.pathname === location.pathname && a.origin === location.origin && !a.hash) return;
    if (a.href === location.href) return void dispatchEvent(new HashChangeEvent('hashchange'));
    follow(a);
  }

  function build(): HTMLDialogElement {
    const field = finder('Find something in the house', 'Crop, chess, squat …', {
      ready: () => void all().then(leaf.stock).catch(() => undefined),
      look: async (text) => look(await all(), text, innerHeight < 620 ? 5 : 8).map(({ to, name, where }) => ({
        says: [h('span', null, name), h('small', null, where)],
        does: `opens ${name}, ${where.startsWith('the ') ? `in ${where}` : where}`,
        take: () => go(to),
      })),
      none: 'There is nothing like that in here yet.',
      alone: true,
    });
    const leaf = chest(field.querySelector('input')!, ({ to, name, where, text }) => {
      // On every card of a drawer that says so already, it would only be in the way.
      const a = link(to, h('span', null, name), where !== 'an exercise' && h('small', null, text || where));
      a.addEventListener('click', (e) => {
        // Whoever wants it in a window of its own gets that from the browser.
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(to);
      });
      return a;
    });
    const it = h('dialog', { class: 'sheet seek', 'aria-label': 'Find something in the house' }, field, leaf.el,
      h('div', { class: 'row' }, leaf.back, h('p', { class: 'source' }, 'Rooms, tools, games, books, records, projects and exercises.'), h('button', { type: 'button', class: 'key quiet', onclick: () => it.close() }, 'Never mind')));
    // First back to all the drawers, and only then out of here.
    it.addEventListener('keydown', (e) => e.key === 'Escape' && leaf.shut() && e.preventDefault());
    // Next to it is out of it.
    it.addEventListener('click', (e) => e.target === it && it.close());
    // The next time begins with an empty field.
    it.addEventListener('close', () => {
      seeking(false);
      const input = it.querySelector('input')!;
      input.value = '';
      input.dispatchEvent(new Event('input'));
    });
    root.append(it);
    return it;
  }
  function open(): void {
    // One thing at a time: somebody may be reading a book, or be on their way.
    if ('walking' in root.dataset || document.querySelector('dialog[open]')) return;
    box ??= build();
    box.showModal();
    seeking(true);
  }

  // The card catalogue in the library, and the magnifying glass everywhere else.
  for (const it of root.querySelectorAll('[data-spot=find], .lookup')) it.addEventListener('click', open);
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey) return;
    const both = e.key.toLowerCase() === 'k' && !e.shiftKey && (apple ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);
    if (!both && (e.key !== '/' || e.metaKey || e.ctrlKey || typing(e.target))) return;
    e.preventDefault();
    open();
  });
}
