import { copier, field, fill, h, key, type Kid } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { bytes, chance, hashed, keysOf, letters } from '../../mine/secret';
import { SAYS } from '../../mine/things';
import { theLock, trunk, whyOf } from '../../mine/trunk';
import type { Desk, Hand } from '../desk';
import { bar } from '../kit/bar';
import { newPassword } from '../kit/password';
import { doorman, forget, TROUBLE } from '../kit/residents';
import { strength } from '../kit/strength';
import type { TrunkNews } from '../things/trunk';

/** How often the password is stirred. It takes a good computer about a third of a second, once for each device. */
const ROUNDS = 1_000_000;

export function mount({ body, tell }: Desk<TrunkNews>): Hand {
  /** Whether this house has a lock, as far as anybody here knows. */
  let house: 'asking' | 'none' | 'some' | 'silent' | 'closed' = 'asking';
  let was: boolean | null = null;
  const status = h('p', { role: 'status' });
  const main = h('div', { class: 'stack' });
  body.append(status, main);

  const door = doorman(async (password) => {
    try {
      await trunk.unlock(password);
    } catch (e) {
      if (whyOf(e) === 'no') tell({ go: 'no' });
      throw e;
    }
  });
  const shut = h('div', { class: 'stack' }, door.el, h('p', { class: 'source' }, 'What is on this device and what is in the trunk become one. Only where there can’t be two of something, like a game of chess you have not finished, the one in the trunk stays.'));

  const now = h('p', { class: 'source' });
  const open = h('div', { class: 'stack' },
    h('p', null, SAYS),
    h('div', { class: 'row' },
      key('Look again', () => void trunk.go(), true),
      key('Lock this device', () => (forget(), void trunk.shut()), true),
      twice('Empty the trunk', 'Really? Throw it all out', () => true, () => void trunk.empty().catch((e: unknown) => fill(now, TROUBLE[whyOf(e)])))),
    now,
    h('details', null, h('summary', null, 'A new password'), h('div', { class: 'stack' }, maker(true))),
  );
  const none = h('div', { class: 'stack' }, h('p', null, 'It has no lock yet, so it can’t be opened. If this is your house, think of a password for it. It stays in this browser.'), maker(false));
  const again = key('Try it again', () => void ask());

  /** Makes a lock out of a password: one line for whoever looks after the house. */
  function maker(other: boolean): HTMLElement {
    const note = h('p', { class: 'problem', role: 'alert' });
    const password = newPassword(() => fill(note));
    const progress = bar();
    const out = h('div', { class: 'stack', 'aria-live': 'polite' });
    const go = h('button', { type: 'submit', class: 'key' }, 'Make the lock');
    return h('form', { class: 'stack', onsubmit: (e: SubmitEvent) => (e.preventDefault(), void make()) }, password.el, go, progress.el, note, out);

    async function make(): Promise<void> {
      const no = password.wrong() ?? (strength(password.value).level < 3 ? 'This one is too easy to guess for a lock that everybody can walk up to.' : null);
      fill(out);
      if (no) {
        fill(note, no);
        return password.focus();
      }
      go.disabled = true;
      progress.go('Making a lock out of it…');
      const salt = letters(chance(16));
      const { shown } = await keysOf(password.value, bytes(salt), ROUNDS);
      const line = h('input', { type: 'text', readOnly: true, value: `1.${ROUNDS}.${salt}.${await hashed(bytes(shown))}`, onfocus: () => line.select() });
      progress.stop();
      go.disabled = false;
      const steps: Kid[] = [
        ['Write the password down somewhere safe. Nobody can get it back for you.'],
        ['At Vercel, open the project, then Settings, then Environment Variables. ', other ? 'Edit ' : 'Add one called ', h('strong', null, 'HOUSE_LOCK'), ', for Production and Preview, and put this line in.'],
        ['Under Deployments, redeploy the newest one. ', other ? 'After that, every device asks for the new password.' : 'After that, the trunk asks for the password.'],
      ];
      fill(out, field('The lock', line, 'This is not the password, and nobody can get the password out of it.'), h('div', { class: 'row' }, copier(() => line.value, 'Copy the lock')), h('ol', null, steps.map((step) => h('li', null, step))));
    }
  }

  function show(): void {
    const { open: on, busy, why, when } = trunk;
    if (on !== was && (on || was !== null)) tell({ go: on ? 'open' : 'shut' });
    was = on;
    const says = on ? 'It is open on this device. What you do in here comes along to your others.' : house === 'asking' ? 'One moment.' : house === 'some' ? (why && why !== 'no' && why !== 'none' ? TROUBLE[why] : why === 'no' ? 'There is a new password. Open it once more.' : 'It is locked. Only I have the password.') : house === 'none' ? '' : TROUBLE[house];
    if (status.textContent !== says) status.textContent = says;
    status.hidden = !says;
    const it = on ? open : house === 'some' ? shut : house === 'none' ? none : house === 'asking' ? null : again;
    if (main.firstChild !== it) {
      // Whoever has just used something in there would be nowhere.
      const held = main.contains(document.activeElement);
      fill(main, it);
      if (held) {
        status.tabIndex = -1;
        status.focus({ preventScroll: true });
      }
    }
    if (on) fill(now, busy ? 'Looking…' : why ? `${TROUBLE[why]} What you do stays on this device until then.` : when ? `The same here and in the trunk since ${new Date(when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.` : null);
  }

  async function ask(): Promise<void> {
    house = 'asking';
    show();
    try {
      house = (await theLock()) ? 'some' : 'none';
    } catch (e) {
      house = whyOf(e) === 'closed' ? 'closed' : 'silent';
    }
    show();
  }

  trunk.hear(show);
  // Whoever has the key gets in without asking.
  void trunk.begin().then(() => (trunk.open ? undefined : ask()));
  show();
  return {
    here(on) {
      if (on && trunk.open) void trunk.go();
    },
  };
}
