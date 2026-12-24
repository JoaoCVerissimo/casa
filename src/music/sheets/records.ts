import { h, key, fill } from '../../casa/dom';
import type { Desk } from '../../casa/desk';
import { drop } from '../../casa/drops';
import { stack } from '../crate/stack';
import { watch } from '../../lib/youtube';
import type { Hand } from '../desk';
import { filmed, longOf } from '../records';
import { terms } from '../../casa/terms';
import { paste, tagOf } from './paste';
import { clock, letter, minutes, whose } from './words';

/** With more records than this, somebody wants to look for one by its name. */
const MANY = 12;

/** What there is to say about the record somebody holds up, and all the others underneath. */
export function mount({ body }: Desk): Hand {
  const place = body.closest<HTMLElement>('[data-player]')!;
  const player = place.dataset.player!;
  const list = place.querySelector<HTMLOListElement>('.covers')!;

  const title = h('h3');
  const by = h('p', { class: 'by' });
  const put = h('a', { class: 'key large', href: player, onclick: () => void stack.put() });
  const turn = (by: number, sign: string, words: string) => {
    const it = key(sign, () => stack.go(stack.at + by), true);
    it.setAttribute('aria-label', words);
    it.title = words;
    return it;
  };
  const back = turn(-1, '‹', 'The one before');
  const next = turn(1, '›', 'The next one');
  const about = h('div', { class: 'about' });
  const says = h('p', { class: 'says problem', role: 'status' });

  /** Somebody has brought something along. */
  const take = async (files: File[]) => {
    says.textContent = '';
    body.classList.add('busy');
    try {
      const { press } = await import('../crate/own');
      const { album, wrong } = await press(files);
      if (wrong.length) says.textContent = `There is no music in ${wrong.length > 2 ? `${wrong.length} of these files` : wrong.map((f) => f.name).join(' and ')}, or it is a kind this browser cannot play.`;
      if (album) stack.bring(album);
    } catch (why) {
      console.warn(why);
      says.textContent = 'That did not work. Maybe try another file?';
    } finally {
      body.classList.remove('busy');
    }
  };
  const SOUND = 'audio/*,.mp3,.m4a,.aac,.flac,.ogg,.opus,.wav,.webm,.mp4,.mka';
  const zone = drop('Choose some music', { accept: SOUND, take: (f) => void take(f), more: 'One song or a whole album. It gets a sleeve of its own, and the player does with it whatever it does with the others.' });
  const other = drop('Choose something else', { accept: SOUND, take: (f) => void take(f) });
  other.className = 'drop slim';
  // A link is as good as a file. The player asks for the film once somebody is there to see it.
  const line = paste((link) => {
    stack.wish = tagOf(link);
    const way = h('a', { href: player + stack.wish });
    body.append(way);
    way.click();
    way.remove();
  });

  body.append(
    h('div', { class: 'chosen', 'aria-live': 'polite' }, h('div', { class: 'names' }, h('div', null, title, by), h('div', { class: 'turns' }, back, next)), about),
    zone,
    h('div', { class: 'row' }, put, other),
    says,
    line.el,
  );

  /* The list ---------------------------------------------------------------------------------- */

  // The white one is only here for whoever can use it.
  const face = h('i', { class: 'white', 'aria-hidden': 'true' });
  const mine = h('b', null, 'White Label');
  list.append(h('li', null, h('a', { href: '#' }, face, mine, h('span', null, 'Your own music'))));
  const rows = [...list.children].map((li, i) => {
    const link = li.querySelector('a')!;
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      stack.go(i);
      // On a phone, what it leads to is further up.
      place.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    return { li: li as HTMLElement, link };
  });
  if (rows.length > MANY) {
    const search = h('input', { type: 'search', placeholder: 'Look for one', 'aria-label': 'Look for a record' });
    const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const words = stack.items.map(({ album }) => plain(album ? [album.title, album.artist, album.year, ...album.sides.flat().map((t) => t.title)].join(' ') : 'white label your own music'));
    const none = h('p', { class: 'none', role: 'status' });
    const found = () => rows.findIndex(({ li }) => !li.hidden);
    search.addEventListener('input', () => {
      const wanted = plain(search.value).split(/\s+/).filter(Boolean);
      rows.forEach(({ li }, i) => (li.hidden = !wanted.every((w) => words[i]!.includes(w))));
      none.textContent = found() < 0 ? 'Nothing here goes by that name.' : '';
    });
    // Whoever is sure enough to press Enter means the first one.
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && found() >= 0) stack.go(found());
    });
    list.before(search, none);
  }

  /* What is in front -------------------------------------------------------------------------- */

  let shown: string | undefined;
  const write = () => {
    const { at, items, item: { album } } = stack;
    const out = stack.out(at);
    const now = `${at} ${out} ${album?.cover ?? ''}`;
    if (now === shown) return;
    shown = now;
    const last = at === items.length - 1;
    title.textContent = album?.title ?? 'White Label';
    by.textContent = album ? whose(album) : 'For whatever you bring along';
    back.disabled = !at;
    next.disabled = last;
    zone.hidden = !!album;
    other.hidden = !last || !album;
    line.el.hidden = !last;
    put.hidden = !album;
    put.textContent = out ? 'It is on the player' : 'Put it on';
    put.href = album && !last ? `${player}#${album.id}` : player;
    fill(about, album && [
      h('ul', { class: 'sides' }, album.sides.map((side, i) => h('li', null,
        h('strong', null, album.sides.length > 1 ? `Side ${letter(i)}` : 'One side'),
        h('span', null, side.map((t) => t.title).join(', ')),
        h('span', { class: 'time' }, side[0]!.endless ? 'live' : clock(side.reduce((sum, t) => sum + t.seconds, 0))),
      ))),
      album.text && h('p', null, album.text),
      h('p', { class: 'source' },
        !album.sides[0]![0]!.endless && `About ${minutes(longOf(album))} at ${album.speed === 33 ? '33⅓' : album.speed}. `, album.rights,
        album.source && [' ', h('a', { href: album.source, target: '_blank', rel: 'noreferrer' }, 'Where it comes from'), '.'],
        filmed(album) && [' YouTube plays it, so its ', terms(), ' apply. Nothing comes from there before you put it on.'],
        album.from && album.from !== 'Casa' && ` Brought along by ${album.from}.`,
      ),
    ]);
    rows.forEach(({ link }, i) => (i === at ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')));
    const own = items.at(-1)!.album;
    mine.textContent = own?.title ?? 'White Label';
    face.style.backgroundImage = own ? `url("${own.cover}")` : '';
  };
  stack.ask = () => (zone.hidden ? other : zone).querySelector('input')!.click();
  stack.listen(write);
  write();

  return {
    take: (files) => void take(files),
    link(it) {
      stack.go(stack.items.length - 1);
      line.offer(watch(it));
    },
  };
}
