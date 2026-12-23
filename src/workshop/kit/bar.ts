import { fill, h } from '../../casa/dom';

/** Says what is going on, and how far it is. */
export function bar(): { el: HTMLElement; go(says: string): void; at(share: number): void; stop(): void } {
  const line = h('progress', { max: 1 });
  const says = h('span');
  const el = h('div', { class: 'bar', role: 'status', hidden: true }, says, line);
  return {
    el,
    go(text) {
      fill(says, text);
      line.removeAttribute('value');
      el.hidden = false;
    },
    at: (share) => void (line.value = share),
    stop: () => void (el.hidden = true),
  };
}
