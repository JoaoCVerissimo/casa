import type { Desk } from '../casa/desk';
import { fill, h, key, tick, type Kid } from '../casa/dom';
import { bytes } from '../lib/numbers';
import { bar } from '../workshop/kit/bar';
import { able, busy, giveBack, hear, list, sizes, stop, take, taken } from './app';
import type { KeyNews } from './desk';
import type { Bundle } from './list';
import { alone, offer } from './offer';
import { Changed } from './pack';

/** What can come along on top of the house. */
const MORE = [
  ['records', 'The records that are kept in here'],
  ['engines', 'The large engines of the workshop, for old films, rare kinds of pictures, and reading scans'],
  ['words', 'The dictionaries for the books, English and Portuguese'],
] as const satisfies [Bundle, string][];

const wrong = (why: unknown): string => {
  if (why instanceof Changed) return 'The house has been rebuilt while you were packing. Reload the page, and try it once more.';
  if (why instanceof DOMException && why.name === 'QuotaExceededError') return 'There is not enough room for it on this device.';
  return 'Not all of it has arrived. Are you online? What is here already stays, so the next try goes on from there.';
};

export function mount({ body, tell }: Desk<KeyNews>): void {
  /** What somebody has with them, or null if the key is still on its stand. */
  let has: Bundle[] | null = null;
  const extra = new Set<Bundle>();
  let size: Record<Bundle, number> | null = null;

  const progress = bar();
  const halt = key('Stop', stop, true);
  const packing = h('div', { class: 'stack' }, progress.el, h('div', null, halt));
  const says = h('p', { 'aria-live': 'polite' });
  const problem = h('p', { class: 'problem', role: 'status' });
  const go = key('Take it', () => void fetchIt());
  go.classList.add('large');
  const back = key('Put it back', async () => {
    back.disabled = true;
    await giveBack();
    back.disabled = false;
    has = null;
    extra.clear();
    tell({ share: null, gone: false });
    show();
    go.focus();
  }, true);
  const ticks = MORE.map(([id, name]) => {
    const weighs = h('small');
    const it = tick([name, weighs], false, (on) => {
      if (on) extra.add(id);
      else extra.delete(id);
      // Whoever has the key already does not have to take it again for this.
      if (has) void fetchIt();
    });
    return { id, weighs, ...it };
  });
  const choose = h('fieldset', { class: 'more' }, h('legend', null, 'What else should come along?'), ticks.map((t) => t.el));
  const app = h('div', { class: 'stack' });

  async function fetchIt(): Promise<void> {
    fill(problem);
    // What somebody has just pressed is about to go away. Whoever uses a keyboard should not have to look for where they are.
    const from = document.activeElement as HTMLElement | null;
    const first = !has;
    try {
      await take([...extra]);
      has = await taken();
      tell({ share: null, gone: !!has });
    } catch (why) {
      // Whoever has stopped it knows why.
      if (!(why instanceof DOMException && why.name === 'AbortError')) {
        console.warn(why);
        fill(problem, wrong(why));
      }
      tell({ share: null, gone: !!has });
      if (has) reset(has);
    }
    const lost = document.activeElement === halt || document.activeElement === document.body;
    show();
    // On a Mac, Safari does not give the focus to a button that somebody has clicked, so there may be no place to go back to.
    if (lost) (first && has ? back : from === document.body ? go : from)?.focus();
  }
  function reset(to: readonly Bundle[]): void {
    extra.clear();
    for (const b of to) if (b !== 'house') extra.add(b);
  }

  function show(): void {
    const on = busy();
    packing.hidden = !on;
    go.hidden = on || !!has;
    back.hidden = on || !has;
    choose.disabled = on;
    for (const { id, box, weighs } of ticks) {
      box.checked = extra.has(id);
      fill(weighs, size && ` ${bytes(size[id])}`);
    }
    if (has) fill(says, 'You have the key. The whole house is on this device, and it opens without the internet. When I build something new, it comes along by itself the next time you are online.');
    else fill(says, 'That is every room with everything in it: the tools, the workouts, the games and the books.', size && ` It takes ${bytes(size.house)}.`);
    apps();
  }

  /** How it gets an icon of its own. Some browsers let the page ask for it, and in the others somebody has to know where to look. */
  function apps(): void {
    const line = (name: string, ...how: Kid[]) => h('li', null, h('b', null, name), ' ', how);
    if (alone()) return fill(app, h('p', null, 'This is the app already.'));
    if (offer.there) {
      return fill(app, h('p', null, 'The house gets an icon of its own, and a window with nothing around it. Nobody has to go to a shop for that.'), h('div', null, key('Install it', () => void offer.take().then((yes) => {
        show();
        if (yes) fill(app, h('p', { role: 'status' }, 'There it is. Look for the blue door.'));
      }))));
    }
    fill(app, h('p', null, 'The house gets an icon of its own, and a window with nothing around it. Your browser knows how:'), h('ul', null,
      line('Chrome and Edge', 'have “Install” in the menu, on Android as well as on a computer. If it isn’t there, you may have the app already.'),
      line('Safari', 'has “Add to Home Screen” under Share. On a Mac it says “Add to Dock”.')));
  }

  if (!able) return fill(body, h('p', { class: 'problem' }, 'This browser can’t keep a house. In a private window that is normal.'));
  hear((share) => {
    if (share === null) progress.stop();
    else {
      if (progress.el.hidden) progress.go('Packing…');
      progress.at(share);
      if (packing.hidden) {
        show();
        halt.focus();
      }
    }
    tell({ share, gone: !!has });
  });
  offer.hear(show);
  fill(body, says, choose, h('div', { class: 'row' }, go, back), packing, problem, h('h3', null, 'As an app'), app, h('h3', null, 'What still needs the internet'),
    h('p', { class: 'source' }, 'Whatever comes from somebody else: prices, news, launches, films from YouTube and people who read aloud. So does everything that goes to another device. What you keep in here, like your workouts, has always been on this one, and stays there if you put the key back.'));
  show();
  void taken().then((it) => {
    has = it;
    if (it) reset(it);
    tell({ share: null, gone: !!it });
    show();
  });
  list().then((it) => {
    size = sizes(it);
    show();
  }, () => undefined);
}
