import type { Casa } from '../casa/casa';
import { h } from '../casa/dom';
import { called, namesOf } from './book/names';
import { table } from './table';
import { teller } from './tell/teller';

/** Whoever reads aloud goes on when somebody leaves the room. So wherever they are, a small label says what it is, and stops it. */
export function label(casa: Casa, radio: string): void {
  const mark = h('i', { 'aria-hidden': 'true' });
  const title = h('span');
  const way = h('a', { href: radio }, mark, title);
  const stop = h('button', { type: 'button', onclick: () => teller.toggle() });
  const it = h('div', { class: 'label aloud', role: 'group', 'aria-label': 'Being read aloud', hidden: true }, way, stop);
  casa.root.querySelector('.corner')!.append(it);

  /** Somebody has listened to it, and has not stopped it where the book is. */
  let begun = false;
  const write = () => {
    const { volume, on, chapter } = teller;
    if (on) begun = true;
    else if (!volume || casa.here === 'reading/radio' || casa.here === 'reading/book') begun = false;
    it.hidden = !begun || !volume;
    if (it.hidden || !volume) return;
    const name = called(namesOf(volume)[chapter]!);
    if (title.textContent !== name) {
      title.textContent = name;
      way.title = `${name}, from ${volume.title}${volume.author && `, ${volume.author}`}`;
      way.setAttribute('aria-label', `${way.title}. To the radio`);
      mark.style.setProperty('--of', table.look?.cloth ?? '#6e2f2a');
    }
    stop.textContent = on ? 'Stop' : 'Go on';
  };
  teller.listen((news) => (news === 'state' || news === 'line') && write());
}
