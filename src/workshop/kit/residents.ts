import { fill, h } from '../../casa/dom';
import { held } from '../../mine/held';
import { known, tried, type Trouble } from '../../mine/trunk';
import { told } from '../../lib/plainly';
import { bar } from './bar';
import { askPassword } from './password';

/** What to say when the lock of the house does not open. */
export const TROUBLE: Record<Trouble, string> = {
  no: 'This is not the password.',
  slow: 'Too many wrong passwords have come from where you are. Try it again in an hour.',
  closed: 'This is closed at the moment. The house can’t reach the place where it keeps these things.',
  silent: 'Nobody answers. Are you online?',
  none: 'This house has no lock yet. The trunk can make one.',
  old: 'Somebody else was faster. Try it once more.',
  stuck: 'This is the password, but this browser doesn’t keep anything, so the trunk can’t stay open. Perhaps it is a private window.',
  emptied: 'The trunk has been emptied. This device has kept everything it had, and forgotten the key.',
};

/** Asks for the password of the house, and passes on what it opens. */
export function doorman(open: (password: string) => Promise<void>): { el: HTMLElement; focus(): void } {
  const wrong = h('p', { class: 'problem', role: 'alert' });
  const progress = bar();
  const ask = askPassword((password) => void (async () => {
    fill(wrong);
    ask.go.disabled = true;
    progress.go('Trying the password…');
    try {
      await open(password);
      ask.input.value = '';
    } catch (e) {
      const why = known(e);
      fill(wrong, why ? TROUBLE[why] : told(e));
      ask.input.select();
    }
    progress.stop();
    ask.go.disabled = false;
  })());
  // This one belongs to the house, so whoever has a password manager may let it remember it.
  ask.input.autocomplete = 'current-password';
  return { el: h('div', { class: 'stack' }, ask.el, progress.el, wrong), focus: () => ask.input.focus() };
}

/** What whoever lives here shows at the door. On a borrowed computer it is only remembered until the page is closed. */
let shown = '';
export async function proof(): Promise<string> {
  return shown || ((await held().catch(() => null))?.shown ?? '');
}
export async function show(password: string): Promise<void> {
  shown = (await tried(password)).shown;
}
export const forget = (): void => void (shown = '');
