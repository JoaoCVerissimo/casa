import { h } from './dom';

/** YouTube wants everybody to be able to read these before they watch something. */
export const terms = () => [
  h('a', { href: 'https://www.youtube.com/t/terms', target: '_blank', rel: 'noreferrer' }, 'terms'),
  ' and Google’s ',
  h('a', { href: 'https://policies.google.com/privacy', target: '_blank', rel: 'noreferrer' }, 'privacy policy'),
];
