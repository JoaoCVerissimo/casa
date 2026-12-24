import { fill, h, key } from './dom';
import { Film } from './film';
import { terms } from './terms';

/** Which film it is, what the button says, and whose it is. */
export interface Showing {
  id: string;
  label: string;
  by: string;
}

/** A film that waits until somebody asks for it. Before that, nothing comes from YouTube. */
export class Screening {
  readonly el = h('div', { class: 'screening' });
  private film: Film | null = null;
  private on: Showing | null = null;

  /** Puts another one on, or none at all. */
  offer(it: Showing | null): void {
    if (it?.id === this.on?.id) return;
    this.on = it;
    this.leave();
  }

  /** Nobody is here any more. Whoever comes back finds the button again. */
  leave(): void {
    this.film?.close();
    this.film = null;
    const { on } = this;
    fill(this.el, on && [h('p', null, key(on.label, () => this.play(on))), h('p', { class: 'source' }, `${on.by} It plays on YouTube, with YouTube’s `, terms(), '.')]);
  }

  private play({ id }: Showing): void {
    const says = h('p', { class: 'says', role: 'status' });
    const nothing = () => undefined;
    this.film = new Film({ started: nothing, stopped: nothing, other: nothing, known: nothing, says: (words) => (says.textContent = words) });
    fill(this.el, this.film.el, says, h('p', { class: 'row' }, key('Take it away', () => this.leave(), true), h('a', { href: `https://www.youtube.com/watch?v=${id}`, target: '_blank', rel: 'noreferrer' }, 'Watch it on YouTube instead')));
    this.film.play(id, 0);
  }
}
