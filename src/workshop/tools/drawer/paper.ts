import { copier, field, fill, h, key, type Kid } from '../../../casa/dom';
import { drop } from '../../../casa/drops';
import { Crew } from '../../../lib/crew';
import { bytes, plain } from '../../../lib/numbers';
import { told } from '../../../lib/plainly';
import { bar } from '../../kit/bar';
import type { DrawerJobs } from '../../kit/drawer.worker';
import { save } from '../../kit/files';

/** What every part of the drawer needs: something to write on, somebody who works it out, and something to read. */

export interface Part {
  el: HTMLElement;
  /** Somebody has brought files. */
  take?(files: File[]): void;
}

/** More than that is no fun to write in. It stays a file then. */
const SMALL = 300_000;
/** More than that nobody reads, and some browsers take seconds to lay it out. */
const SHOWN = 100_000;

export interface Paper {
  el: HTMLElement;
  area: HTMLTextAreaElement;
  /** What is on it: a text, or a file that is too large to write in. */
  readonly it: string | File;
  readonly empty: boolean;
  put(it: string | File): Promise<void>;
}

/** With `whole`, a file stays a file, however small it is, because it counts to the last byte. */
export function paper(label: string, changed: () => void, { whole = false, rows = 9, hint }: { whole?: boolean; rows?: number; hint?: string } = {}): Paper {
  let file: File | null = null;
  const area = h('textarea', { rows, spellcheck: false, autocapitalize: 'off', autocomplete: 'off', wrap: 'soft', placeholder: hint ?? '', oninput: changed });
  const says = h('span');
  const lying = h('div', { class: 'lying row' }, says, key('Take it away', () => (void put(''), area.focus()), true));
  const box = drop('Open a file', { many: false, anywhere: false, take: ([one]) => one && void put(one) });
  box.className = 'drop slim';
  async function put(it: string | File): Promise<void> {
    // A text that is small enough goes onto the paper, where somebody can change it.
    const text = typeof it === 'string' ? it : whole || it.size > SMALL ? null : await it.text();
    // These bytes are not UTF-8, so what is on the paper would not be what is in the file.
    file = text === null || /[\ufffd\0]/.test(text) ? (it as File) : null;
    area.value = file ? '' : text!;
    fill(says, h('strong', null, file?.name), h('small', null, file && bytes(file.size)));
    show();
    changed();
  }
  const written = field(label, area);
  const show = () => {
    written.hidden = !!file;
    lying.hidden = !file;
  };
  show();
  return {
    el: h('div', { class: 'stack paper-of' }, written, lying, box),
    area,
    get it() {
      return file ?? area.value;
    },
    get empty() {
      return !file && !area.value;
    },
    put,
  };
}

/** Somebody who only ever works on the latest question, and drops the one before. Null when there is a newer one. */
export function helper(): { ask<K extends keyof DrawerJobs>(job: K, ...args: Parameters<DrawerJobs[K]>): Promise<Awaited<ReturnType<DrawerJobs[K]>> | null>; drop(): void; el: HTMLElement } {
  const crew = new Crew<DrawerJobs>(() => new Worker(new URL('../../kit/drawer.worker.ts', import.meta.url), { type: 'module' }));
  const progress = bar();
  let turn = 0;
  let busy = false;
  const drop = () => {
    turn++;
    if (busy) crew.stop();
    busy = false;
    progress.stop();
  };
  return {
    el: progress.el,
    drop,
    ask(job, ...args) {
      drop();
      const mine = turn;
      busy = true;
      // Whoever is quick does not have to say so.
      const slow = setTimeout(() => mine === turn && progress.go('Working on it…'), 350);
      return crew.do(job, args, (share) => mine === turn && progress.at(share)).then(
        (got) => (mine === turn ? got : null),
        (e: unknown) => {
          if (mine !== turn) return null;
          throw e;
        },
      ).finally(() => {
        clearTimeout(slow);
        if (mine !== turn) return;
        busy = false;
        progress.stop();
      });
    },
  };
}

export interface Answer {
  el: HTMLElement;
  show(it: string, name: string): void;
  clear(): void;
}
/** What came out, to read, to copy and to save. */
export function answer(label: string): Answer {
  let [text, name] = ['', ''];
  const pre = h('pre', { tabIndex: 0, role: 'region', 'aria-label': label });
  const more = h('p', { class: 'source' });
  const el = h('div', { class: 'stack', hidden: true }, pre, more, h('div', { class: 'row chips' }, copier(() => text), key('Save', () => save(new Blob([text], { type: 'text/plain' }), name), true)));
  return {
    el,
    show(it, as) {
      [text, name] = [it, as];
      pre.textContent = it.slice(0, SHOWN);
      fill(more, it.length > SHOWN && `This is only the beginning. All of it has ${plain(it.length)} letters, and that is what you copy or save.`);
      more.hidden = it.length <= SHOWN;
      el.hidden = false;
    },
    clear: () => void (el.hidden = true),
  };
}

/** A line that says what is going on, and that somebody reads out. */
export function line(): { el: HTMLElement; say(...kids: Kid[]): void; wrong(e: unknown): void } {
  const el = h('div', { class: 'stack', 'aria-live': 'polite' });
  return { el, say: (...kids) => fill(el, ...kids), wrong: (e) => fill(el, h('p', { class: 'problem' }, told(e))) };
}
