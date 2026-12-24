import { h } from '../../casa/dom';
import { Film, type About } from '../../casa/film';
import { watch, type Link } from '../../lib/youtube';
import { pressed } from '../crate/film';
import { stack } from '../crate/stack';
import { deck } from '../player/deck';
import { filmed, type Album } from '../records';
import { linkOf, paste, tagOf } from './paste';

/** Everything on the player's sheet that has to do with films: a place where they can be seen, and a line for links to them. */
export class Films {
  /** What keeps the film from playing, if anything does. */
  trouble = '';
  /** YouTube has been asked for one, and has not said what it is yet. */
  coming = false;
  /** Shows the line for a link, and hides it again. */
  readonly way = h('button', { type: 'button', class: 'way', 'aria-expanded': 'false', onclick: () => {
    this.unfold(!!this.line.el.hidden);
    if (!this.line.el.hidden) this.line.el.querySelector('input')!.focus();
  } }, 'Paste a link from YouTube');
  readonly line = paste((link) => void this.bring(link));

  private film: Film;
  /** Goes up with every link, so that nobody waits for the one before. */
  private turn = 0;
  /** What was on when somebody looked last. */
  private album?: Album;
  /** The end of the address that belongs to it. */
  private tag = '';
  /** Which one of how many it is, if it is on a list. */
  private numbers = new WeakMap<Album, [number, number]>();

  /** `changed` gets called whenever there is something new to say. */
  constructor(private changed: () => void) {
    this.film = new Film({
      started: () => deck.started(),
      stopped: () => deck.stopped(),
      other: async (about, alone) => {
        const album = await this.press(about);
        if (this.film.id !== about.id) return;
        // Whoever wants it to be quiet after the last note does not want to hear the next film.
        if (alone && deck.end === 'stop') {
          this.film.pause();
          deck.put({ album, side: 0 });
        } else deck.follow({ album, side: 0 });
        stack.bring(album);
      },
      known: async (about) => {
        const was = deck.on?.album;
        const track = was?.sides[0]![0];
        if (was?.id !== 'youtube' || track?.film !== about.id) return;
        // Usually there is nothing new about it.
        if (was.artist && Math.abs(track.seconds - about.seconds) < 1 && !track.endless === !about.live) return;
        const album = await this.press(about);
        if (this.film.id !== about.id) return;
        deck.correct(was, album);
        stack.bring(album);
      },
      says: (words, broken) => {
        this.trouble = words;
        if (broken) deck.stop();
        this.changed();
      },
    });
    deck.project(this.film);
    this.el.hidden = this.line.el.hidden = true;
  }

  get el(): HTMLElement {
    return this.film.el;
  }

  /** Makes a record out of a film. Printing the cover takes a moment, and by then something else may be on. Whoever asks for one has to look. */
  private async press(about: About): Promise<Album> {
    const album = await pressed(about);
    if (about.of) this.numbers.set(album, about.of);
    return album;
  }

  /** Which one on the list that is, and how many there are. */
  number(album: Album | undefined): [number, number] | undefined {
    return album && this.numbers.get(album);
  }

  /** On to the next one on the list. */
  next(): void {
    this.film.next();
  }

  private unfold(on: boolean): void {
    this.line.el.hidden = !on;
    this.way.setAttribute('aria-expanded', String(on));
  }

  /** Has a link ready, for whoever only has to say yes to it. */
  offer(link: Link): void {
    this.unfold(true);
    this.line.offer(watch(link));
  }

  /** Puts a film on, as soon as YouTube has said what it is. Any other record goes on until then. */
  private async bring(link: Link): Promise<void> {
    const turn = ++this.turn;
    const before = deck.on?.album;
    if (filmed(before)) deck.stop();
    this.trouble = '';
    this.coming = true;
    this.el.hidden = false;
    this.changed();
    try {
      const album = await this.press(await this.film.open(link));
      if (turn !== this.turn) return;
      this.coming = false;
      // Somebody may have put on something else in the meantime.
      if (deck.on?.album !== before) return this.write(deck.on?.album);
      deck.put({ album, side: 0 }, true, link.at || undefined);
      stack.bring(album);
      this.tag = tagOf(link);
      history.replaceState(history.state, '', location.pathname + location.search + this.tag);
      this.unfold(false);
    } catch (why) {
      if (turn !== this.turn) return;
      this.coming = false;
      this.film.close();
      this.write(before);
      this.unfold(true);
      this.line.sorry(`${(why as Error).message} `, h('a', { href: watch(link), target: '_blank', rel: 'noreferrer' }, 'Look for it there'));
    }
    this.changed();
  }

  /** This is what is on. If it is another record, whatever belongs to the one before does not stay. */
  write(album: Album | undefined): void {
    if (this.coming) return;
    this.el.hidden = !filmed(album);
    // A film can be ahead of its record. Then the one that is on is still the one before.
    if (album === this.album) return;
    this.album = album;
    if (!album?.sides.flat().some(({ film }) => film && film === this.film.id)) {
      this.film.close();
      this.trouble = '';
    }
    if (!this.tag || album?.id === 'youtube') return;
    if (location.hash === this.tag) history.replaceState(history.state, '', location.pathname + location.search);
    this.tag = '';
  }

  /** `/music/player/#youtube=…` puts a film on. But only whoever has just asked for it in here has said yes to YouTube. */
  asked(): void {
    const { hash } = location;
    const link = linkOf(hash);
    const wanted = stack.wish === hash;
    stack.wish = '';
    if (!link) return;
    if (wanted) void this.bring(link);
    else if (hash !== this.tag) this.offer(link);
  }

  /** Nobody may listen to a film without seeing it. */
  leave(): void {
    if (this.coming) {
      this.turn++;
      this.coming = false;
      this.film.close();
      this.write(deck.on?.album);
    }
    if (filmed(deck.on?.album)) deck.stop();
  }
}
