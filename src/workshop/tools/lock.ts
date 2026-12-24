import type { Desk, Hand } from '../desk';
import { bar } from '../kit/bar';
import { fill, h, key, tick } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { fresh, saved } from '../kit/files';
import { shelf, unpack, type Later } from '../kit/inside';
import { keep } from '../../casa/keep';
import { look, stem } from '../kit/kind';
import { bytes, many } from '../../lib/numbers';
import { askPassword, newPassword } from '../kit/password';
import { told } from '../../lib/plainly';
import { WRONG } from '../kit/wrong';
import { secret } from '../kit/workers';
import type { LockNews } from '../things/lock';

/** The name of a file that does not want to tell what is in it. */
const NAMELESS = 'locked.age';

export function mount({ body, tell }: Desk<LockNews>): Hand {
  const my = keep('lock', { nameless: false });
  /** Waiting to be locked. */
  const files: File[] = [];
  /** Waiting to be opened. */
  let shut: File[] = [];
  /** What to clear away before something else is shown. */
  let later: Later = [];

  const zone = drop('Choose files', { take, more: 'Whatever is locked already gets opened.' });
  const more = drop('Add more', { take });
  more.className = 'drop slim';
  const list = h('ul', { class: 'files' });
  const nameless = tick('Do not show what it is called either', my.nameless, (on) => (my.nameless = on));
  const note = h('p', { class: 'problem', 'aria-live': 'polite' });
  const password = newPassword(() => fill(note));
  const go = h('button', { type: 'submit', class: 'key large' }, 'Lock');
  const work = h('form', { class: 'stack', hidden: true, onsubmit: (e: SubmitEvent) => (e.preventDefault(), void close()) }, list, more, password.el, nameless.el, note, go);
  const ask = askPassword((p) => void unlock(p));
  const which = h('p');
  const wrong = h('p', { class: 'problem', 'aria-live': 'assertive' });
  const doors = h('div', { class: 'stack', hidden: true }, which, ask.el, wrong);
  const progress = bar();
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const again = key('Something else', () => start(), true);
  again.hidden = true;

  function start(): void {
    files.length = 0;
    shut = [];
    clear();
    password.value = ask.input.value = '';
    show();
  }
  function clear(): void {
    for (const f of later.splice(0)) f();
    fill(out);
    fill(note);
    fill(wrong);
  }

  async function take(got: File[]): Promise<void> {
    if (!got.length) return;
    clear();
    const kinds = await Promise.all(got.map((f) => look(f)));
    if (!files.length && kinds.every((k) => k.id === 'age')) shut = got;
    else {
      shut = [];
      files.push(...got);
    }
    show();
    if (shut.length) ask.input.focus();
  }

  function show(): void {
    zone.hidden = files.length > 0 || shut.length > 0;
    work.hidden = !files.length;
    doors.hidden = !shut.length;
    again.hidden = !zone.hidden;
    fill(which, shut.length === 1 ? [h('strong', null, shut[0]!.name), ' is locked.'] : `These ${many(shut.length, 'file')} are locked.`);
    fill(list, files.map((f, i) => h('li', null, h('span', null, f.name), h('small', null, bytes(f.size)), h('button', { type: 'button', 'aria-label': `Leave ${f.name} out`, title: 'Leave it out', onclick: () => (files.splice(i, 1), clear(), show()) }, '×'))));
  }

  async function close(): Promise<void> {
    const no = password.wrong();
    if (no) {
      fill(note, no);
      password.focus();
      return;
    }
    clear();
    go.disabled = true;
    const together = files.length > 1 || my.nameless;
    progress.go('Making a key out of the password…');
    try {
      const names: string[] = [];
      const packed = files.map((f) => {
        const name = fresh(f.name, names);
        names.push(name);
        return { name, blob: f as Blob, date: f.lastModified };
      });
      const it = await secret.do('lock', [packed, password.value, together], progress.at);
      const name = my.nameless ? NAMELESS : files.length > 1 ? `${stem(files[0]!.name)} and ${many(files.length - 1, 'more', 'more')}.zip.age` : `${files[0]!.name}.age`;
      fill(out, saved(new Blob([it], { type: 'application/octet-stream' }), name, 'locked'), h('p', { class: 'source' }, 'Without the password it stays shut, for me too. There is no way to get a lost one back. The files you chose are still where they were.'));
      tell({ go: 'lock' });
    } catch (e) {
      fill(note, told(e));
    }
    progress.stop();
    go.disabled = false;
  }

  async function unlock(p: string): Promise<void> {
    clear();
    ask.go.disabled = true;
    progress.go('Trying the password…');
    try {
      const found = [];
      for (const f of shut) {
        const blob = await secret.do('unlock', [f, p], progress.at);
        const name = f.name.replace(/\.age$/i, '');
        const zip = (await look(new File([blob.slice(0, 4096)], name))).id === 'zip';
        // One that hides its name keeps it inside.
        if (zip && (/\.zip$/i.test(name) || /^locked( |\(|$)/i.test(name))) found.push(...(await unpack(blob)));
        else found.push({ name: name === f.name ? `${stem(name)} (open)` : name, blob });
      }
      tell({ go: 'unlock' });
      fill(out, h('p', null, 'Open. For now it is only here on this page. Save it if you want to keep it.'), await shelf(found, later));
      ask.input.value = '';
      doors.hidden = true;
    } catch (e) {
      const text = told(e);
      if (text === WRONG) tell({ go: 'no' });
      fill(wrong, text);
      ask.input.select();
    }
    progress.stop();
    ask.go.disabled = false;
  }

  const how = h('details', null, h('summary', null, 'How it is locked'),
    h('div', { class: 'stack' },
      h('p', null, 'In the ', h('a', { href: 'https://age-encryption.org', target: '_blank', rel: 'noreferrer' }, 'age'), ' format, which is open to everybody. The password gets stirred for about a second (scrypt), so that trying millions of them takes forever. Every piece of the file is sealed (ChaCha20-Poly1305), and a single changed bit gets noticed.'),
      h('p', null, 'So you do not depend on this page. The free program age opens these files on any computer:'),
      h('pre', { tabIndex: 0 }, 'age --decrypt -o photo.jpg photo.jpg.age')));

  fill(body, zone, work, doors, progress.el, out, h('div', null, again), how);
  return { take };
}
