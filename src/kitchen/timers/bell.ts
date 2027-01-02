/**
 * The timers of the kitchen, as the rest of the house knows them. There is one list of them, and it goes on wherever
 * somebody walks: what is running stands in the corner, and what is over rings until somebody has heard it.
 */
import { h } from '../../casa/dom';
import { keep, whenever } from '../../casa/keep';
import { loudspeakers } from '../../casa/loud';
import { face, goes, held, leftOf, made, more, next, over, ringing, sorted, spoken, swept, type Timer, type Timers } from './timers';

const kept = keep<{ all: Timers }>('timers', { all: {} }, 'kitchen');
const loud = keep('sound', { on: true }, 'kitchen');
const ears = new Set<() => void>();
/** Calls somebody whenever a timer begins, ends or changes. Not every second: whoever shows one has to look at the clock. */
export const listen = (ear: () => void): unknown => ears.add(ear);

export const timers = (): [id: string, timer: Timer][] => sorted(kept.all, Date.now());
export const rings = (): boolean => ringing(kept.all, Date.now()).length > 0;

/* Changing them --------------------------------------------------------------------------------- */

const write = (all: Timers) => {
  kept.all = all;
  look();
};
export function add(name: string, ms: number, of = ''): string {
  const now = Date.now();
  const id = now.toString(36) + Math.random().toString(36).slice(2, 5);
  write({ ...swept(kept.all, now), [id]: made(name, ms, now, of) });
  return id;
}
const change = (id: string, how: (t: Timer, now: number) => Timer) => {
  const it = kept.all[id];
  if (it) write({ ...kept.all, [id]: how(it, Date.now()) });
};
export const hold = (id: string): void => change(id, held);
export const goOn = (id: string): void => change(id, goes);
export const longer = (id: string, ms: number): void => change(id, (t, now) => more(t, ms, now));
export function away(id: string): void {
  const { [id]: _, ...rest } = kept.all;
  write(rest);
}
/** Somebody has heard them. They are done, so they can go. */
export function hush(): void {
  const now = Date.now();
  write(Object.fromEntries(Object.entries(kept.all).filter(([, t]) => !over(t, now))));
}

/* What it sounds like --------------------------------------------------------------------------- */

