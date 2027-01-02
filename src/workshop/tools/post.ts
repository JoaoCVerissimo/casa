import { choice, copier, field, fill, h, key, rise, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { bytes } from '../../lib/numbers';
import { codeIn, newCode } from '../../post/code';
import { away, leave, open, peek, whyOf } from '../../post/post';
import { Tube, type Parcel, type Stage } from '../../post/tube';
import { LETTERS, type Wait } from '../../post/wire';
import type { Desk, Hand } from '../desk';
import { fresh, safe, save } from '../kit/files';
import { doorman, proof, show as prove } from '../kit/residents';
import type { PostNews } from '../things/post';

const SORRY = {
  gone: 'There is nothing under this code. Perhaps somebody has read it already, or it has been waiting for too long.',
  slow: 'Too many wrong codes have come from where you are. Try it again in an hour.',
  no: 'The password has changed. Open the trunk with the new one first.',
  closed: 'The post is closed at the moment.',
  silent: 'Nobody answers. Are you online?',
} as const;
const WAITS: readonly (readonly [Wait, string])[] = [['hour', 'An hour'], ['day', 'A day'], ['week', 'A week']];
const STAGES: Record<Stage, string> = {
  waits: 'Waiting for somebody with the code. Leave this page open. After a quarter of an hour the code is of no use any more.',
  meets: 'You are both here. Looking for a way to each other…',
  open: 'The tube is open. Both of you can put files in.',
  over: 'The tube is closed. What has arrived is still here, until you leave this page.',
  never: 'There is no direct way between these two devices. Some offices and mobile networks do not allow one. It nearly always works when both are in the same wireless network. If one of them is a Mac, its browser also has to be allowed to reach that network: System Settings, Privacy & Security, Local Network.',
  gone: 'Nobody has come, so the code is of no use any more.',
  silent: SORRY.silent,
};

export function mount({ body, tell }: Desk<PostNews>): Hand {
  let tube: Tube | null = null;
  /** The one thing somebody is busy with. As long as there is one, nothing else is in the way. */
  const busy = h('div', { class: 'stack', hidden: true });
  const begin = h('div', { class: 'stack' });
  body.append(begin, busy);
  const start = () => {
    tube?.close();
    tube = null;
    fill(busy);
    busy.hidden = true;
    begin.hidden = false;
    fill(wrong);
    code.value = '';
    void residents();
  };
  const other = () => key('Something else', start, true);
  /** Puts something in front of everything else, and takes whoever reads this along. */
  const now = (...kids: Kid[]) => {
    begin.hidden = true;
    busy.hidden = false;
    fill(busy, ...kids);
    const first = busy.querySelector<HTMLElement>('[tabindex="-1"]');
    first?.focus({ preventScroll: true });
    // On a phone, somebody may have scrolled down to where the button was.
    rise(body.closest('section'));
  };

  /* With a code -------------------------------------------------------------------------------- */

  const code = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, placeholder: 'abcd-efgh-jkmn', class: 'code' });
  const wrong = h('p', { class: 'problem', role: 'alert' });
  const look = h('button', { type: 'submit', class: 'key' }, 'Look');
  const typed = h('form', { onsubmit: (e: SubmitEvent) => (e.preventDefault(), void find(code.value)) }, h('div', { class: 'row' }, field('Somebody has given you a code', code), look));

  async function find(text: string): Promise<void> {
    fill(wrong);
    const it = codeIn(text);
    if (!it) {
      fill(wrong, text.trim() ? 'A code has twelve letters and digits, and none of them is an i, an l, an o, a nought or a one.' : 'Type the code first.');
      return code.focus();
    }
    look.disabled = true;
    try {
      const what = await peek(it);
      if (what === 'note') offer(it);
      else meet(it);
    } catch (e) {
      code.value = it;
      fill(wrong, SORRY[whyOf(e)]);
    }
    look.disabled = false;
  }

  /** There is a note. Nobody opens it by accident, because that only works once. */
  function offer(it: string): void {
    const problem = h('p', { class: 'problem', role: 'alert' });
    const read = key('Read it', () => void (async () => {
      read.disabled = true;
      try {
        const text = await open(it);
        tell({ go: 'come' });
        now(h('p', { tabIndex: -1 }, 'Nobody else can read it any more, so this is the only one there is.'), h('blockquote', { class: 'letter' }, text), h('div', { class: 'row' }, copier(() => text, 'Copy it'), other()));
      } catch (e) {
        const why = whyOf(e);
        fill(problem, SORRY[why], why === 'silent' && ' Try it again within two minutes. After that, the note may be gone.');
        read.disabled = why === 'gone';
      }
    })());
    now(h('p', { tabIndex: -1 }, 'There is a note for you. It can be read once, and then it is gone.'), h('div', { class: 'row' }, read, other()), problem);
  }

  function meet(it: string): void {
    now(
      h('p', { tabIndex: -1 }, 'Somebody wants to exchange files with you. They go straight from one device to the other, so each of you can see the other one’s address on the internet.'),
      h('div', { class: 'row' }, key('Open the tube', () => {
        tube = new Tube(it, 'guest');
        connect(tube, null);
        void tube.come();
      }), other()),
    );
  }

  /* The tube ----------------------------------------------------------------------------------- */

  function connect(it: Tube, invitation: HTMLElement | null): void {
    const status = h('p', { role: 'status', tabIndex: -1 });
    const zone = drop('Choose files', { take: (files) => it.send(files), promise: 'They go straight to the other device, and nobody keeps them in between.' });
    const list = h('ul', { class: 'parcels' });
    const end = key('Close the tube', () => it.close(), true);
    const back = other();
    const rows = new Map<Parcel, { el: HTMLElement; size: HTMLElement; line: HTMLProgressElement; keys: HTMLElement }>();
    const names: string[] = [];
    let was: Stage | null = null;
    now(status, invitation, zone, list, h('div', { class: 'row' }, end, back));

    const row = (p: Parcel) => {
      let r = rows.get(p);
      if (!r) {
        const size = h('small');
        const line = h('progress', { max: 1, 'aria-label': p.name });
        const keys = h('span', { class: 'row' });
        r = { el: h('li', null, h('span', null, `${p.mine ? 'To them' : 'To you'}: `, h('strong', null, p.name)), size, line, keys), size, line, keys };
        rows.set(p, r);
        list.append(r.el);
        tell({ go: p.mine ? 'send' : 'come' });
      }
      return r;
    };
    const show = () => {
      if (it !== tube) return;
      if (status.textContent !== STAGES[it.stage]) status.textContent = STAGES[it.stage];
      if (invitation) invitation.hidden = it.stage !== 'waits';
      zone.hidden = it.stage !== 'open';
      end.hidden = !['waits', 'meets', 'open'].includes(it.stage);
      back.hidden = !end.hidden;
      if (it.stage !== was && it.stage === 'open') status.focus({ preventScroll: true });
      was = it.stage;
      for (const p of it.parcels) {
        const { size, line, keys } = row(p);
        line.hidden = p.done || it.stage !== 'open';
        line.value = p.size ? p.got / p.size : 0;
        const says = p.done ? `${bytes(p.size)}, ${p.mine ? 'it is there' : 'it is here'}` : it.stage === 'open' ? bytes(p.size) : `${bytes(p.size)}, not all of it`;
        if (size.textContent !== says) size.textContent = says;
        if (p.blob && !keys.firstChild) {
          // It comes from somebody else, so nobody opens it in here.
          const name = fresh(safe(p.name, 'file'), names);
          names.push(name);
          keys.append(key('Save', () => save(p.blob!, name)));
        }
      }
    };
    it.hear(show);
    show();
  }

  /* For whoever lives here ----------------------------------------------------------------------- */

  const mine = h('div', { class: 'stack' });
  const door = doorman(async (password) => {
    await prove(password);
    await residents();
  });
  let what: 'note' | 'files' = 'note';

  const words = h('textarea', { rows: 6, maxLength: LETTERS });
  let wait: Wait = 'day';
  const problem = h('p', { class: 'problem', role: 'alert' });
  const put = h('button', { type: 'submit', class: 'key' }, 'Get a code for it');
  const note = h('form', { class: 'stack', onsubmit: (e: SubmitEvent) => (e.preventDefault(), void write()) },
    field('What it says', words),
    choice<Wait>('It waits for', WAITS, wait, (v) => (wait = v), true).el, h('div', { class: 'row' }, put));
  const files = h('div', { class: 'stack' }, h('p', null, 'Files of any size go straight from this device to another one, and back. Nobody keeps them in between, so both have to be here at the same time.'), h('div', { class: 'row' }, key('Get a code', () => void ring())));
  const kind = choice<'note' | 'files'>('What to send', [['note', 'A note'], ['files', 'Files']], what, (v) => {
    what = v;
    pick();
  }, true);
  const pick = () => {
    note.hidden = what !== 'note';
    files.hidden = what !== 'files';
    fill(problem);
  };
  const send = h('div', { class: 'stack' }, kind.el, note, files, problem);
  pick();

  /** The code itself, and a link with the code in it. What comes after the # never gets to a server. */
  function codes(it: string, hint: string): HTMLElement {
    const link = `${location.origin}${location.pathname}#${it}`;
    const text = h('input', { type: 'text', readOnly: true, value: it, class: 'code', onfocus: () => text.select() });
    return h('div', { class: 'stack' }, field('The code', text, hint), h('div', { class: 'row' }, copier(() => it, 'Copy the code'), copier(() => link, 'Copy a link'),
      'share' in navigator && key('Send a link', () => void navigator.share({ url: link }).catch(() => undefined), true)));
  }

  async function write(): Promise<void> {
    fill(problem);
    if (!words.value.trim()) {
      fill(problem, 'Write something first.');
      return words.focus();
    }
    const it = newCode();
    put.disabled = true;
    try {
      await leave(it, words.value, wait, await proof());
      words.value = '';
      tell({ go: 'send' });
      const back = key('Take it back', () => void (async () => {
        await away(it).then(start, (e: unknown) => fill(sorry, SORRY[whyOf(e)]));
      })(), true);
      const sorry = h('p', { class: 'problem', role: 'alert' });
      now(h('p', { tabIndex: -1 }, `It is in the post, for ${WAITS.find(([id]) => id === wait)![1].toLowerCase()}. Whoever opens it first is the only one who ever reads it.`), codes(it, 'Whoever has it can read the note. Tell it to nobody else.'), h('div', { class: 'row' }, back, other()), sorry);
    } catch (e) {
      fill(problem, SORRY[whyOf(e)]);
    }
    put.disabled = false;
  }

  async function ring(): Promise<void> {
    fill(problem);
    const it = newCode();
    const line = new Tube(it, 'host');
    try {
      await line.ring(await proof());
      tube = line;
      connect(line, codes(it, 'Type it in on the other device, on this same page, or open the link there.'));
    } catch (e) {
      fill(problem, SORRY[whyOf(e)]);
    }
  }

  async function residents(): Promise<void> {
    const may = !!(await proof());
    fill(mine, h('h3', null, 'Send something'), may ? send : [h('p', null, 'Only I can hand out codes.'), door.el]);
  }

  begin.append(typed, wrong, mine, h('details', null, h('summary', null, 'Who can read it'), h('div', { class: 'stack' },
    h('p', null, 'Nobody but whoever has the code. The key is made out of it, here in the browser, so what lies in the post is locked, and I could not open it either. After the first time, and when its time is up, it is deleted.'),
    h('p', null, 'If you open a note and your connection breaks at that moment, this page can ask for it again. For that, the locked note stays for two more minutes at most, and nobody but this page can get it.'),
    h('p', null, 'Files never lie anywhere. To find each other, the two devices ask a server of Cloudflare what their address looks like from outside.'))));
  void residents();

  /** Somebody has come with a link. */
  const come = () => {
    const it = codeIn(location.hash);
    if (!it) return;
    // Then it is not in the way when they look for something else in where they have been.
    history.replaceState(history.state, '', location.pathname + location.search);
    void find(it);
  };
  addEventListener('hashchange', come);
  return {
    here(on) {
      if (!on) return;
      come();
      // Somebody may just have opened the trunk.
      if (busy.hidden) void residents();
    },
    take: (files) => tube?.stage === 'open' && tube.send(files),
  };
}
