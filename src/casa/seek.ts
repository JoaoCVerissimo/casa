/** Finds whatever there is in the house, from wherever somebody stands: one key, a few letters, and they are there. */
import type { Casa } from './casa';
import { follow, h } from './dom';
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

  function go(to: string): void {
    box?.close();
    const out = to.startsWith('https:');
    const a = h('a', { href: out ? to : base + to, ...(out && { target: '_blank', rel: 'noopener' }) });
    // Whoever is there already stays there. But they may have closed or left what they are looking for again.
    if (a.pathname === location.pathname && a.origin === location.origin && !a.hash) return;
    if (a.href === location.href) return void dispatchEvent(new HashChangeEvent('hashchange'));
    follow(a);
  }

  function build(): HTMLDialogElement {
    const field = finder('Find something in the house', 'Crop, chess, squat …', {
      ready: () => void all().catch(() => undefined),
      look: async (text) => look(await all(), text, innerHeight < 620 ? 5 : 8).map(({ to, name, where }) => ({
        says: [h('span', null, name), h('small', null, where)],
        does: `opens ${name}, ${where.startsWith('the ') ? `in ${where}` : where}`,
        take: () => go(to),
      })),
      none: 'There is nothing like that in here yet.',
      alone: true,
    });
    const it = h('dialog', { class: 'sheet seek', 'aria-label': 'Find something in the house' }, field,
      h('div', { class: 'row' }, h('p', { class: 'source' }, 'Rooms, tools, games, books, records, projects and exercises.'), h('button', { type: 'button', class: 'key quiet', onclick: () => it.close() }, 'Never mind')));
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
