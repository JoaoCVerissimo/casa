import { h } from './dom';

/** YouTube wants everybody to be able to read these before they watch something. The last one is ours, and says what happens to what somebody does in here. */
export const terms = () => [
  h('a', { href: 'https://www.youtube.com/t/terms', target: '_blank', rel: 'noreferrer' }, 'terms'),
  ', Google’s ',
  h('a', { href: 'https://policies.google.com/privacy', target: '_blank', rel: 'noreferrer' }, 'privacy policy'),
  ' and the ',
  h('a', { href: `${document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/'}rules/` }, 'house rules'),
];
