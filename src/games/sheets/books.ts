import type { Desk, Hand } from '../../casa/desk';
import { h } from '../../casa/dom';
import { Reader, wanted } from '../books/open';
import { emblem } from '../books/signs';
import { games, TITLES } from '../pages';

/** The books on the shelf, and the one that somebody has opened. Which one that is, and where, stands in the address. */
export function mount({ body }: Desk): Hand {
  let here = false;
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  const reader = new Reader(base, (hash) => here && history.replaceState(history.state, '', hash ? `#${hash}` : location.pathname + location.search));
  body.append(h('ul', { class: 'four' }, games.map(({ id }) => h('li', null, h('a', { href: `#${id}`, 'data-book': id }, h('i', null, emblem(id)), h('span', null, h('b', null, TITLES[id].title), h('small', null, TITLES[id].about)))))));
  body.closest('.sheet')!.append(reader.el);

  const read = () => {
    if (!here) return;
    const it = wanted(location.hash);
    if (it) void reader.open(it.id, it.page);
    else reader.close();
  };
  addEventListener('hashchange', read);
  return {
    here(on) {
      here = on;
      if (on) read();
      else reader.close();
    },
  };
}