let air: AudioContext | undefined;
let out: GainNode;
/** Browsers only make noise once somebody has touched something, so this has to be called right then. */
export function open(): void {
  if (!loud.on) return;
  if (!air) {
    loudspeakers();
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    // So that a phone goes on playing music.
    if (session) session.type = 'ambient';
    try {
      air = new AudioContext({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    out = new GainNode(air, { gain: 0.8 });
    out.connect(new DynamicsCompressorNode(air, { threshold: -12, ratio: 6, attack: 0.002, release: 0.14 })).connect(air.destination);
  }
  if (air.state !== 'running') void air.resume().catch(() => undefined);
}
/** A small hammer between two bells, for a little more than a second. */
function strike(): void {
  if (!loud.on || air?.state !== 'running') return;
  for (let i = 0; i < 22; i++) {
    const at = air.currentTime + 0.02 + i * 0.056;
    for (const [hertz, much, long] of [[2093, 0.2, 0.16], [2093 * 2.76, 0.07, 0.07], [2093 * 5.4, 0.025, 0.03]] as const) {
      const bell = new OscillatorNode(air, { frequency: hertz * (i % 2 ? 1.06 : 1) });
      const fade = new GainNode(air, { gain: 0 });
      fade.gain.setValueAtTime(much, at);
      fade.gain.exponentialRampToValueAtTime(1e-4, at + long);
      bell.connect(fade).connect(out);
      bell.start(at);
      bell.stop(at + long);
    }
  }
}
export const sound = {
  get on(): boolean {
    return loud.on;
  },
  set on(it: boolean) {
    loud.on = it;
    if (it) open();
    else void air?.suspend().catch(() => undefined);
  },
};

/* Ringing --------------------------------------------------------------------------------------- */

/** So long somebody may be in the cellar. After that it only says so, and is quiet. */
const PATIENCE = 180_000;
let hammer = 0;
let second = 0;
let worker: Worker | undefined;
let nap = 0;
/** What the window is called, and what it was called before. */
let called: [now: string, before: string] | null = null;

const way = h('a', { href: '' });
const stop = h('button', { type: 'button', class: 'key', onclick: () => hush() }, 'Stop');
const label = h('div', { class: 'label', 'data-kitchen-due': '', role: 'group', 'aria-label': 'Timers', hidden: true }, way, stop);
/** Read out loud once, when something is over. */
const aloud = h('p', { class: 'aside', role: 'alert', 'data-kitchen-said': '' });

/** A dialog lies on top of everything, so as long as one is open, the label has to be in there. */
const host = (): Element | null => document.querySelector('dialog[open]') ?? document.querySelector('.casa > .corner');

function show(): void {
  const now = Date.now();
  const all = timers().filter(([, t]) => t.ends !== null);
  const loudly = all.filter(([, t]) => over(t, now));
  const first = all[0]?.[1];
  const to = host();
  if (to && label.parentElement !== to) to.append(label, aloud);
  label.hidden = !first;
  if (!first) return;
  label.toggleAttribute('data-rings', loudly.length > 0);
  stop.hidden = !loudly.length;
  const names = [...new Set(loudly.map(([, t]) => t.name))].join(' and ');
  const text = loudly.length ? `${names}: time is up` : `${face(leftOf(first, now))} ${first.name}${all.length > 1 ? ` and ${all.length - 1} more` : ''}`;
  if (way.textContent !== text) way.textContent = text;
}

function look(): void {
  const now = Date.now();
  const wake = next(kept.all, now);
  // Both of them, because one may sleep and the other may not get here at all.
  clearTimeout(nap);
  if (wake !== null) nap = window.setTimeout(look, Math.min(2 ** 31 - 1, wake - now + 5));
  if (wake !== null && !worker) {
    try {
      worker = new Worker(new URL('./wake.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = look;
    } catch {
      // Then the page has to do it alone.
    }
  }
  worker?.postMessage(wake === null ? null : wake - now + 5);

  const some = Object.values(kept.all).some((t) => t.ends !== null);
  clearInterval(second);
  if (some) second = window.setInterval(show, 250);
  show();

  const due = ringing(kept.all, now);
  const names = due.map((id) => kept.all[id]!.name).join(' and ');
  const text = due.length ? `${names}: time is up` : '';
  if (aloud.textContent !== text) aloud.textContent = text;
  if (due.length && !hammer) {
    const from = Date.now();
    strike();
    hammer = window.setInterval(() => (Date.now() - from < PATIENCE ? strike() : clearInterval(hammer)), 2200);
  } else if (!due.length && hammer) {
    clearInterval(hammer);
    hammer = 0;
  }
  // Whoever is in another window only sees what this one is called.
  if (due.length && !called) {
    called = [text, document.title];
    document.title = text;
  } else if (!due.length && called) {
    if (document.title === called[0]) document.title = called[1];
    called = null;
  }
  for (const ear of ears) ear();
}

const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
way.href = `${base}kitchen/timers/`;
way.dataset.to = 'kitchen/timers';
// Somebody has touched something, so from now on it may ring.
for (const it of ['pointerdown', 'keydown']) addEventListener(it, () => Object.keys(kept.all).length && open(), { passive: true });
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && look());
addEventListener('pageshow', look);
whenever('kitchen:timers', look);
look();

/** The same for the sheets: how much is left, in words for whoever listens. */
export const say = (t: Timer): { face: string; spoken: string; over: boolean; stopped: boolean } => {
  const now = Date.now();
  const left = leftOf(t, now);
  return { face: over(t, now) ? `+${face(now - t.ends!)}` : face(left), spoken: over(t, now) ? 'time is up' : `${spoken(left)} left`, over: over(t, now), stopped: t.ends === null };
};
/** When somebody opens a dialog or closes it, the label has to come along. */
export const settle = show;
