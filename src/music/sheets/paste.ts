import { field, h, unique } from '../../casa/dom';
import { linked, type Link } from '../../lib/youtube';

/** YouTube wants everybody to be able to read these before they watch something. */
export const terms = () => [
  h('a', { href: 'https://www.youtube.com/t/terms', target: '_blank', rel: 'noreferrer' }, 'terms'),
  ' and Google’s ',
  h('a', { href: 'https://policies.google.com/privacy', target: '_blank', rel: 'noreferrer' }, 'privacy policy'),
];

/** A link that is part of an address in here: `/music/player/#youtube=…`. */
export const tagOf = ({ id, at, list }: Link): string => `#${new URLSearchParams({ ...(id && { youtube: id }), ...(list && { list }), ...(at && { t: String(at) }) })}`;
export function linkOf(tag: string): Link | null {
  const ask = new URLSearchParams(tag.replace(/^#/, ''));
  return ask.has('youtube') || ask.has('list') ? linked(`youtube.com/watch?${new URLSearchParams({ v: ask.get('youtube') ?? '', list: ask.get('list') ?? '', t: ask.get('t') ?? '' })}`) : null;
}

export interface Line {
  el: HTMLElement;
  /** Writes a link into it, for whoever only has to say yes to it. */
  offer(link: string): void;
  /** Says what went wrong. */
  sorry(words: string, ...more: Node[]): void;
}

/** A line to paste a link into, and what somebody should know before they press the button. */
export function paste(go: (link: Link) => void): Line {
  const says = h('p', { class: 'says problem', role: 'status', id: unique('says') });
  const line = h('input', { type: 'text', inputMode: 'url', placeholder: 'https://', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go', 'aria-describedby': says.id });
  const put = h('button', { type: 'submit', class: 'key' }, 'Put it on');
  const sorry = (...words: (string | Node)[]) => {
    says.replaceChildren(...words);
    line.classList.toggle('wrong', !!words[0]);
  };
  line.addEventListener('input', () => sorry(''));
  const el = h('div', { class: 'paste' },
    h('form', { onsubmit: (e) => {
      e.preventDefault();
      const link = linked(line.value);
      sorry(link ? '' : line.value.trim() ? 'That does not lead to a film on YouTube.' : 'First it needs a link.');
      if (link) go(link);
      else line.focus();
    } }, h('div', { class: 'row' }, field('A link from YouTube', line), put)),
    says,
    h('small', null, 'Nothing comes from YouTube before you press that. After that its ', terms(), ' apply.'),
  );
  return {
    el,
    sorry,
    offer(link) {
      line.value = link;
      sorry('');
      put.focus();
    },
  };
}
