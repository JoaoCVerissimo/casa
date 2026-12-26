import { copier, field, h, key } from '../../casa/dom';

/** The link that brings somebody to the table, and the ways to get it to them. */
export function invitation(what: string, link: () => string): { el: HTMLElement; text: HTMLInputElement; show(on: boolean): void } {
  const text = h('input', { type: 'text', readOnly: true, onfocus: () => text.select() });
  // Phones know everybody somebody could send it to.
  const send = 'share' in navigator && key('Send it', () => void navigator.share({ title: what, url: link() }).catch(() => undefined), true);
  const el = h('div', { class: 'invitation', hidden: true },
    field('Send this link to whoever you want to play with', text, 'The first one who opens it and sits down plays. Everybody after that can watch.'),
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
export function caller(body: HTMLElement): (mine: boolean) => void {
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
      document.title = `Your move. ${title}`;
    }
    was = mine;
  };
}
