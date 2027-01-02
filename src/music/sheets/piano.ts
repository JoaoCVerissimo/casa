import type { Desk } from '../../casa/desk';
import { dress, choice, field, fill, h, key, rise, tick } from '../../casa/dom';
import type { Hand } from '../desk';
import { LESSONS, type Lesson } from '../piano/course/lessons.ts';
import { spelt } from '../piano/follow.ts';
import { hands } from '../piano/hands';
import { hub } from '../piano/hub';
import { Keyboard } from '../piano/keyboard';
import { printed, rangeOf, rowFor, ROWS, short, typed, USUAL, white, whites, written, type Names, type Rows } from '../piano/notes.ts';
import { PIECES, type Piece } from '../piano/pieces';
import { score, strokes, type Score } from '../piano/score.ts';
import { known, likes } from '../piano/settings';
import { grand } from '../piano/sound/grand';
import { Stand, type Dock } from '../piano/stand';
import { named } from '../piano/words.ts';
import css from '../piano/style.css?inline';

/** Narrower than that, in pixels, and a finger covers two white keys at once. */
const LEAST = 27;

/** The piano: a course, a few pieces, and a keyboard to play all of it on. */
export function mount({ body }: Desk): Hand {
  dress(css);
  const view = h('div', { class: 'open stack' });
  const says = h('p', { class: 'says', role: 'status' });
  const manuals = h('div', { class: 'manuals' });
  const foot = key('Pedal', () => step(!grand.foot), true);
  const lower = key('Lower', () => octave(-1), true);
  const higher = key('Higher', () => octave(1), true);
  const under = h('div', { class: 'dock', hidden: true }, h('div', { class: 'top' }, says, lower, higher, foot), manuals);

  let here = false;
  let stand: Stand | null = null;
  let keyboards: Keyboard[] = [];
  let rows: Rows = { ...USUAL };
  /** What is on the keyboard at the moment: the notes of each hand, or nothing if somebody just plays. */
  let on: Score | null = null;
  /** The lowest key, for whoever just plays. */
  let from = 48;
  /** Which finger goes on which key. The next keyboard has to know as well, if the sheet gets wider. */
  let hinted: Parameters<Dock['hint']>[0] = new Map();
  /** Lets go of the microphone, and of the wire. */
  let deaf: (() => void) | null = null;
  let unplug: (() => void) | null = null;

  /* The keyboard ------------------------------------------------------------------------------- */

  const dock: Dock = {
    el: under,
    say(text, how) {
      says.textContent = text;
      says.className = how ? `says ${how}` : 'says';
    },
    hint(fingers) {
      hinted = fingers;
      for (const it of keyboards) it.hint(fingers);
    },
  };
  const step = (down: boolean) => {
    grand.foot = down;
    foot.setAttribute('aria-pressed', String(down));
  };
  step(false);
  /** What is printed on the keys of this computer. Only some browsers know. */
  let map: ReadonlyMap<string, string> | undefined;
  const typing = matchMedia('(hover: hover) and (pointer: fine)');
  const letters = (): ((key: number) => string | undefined) => {
    const all = new Map<number, string>();
    if (likes.labels && typing.matches) for (const code of [...Object.keys(ROWS.lower), ...Object.keys(ROWS.upper)]) {
      const key = typed(code, rows);
      if (key !== null) all.set(key, map?.get(code)?.toUpperCase() ?? printed(code));
    }
    return (key) => all.get(key);
  };
  function lay(): void {
    const wide = under.clientWidth;
    if (!wide) return;
    for (const it of keyboards) it.close();
    const all = on ? strokes(on) : [];
    const [right, left] = (['right', 'left'] as const).map((hand) => all.filter((s) => s.hand === hand).map((s) => s.key)) as [number[], number[]];
    rows = on ? { upper: rowFor(right, 'upper'), lower: rowFor(left, 'lower') } : { lower: from, upper: from + 12 };
    const labels = { names: likes.letters || !on ? likes.names : likes.marks ? likes.names : null, typed: letters() };
    const fits = Math.floor(wide / (wide < 480 ? 42 : 34));
    const make = (keys: number[], least: number, label: string) => {
      const [a, b] = rangeOf(keys, least);
      return new Keyboard(a, b, label, labels);
    };
    if (!on) {
      const first = whites(from);
      const many = Math.min(fits, 22);
      keyboards = [new Keyboard(white(Math.min(first, 52 - many)), white(Math.min(first, 52 - many) + many - 1), 'Keyboard', labels)];
    } else {
      const [a, b] = rangeOf([...right, ...left], 8);
      // On a phone there is no room for both hands next to each other. So they get a keyboard each, like on an organ.
      const two = right.length && left.length && wide / (whites(b) - whites(a) + 1) < LEAST;
      keyboards = two ? [make(right, Math.min(fits, 8), 'Keyboard for the right hand'), make(left, Math.min(fits, 8), 'Keyboard for the left hand')] : [make([...right, ...left], Math.min(fits, 16), 'Keyboard')];
    }
    fill(manuals, keyboards.map((it) => it.el));
    for (const it of keyboards) it.hint(hinted);
    manuals.classList.toggle('two', keyboards.length > 1);
    lower.hidden = higher.hidden = !!on;
    lower.disabled = from <= 24;
    higher.disabled = from >= 72;
    foot.hidden = !!on && !on.pedal.length;
  }
  const octave = (by: 1 | -1) => {
    hub.clear();
    from = Math.min(72, Math.max(24, from + 12 * by));
    lay();
  };
  let laid = 0;
  new ResizeObserver(() => {
    const wide = under.clientWidth;
    if (Math.abs(wide - laid) < 4) return;
    laid = wide;
    lay();
  }).observe(under);

  // The keys of the computer, as long as they are not needed for writing.
  const held = new Map<string, number>();
  const busy = (e: KeyboardEvent) => e.ctrlKey || e.metaKey || e.altKey || !!document.querySelector('dialog[open]') || (e.target instanceof Element && !!e.target.closest('select, textarea, input:not([type=radio], [type=checkbox], [type=range])'));
  const pressed = (e: KeyboardEvent) => {
    if (busy(e)) return;
    if (e.code === 'Space') {
      if (e.target instanceof Element && e.target.closest('button, a, input, summary')) return;
      e.preventDefault();
      return step(true);
    }
    const it = typed(e.code, rows);
    if (it === null) return;
    e.preventDefault();
    if (e.repeat || held.has(e.code)) return;
    held.set(e.code, it);
    hub.press(it, 0.62, 'hand', e.timeStamp);
  };
  const lifted = (e: KeyboardEvent) => {
    if (e.code === 'Space' && grand.foot) step(false);
    const it = held.get(e.code);
    if (it === undefined) return;
    held.delete(e.code);
    hub.release(it);
  };
  /** Somebody has gone to another window with a key still down. */
  const away = () => {
    for (const it of held.values()) hub.release(it);
    held.clear();
  };
  hub.listen((key) => {
    if (on || key < 0 || !here) return;
    const down = [...hub.down.keys()].sort((a, b) => a - b);
    if (down.length) dock.say(down.map((k) => `${short(written(k), likes.names)}${written(k).octave}`).join('  '));
  });

  /* What is on the sheet ------------------------------------------------------------------------ */

  const tabs = ([['lessons', 'Lessons'], ['pieces', 'Pieces'], ['play', 'Just play']] as const).map(([id, name]) => h('a', { href: `#${id}` }, name));
  const nav = h('nav', { class: 'tabs', 'aria-label': 'At the piano' }, tabs);
  const put = (tab: number, ...kids: Parameters<typeof h>[2][]) => {
    tabs.forEach((a, i) => (i === tab ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    fill(view, ...kids);
  };
  const shelve = (next: Stand | null, music: Score | null, keys = true) => {
    stand?.close();
    stand = next;
    on = music;
    hub.clear();
    dock.hint(new Map());
    // Nobody plays a list.
    under.hidden = !keys;
    lay();
    next?.open();
  };
  const ear = () => !!deaf;

  function lessons(): void {
    const next = LESSONS.find((l) => !known.done[l.id]);
    put(0,
      h('h3', { tabIndex: -1 }, 'Learn to play'),
      h('p', null, known.done[LESSONS[0]!.id] ? '' : 'You need no piano for it, and you do not have to know anything. ', `${spelt(LESSONS.length)[0]!.toUpperCase()}${spelt(LESSONS.length).slice(1)} lessons of a few minutes each. The house waits for the right note, and says where it is if you hit another one.`),
      h('ol', { class: 'list' }, LESSONS.map((l, i) => h('li', null, h('a', { href: `#${l.id}` }, h('b', null, `${i + 1}. ${l.title}`), known.done[l.id] ? h('span', { class: 'mark' }, 'done') : l === next && h('span', { class: 'mark' }, i ? 'go on here' : 'begin here'))))),
    );
    shelve(null, null, false);
    dock.say('');
  }
  function pieces(): void {
    put(1,
      h('h3', { tabIndex: -1 }, 'Pieces'),
      h('p', null, 'The easiest ones are on top. All of them are so old that they belong to everybody.'),
      h('ol', { class: 'list' }, PIECES.map((p) => {
        const it = known.pieces[p.id];
        const far = it?.weak?.length ? `bar${it.weak.length > 1 ? 's' : ''} ${it.weak.join(', ')} again` : it?.pace ? `${Math.round(it.pace * 100)}% of the speed` : it ? 'begun' : '';
        return h('li', null, h('a', { href: `#${p.id}` }, h('b', null, p.title), h('span', null, p.composer), h('span', { class: 'hard', role: 'img', 'aria-label': `Level ${p.level} of 5` }, '●'.repeat(p.level), h('i', null, '●'.repeat(5 - p.level))), far && h('span', { class: 'mark' }, far)));
      })),
    );
    shelve(null, null, false);
    dock.say('');
  }
  function free(): void {
    put(2,
      h('h3', { tabIndex: -1 }, 'Just play'),
      h('p', null, typing.matches ? 'With the mouse, or with two rows of letters: what is written on the keys is what you press. The space bar is the pedal.' : 'With as many fingers as you like. The lower you touch a key, the louder it gets.'),
      h('p', null, 'You can also play the keys in the room, or your own piano, see below.'),
    );
    shelve(null, null);
    dock.say('');
  }
  function lesson(l: Lesson): void {
    const at = LESSONS.indexOf(l);
    const after = LESSONS[at + 1];
    const task = h('p', { class: 'task' });
    const place = h('div');
    const more = key('The next exercise', () => {
      tasks.value = String(now + 1);
      take(now + 1);
    });
    const onward = h('div', { class: 'row onward' });
    let now = 0;
    const take = (i: number) => {
      now = i;
      const it = l.tasks[i]!;
      task.textContent = named(it.says, likes.names);
      fill(onward, more);
      more.hidden = i === l.tasks.length - 1;
      const music = score(it);
      const next = new Stand({ title: `${l.title}, exercise ${i + 1}`, score: music, beat: it.beat, done: () => {
        if (i < l.tasks.length - 1) return more.classList.remove('quiet');
        known.done = { ...known.done, [l.id]: new Date().toISOString() };
        const piece = PIECES.find((p) => p.id === l.then);
        fill(onward, h('p', null, 'That was this lesson.'), after && h('a', { class: 'key', href: `#${after.id}` }, `On to lesson ${at + 2}`), piece && h('a', { class: 'key quiet', href: `#${piece.id}` }, `Play ${piece.title}`));
      } }, dock, ear);
      more.classList.add('quiet');
      fill(place, next.el);
      shelve(next, music);
    };
    const tasks = choice('Exercise', l.tasks.map((_, i) => [String(i), String(i + 1)] as const), '0', (v) => take(Number(v)), true);
    put(0,
      h('h3', { tabIndex: -1 }, `${at + 1}. ${l.title}`),
      l.text.map((text) => h('p', null, named(text, likes.names))),
      l.hands && hands(),
      l.tasks.length > 1 && tasks.el,
      task, place, onward,
      h('p', { class: 'source' }, h('a', { href: '#lessons' }, 'All lessons'), l.more && ['. Where this comes from, and more about it: ', l.more.map(([name, to], i) => [i > 0 && ' and ', h('a', { href: to, target: '_blank', rel: 'noreferrer' }, name)]), '.']),
    );
    take(0);
  }
  function piece(p: Piece): void {
    const music = score(p);
    const place = h('div');
    const years = p.lived ? `${p.composer} (${p.lived[0]}–${p.lived[1]})` : p.composer;
    put(1,
      h('div', null, h('h3', { tabIndex: -1 }, p.title), h('p', { class: 'by' }, `${years}, ${p.year}`)),
      h('p', null, p.text),
      place,
      h('p', { class: 'source' }, `${p.from} ${p.rights} `, h('a', { href: p.source, target: '_blank', rel: 'noreferrer' }, 'Where I looked it up'), '. ', h('a', { href: '#pieces' }, 'All pieces'), '.'),
    );
    const next = new Stand({ id: p.id, title: p.title, score: music }, dock, ear);
    fill(place, next.el);
    shelve(next, music);
  }
  /** `/music/piano/#ode-to-joy` puts that one on the stand. */
  let shown = '';
  const read = (anyway = false) => {
    const id = location.hash.slice(1) || 'lessons';
    if (!here || (!anyway && id === shown)) return;
    const first = !shown;
    shown = id;
    const [l, p] = [LESSONS.find((l) => l.id === id), PIECES.find((p) => p.id === id)];
    if (l) lesson(l);
    else if (p) piece(p);
    else if (id === 'pieces') pieces();
    else if (id === 'play') free();
    else lessons();
    if (first || anyway) return;
    view.querySelector('h3')?.focus({ preventScroll: true });
    rise(body.closest('.place'));
  };
  addEventListener('hashchange', () => read());

  /* How somebody likes it ----------------------------------------------------------------------- */

  const again = () => read(true);
  const loud = h('input', { type: 'range', class: 'level plain', min: '0', max: '1', step: '0.05', value: String(likes.loud) });
  const volume = () => {
    grand.loud = likes.sound ? likes.loud * 1.1 : 0;
    loud.setAttribute('aria-valuetext', `${Math.round(likes.loud * 100)}%`);
  };
  loud.addEventListener('input', () => {
    likes.loud = Number(loud.value);
    volume();
  });
  volume();
  const settings = h('details', { class: 'likes' },
    h('summary', null, 'How you like it'),
    h('div', { class: 'stack' },
      choice<Names>('Names of the notes', [['letters', 'C D E'], ['sung', 'dó ré mi']], likes.names, (v) => ((likes.names = v), again()), true).el,
      h('div', { class: 'ticks' },
        tick('Show me the next key', likes.marks, (v) => ((likes.marks = v), again())).el,
        tick('Fingers on the page', likes.fingers, (v) => ((likes.fingers = v), again())).el,
        tick('Names under the notes', likes.letters, (v) => ((likes.letters = v), again())).el,
        typing.matches && tick('Letters of my computer on the keys', likes.labels, (v) => ((likes.labels = v), lay())).el,
      ),
      h('div', { class: 'row' }, tick('Sound', likes.sound, (v) => ((likes.sound = v), volume())).el, field('Volume', loud)),
    ),
  );

  /* A real piano --------------------------------------------------------------------------------- */

  const heard = h('p', { class: 'says', role: 'status' });
  const level = h('i');
  const meter = h('span', { class: 'hears', 'aria-hidden': 'true', hidden: true }, level);
  let own = false;
  const quiet = tick('My piano makes its own sound', own, (v) => (own = v));
  quiet.el.hidden = true;
  const mic = key('Listen with the microphone', async () => {
    if (deaf) return hush('I have stopped listening, and the microphone is off.');
    stand?.stop();
    try {
      const { listen } = await import('../piano/ear');
      const stop = await listen((v) => (level.style.scale = `${Math.min(1, v * 2.5).toFixed(2)} 1`));
      // They may have left while the browser was still asking.
      if (!here) return stop();
      deaf = stop;
      mic.textContent = 'Stop listening';
      meter.hidden = false;
      heard.textContent = 'I am listening. Play one note at a time. I keep quiet while you practise, so that I do not hear myself.';
    } catch (e) {
      heard.textContent = (e as Error).name === 'NotAllowedError' ? 'The browser may not use the microphone. You can allow it next to the address of this page.' : 'I cannot find a microphone.';
    }
  }, true);
  const hush = (text: string) => {
    deaf?.();
    deaf = null;
    stand?.stop();
    mic.textContent = 'Listen with the microphone';
    meter.hidden = true;
    heard.textContent = text;
  };
  const can = 'requestMIDIAccess' in navigator;
  const wire = key('Connect it with a cable', async () => {
    if (unplug) return pull('It is not connected any more.');
    try {
      const { connect } = await import('../piano/wire');
      const stop = await connect(() => own, step, (names) => {
        heard.textContent = names.length ? `Connected: ${names.join(', ')}. Play something.` : 'I am ready, but there is no piano yet. Plug it in and turn it on.';
      });
      if (!here) return stop();
      unplug = stop;
      wire.textContent = 'Disconnect it';
      quiet.el.hidden = false;
    } catch {
      heard.textContent = 'The browser may not use a piano on a cable. You can allow it next to the address of this page.';
    }
  }, true);
  const pull = (text: string) => {
    unplug?.();
    unplug = null;
    wire.textContent = 'Connect it with a cable';
    quiet.el.hidden = true;
    heard.textContent = text;
  };
  const real = h('details', { class: 'real' },
    h('summary', null, 'You have a real piano'),
    h('div', { class: 'stack' },
      h('p', null, 'Put this page on it, and play there. Any piano will do for the microphone. It hears one note at a time: of a chord, one of its notes is enough. What it hears is not recorded and not sent anywhere.'),
      h('p', null, can ? 'An electric one with a USB or MIDI cable is better: then I know every key, how hard it was, and the pedal too.' : 'An electric one could be connected with a cable, but this browser cannot do that. Safari cannot at all, on no Mac and no iPhone. Chrome, Edge and Firefox can, on a computer.'),
      h('div', { class: 'row' }, navigator.mediaDevices && mic, can && wire, meter),
      quiet.el,
      heard,
    ),
  );

  const bench = h('div', { class: 'bench' }, view, under);
  body.append(nav, bench, settings, real);

  return {
    here(now) {
      here = now;
      const listen = now ? 'addEventListener' : 'removeEventListener';
      document[listen]('keydown', pressed as EventListener);
      document[listen]('keyup', lifted as EventListener);
      window[listen]('blur', away);
      if (now) {
        hub.strings = grand;
        void grand.warm().catch(() => dock.say('The strings did not arrive. Are you online?'));
        const keyboard = (navigator as Navigator & { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } }).keyboard;
        void keyboard?.getLayoutMap?.().then((it) => ((map = it), lay()), () => undefined);
        read(!!shown && shown === (location.hash.slice(1) || 'lessons'));
      } else {
        stand?.stop('');
        away();
        step(false);
        if (deaf) hush('');
        if (unplug) pull('');
        hub.clear();
        hub.strings = null;
        grand.rest();
      }
    },
  };
}
