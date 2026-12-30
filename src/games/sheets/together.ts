import { calmly, copier, field, h, key } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { open } from '../sounds';
import type { Company } from '../together/company';
import type { Seat } from '../together/wire';
import { toTable } from './kit';

/** The link that brings somebody to the table, and the ways to get it to them. */
export function invitation(what: string, link: () => string, hint: string): { el: HTMLElement; text: HTMLInputElement; show(on: boolean): void } {
  const text = h('input', { type: 'text', readOnly: true, onfocus: () => text.select() });
  // Phones know everybody somebody could send it to.
  const send = 'share' in navigator && key('Send it', () => void navigator.share({ title: what, url: link() }).catch(() => undefined), true);
  const el = h('div', { class: 'invitation', hidden: true },
    field('Send this link to whoever you want to play with', text, hint),
    h('div', { class: 'row' }, copier(link, 'Copy the link'), send));
  return {
    el,
    text,
    show(on) {
      el.hidden = !on;
      if (on && text.value !== link()) text.value = link();
    },
  };
}

/** Whoever waits for somebody's move often looks at something else meanwhile. Then it says so on the tab. */
export function caller(body: HTMLElement, says: string): (mine: boolean) => void {
  const { title = '' } = body.closest<HTMLElement>('[data-title]')!.dataset;
  let was = false;
  let called = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !called) return;
    called = false;
    document.title = title;
  });
  return (mine) => {
    if (mine && !was && document.hidden) {
      called = true;
      document.title = `${says} ${title}`;
    }
    was = mine;
  };
}

export interface Words {
  /** What somebody gets invited to. */
  what: string;
  /** What it says on the tab. */
  mine: string;
  /** Back to playing without anybody else. */
  alone: string;
  /** Where whoever invites somebody sits. */
  seat: () => Seat;
}

/** Everything on a sheet that has to do with playing with somebody. */
export function company(game: Company, body: HTMLElement, { what, mine, alone, seat: mySeat }: Words): { link: HTMLElement; problem: HTMLElement; keys: HTMLElement[]; show(): void } {
  const link = invitation(what, () => game.with!.link, 'The first one who opens it and sits down plays. Everybody after that can watch.');
  const call = caller(body, mine);
  const then = (act: () => void) => () => {
    act();
    toTable(body);
  };
  const sit = key('Sit down', then(() => {
    open();
    void game.with!.sit();
  }));
  const stop = twice('Give up', 'Really? Then they win', () => true, () => void game.with!.stop());
  const more = key('Once more', then(() => void game.again()));
  const invite = key('Play with somebody', () => void game.invite(mySeat()), true);
  const goOn = key('Go on with somebody', then(() => game.goOn()), true);
  const home = key(alone, then(() => game.join(null)), true);
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });

  return {
    link: link.el,
    problem,
    keys: [sit, more, stop, invite, goOn, home],
    show() {
      const { with: table, finished: over, problem: wrong } = game;
      const { seat = 0, free = 0, next = '' } = table?.state ?? {};
      // As soon as a key is hidden, the browser may forget that somebody was there.
      const held = document.activeElement;
      problem.hidden = !wrong;
      problem.textContent = wrong;
      call(!!table && game.mine);
      link.show(!!seat && !!free && !over);
      sit.hidden = !(table?.state && !seat && free && !over);
      stop.hidden = !(seat && !free && !over);
      more.hidden = !((seat && over) || next);
      more.textContent = seat ? 'Once more' : 'Watch the next one';
      invite.hidden = !!table;
      goOn.hidden = !game.left;
      home.hidden = !table;
      // Whoever has just pressed a key that is gone now goes on with the next thing there is.
      if (!held?.closest('[hidden]') || !body.contains(held)) return;
      (link.el.hidden ? sit.parentElement!.querySelector<HTMLElement>('button:not([hidden], :disabled)') : link.text)?.focus({ preventScroll: true });
      // On a phone, it may be further up.
      if (!link.el.hidden) link.el.scrollIntoView({ block: 'nearest', behavior: calmly() ? 'auto' : 'smooth' });
    },
  };
}
