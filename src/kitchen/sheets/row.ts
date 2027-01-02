/** All timers with everything one can do to them, for the sheet of the egg timer and for whoever cooks along. */
import { h } from '../../casa/dom';
import { away, goOn, hold, hush, listen, longer, say, timers } from '../timers/bell';

interface Row {
  el: HTMLLIElement;
  face: HTMLElement;
  name: HTMLElement;
  go: HTMLButtonElement;
  id: string;
}

const write = (el: HTMLElement, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};

/** `watch` says whether anybody can see it. Nobody has to count for an empty room. */
export function row(watch: () => boolean): { el: HTMLUListElement; look(): void } {
  const el = h('ul', { 'data-timers': '', 'aria-label': 'Timers' });
  const rows = new Map<string, Row>();
  const make = (id: string): Row => {
    const [face, name] = [h('b', { role: 'timer' }), h('span')];
    const go = h('button', { type: 'button', class: 'key', onclick: () => press(id) });
    const li = h('li', null, face, name, h('div', { class: 'row chips' },
      go,
      h('button', { type: 'button', class: 'key quiet', onclick: () => longer(id, 60_000), 'aria-label': 'One minute more' }, '+1 min'),
      h('button', { type: 'button', class: 'key quiet', onclick: () => away(id) }, 'Remove')));
    return { el: li, face, name, go, id };
  };
  const press = (id: string) => {
    const it = timers().find(([i]) => i === id)?.[1];
    if (!it) return;
    const { over, stopped } = say(it);
    if (over) hush();
    else if (stopped) goOn(id);
    else hold(id);
  };
  const look = () => {
    const all = timers();
    const there = new Set(all.map(([id]) => id));
    for (const [id, it] of rows)
      if (!there.has(id)) {
        it.el.remove();
        rows.delete(id);
      }
    all.forEach(([id, t], i) => {
      let it = rows.get(id);
      if (!it) rows.set(id, (it = make(id)));
      const { face, spoken, over, stopped } = say(t);
      // Safari forgets a press if the word under it is written again before the finger is up, even if it is the same word.
      write(it.face, face);
      write(it.name, t.of ? `${t.name}, ${t.of}` : t.name);
      write(it.go, over ? 'Stop' : stopped ? 'Go on' : 'Wait');
      it.face.setAttribute('aria-label', spoken);
      it.el.toggleAttribute('data-rings', over);
      it.el.toggleAttribute('data-held', stopped);
      // Moving something takes the focus away from it, so only what is in the wrong place moves.
      if (el.children[i] !== it.el) el.insertBefore(it.el, el.children[i] ?? null);
    });
    el.hidden = !all.length;
  };
  listen(look);
  setInterval(() => watch() && rows.size && look(), 250);
  look();
  return { el, look };
}
