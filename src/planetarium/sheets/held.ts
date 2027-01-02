import { Awake } from '../../casa/awake';
import type { Desk } from '../../casa/desk';
import { fill, h, key } from '../../casa/dom';
import type { News } from '../desk';
import { goHere, HERE, named, spot } from '../ground';
import { Phone } from '../held/phone';
import type { Thing } from '../sky/things';

/**
 * Holding the phone up to the sky. The sheet makes room, and all that is left of it is a strip with what the phone points
 * at. The button is only there for a phone that may have something to say.
 */
export function holding(body: HTMLElement, tell: Desk<News['sky']>['tell'], needs: {
  /** It begins. Then whether the sun is up at the time that the room shows. */
  begin(): void;
  sunny(): boolean;
  /** Somebody wants to read about what they have touched. */
  read(): void;
}): { up: HTMLElement; strip: HTMLElement; readonly on: boolean; about(it: Thing | null): void; tick(): void; stop(): void } {
  const place = body.closest<HTMLElement>('.place')!;
  const awake = new Awake();
  let on: Thing | null = null;
  let up = false;
  let was = '';

  const phone = new Phone(() => {
    if (!up) return;
    tell({ kind: 'hold', phone });
    say();
  });
  const start = key('Hold the phone up to the sky', () => void begin());
  const note = h('p', { role: 'status', hidden: true });
  const says = h('p', { role: 'status' });
  const more = key('Read about it', () => {
    stop();
    needs.read();
  });
  const mine = key('Where I am', async () => {
    mine.disabled = true;
    const may = await goHere();
    mine.disabled = false;
    if (!may) mine.textContent = 'Not allowed';
    say();
  }, true);
  const done = key('Put it down', () => stop());
  const strip = h('div', { class: 'strip-held', hidden: true }, says, h('div', { class: 'row' }, more, mine, done));

  /** What the strip says. A screen reader reads all of it out again when it changes, so it only does when it has to. */
  function say(): void {
    if (!up) return;
    const text = on ? [h('b', null, on.name)] : [
      `The sky over ${named(spot())}, where the phone points. `,
      phone.sure ? 'If it is a bit off to one side, push it until it fits.' : 'This phone does not say where north is, so push the sky to the side until it fits.',
      needs.sunny() ? ' The sun is up. Never look for it with your eyes.' : '',
    ];
    const now = `${on?.id ?? ''} ${spot().name} ${phone.sure} ${needs.sunny()}`;
    if (now === was) return;
    was = now;
    fill(says, ...text);
    more.hidden = !on;
    mine.hidden = !!on || spot().name === HERE;
  }

  async function begin(): Promise<void> {
    start.disabled = true;
    const answer = await phone.begin();
    start.disabled = false;
    note.hidden = answer === 'yes';
    if (answer !== 'yes') {
      note.textContent = answer === 'no' ? 'Your browser does not let this page know how the phone is held. The sky still turns with a finger.' : 'This device does not say how it is held. The sky still turns with a finger.';
      return;
    }
    up = true;
    was = '';
    needs.begin();
    strip.hidden = false;
    place.classList.add('aimed');
    awake.on = true;
    tell({ kind: 'hold', phone });
    say();
    done.focus({ preventScroll: true });
  }
  function stop(): void {
    if (!up) return;
    up = false;
    phone.end();
    awake.on = false;
    strip.hidden = true;
    place.classList.remove('aimed');
    tell({ kind: 'hold', phone: null });
    start.focus({ preventScroll: true });
  }

  return {
    up: h('div', { class: 'stack', hidden: !Phone.possible }, h('div', { class: 'row' }, start), note),
    strip,
    get on() {
      return up;
    },
    about(it) {
      on = it;
      say();
    },
    tick: say,
    stop,
  };
}
