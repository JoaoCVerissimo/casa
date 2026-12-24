import type { Casa } from '../../casa/casa';
import { h } from '../../casa/dom';
import { filmed } from '../records';
import type { Deck } from './deck';

/**
 * Music goes on when somebody leaves the room. So wherever they are, a small label says what is on, takes
 * them back to it, and stops it. At the player itself nobody needs that.
 *
 * A film only plays where it can be seen. So for those there is just the way back.
 */
export function label(casa: Casa, deck: Deck, player: string): void {
  const disc = h('i', { 'aria-hidden': 'true' });
  const title = h('span');
  const way = h('a', { href: player }, disc, title);
  const stop = h('button', { type: 'button', onclick: () => (deck.playing ? deck.stop() : deck.play()) });
  const it = h('div', { class: 'label playing', role: 'group', 'aria-label': 'Now playing', hidden: true }, way, stop);
  casa.root.querySelector('.corner')!.append(it);

  deck.listen(() => {
    const { on } = deck;
    const album = on?.album;
    // Whoever has only stopped it for a moment finds the needle where it was.
    it.hidden = !album || !(deck.playing || deck.state.down);
    if (!album) return;
    const tracks = album.sides[on.side]!;
    const name = tracks[Math.max(0, deck.track)]?.title ?? album.title;
    title.textContent = name;
    way.title = name === album.title ? `${name}, ${album.artist}` : `${name}, from ${album.title}, ${album.artist}`;
    way.setAttribute('aria-label', `${way.title}. To the record player`);
    disc.style.setProperty('--of', album.label);
    stop.hidden = filmed(album);
    stop.textContent = deck.playing ? 'Stop' : 'Play';
    it.classList.toggle('going', deck.state.on);
  });
}
