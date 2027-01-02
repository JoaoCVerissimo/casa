import { carry, type Desk, type Hand } from '../desk';
import { amiss, calm, choice, field, fill, h, key, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { keep } from '../../casa/keep';
import { plain } from '../../lib/numbers';
import { Plainly, told } from '../../lib/plainly';
import { bar } from '../kit/bar';
import type { Terms } from '../kit/cuts';
import { fresh, safe, saved } from '../kit/files';
import { FILMS, LARGE, type FilmFacts } from '../kit/film';
import { ending, look, stem, type Kind } from '../kit/kind';
import { clock, kept, moment } from '../kit/moments';
import { films, old } from '../kit/workers';
import type { CutNews } from '../things/cut';

/** What lies on the cutting table. */
interface Item {
  file: File;
  kind: Kind;
  facts: FilmFacts;
  /** Only something to hear. */
  sound: boolean;
  /** What to expect. Null when the program for old formats has to do it. */
  terms: Terms | null;
  /** Whether the browser can play it. */
  plays: boolean;
  url: string;
}

const HOWS = {
  exact: 'Not a single picture gets saved again. It can only begin where a whole one is stored, though, and that is every few seconds.',
  again: 'It begins exactly where you say. For that the picture has to be saved again, as well as possible. The sound stays as it is.',
};
/** So many small pictures of a film lie next to each other. */
const MANY = 12;
const [WIDE, HIGH] = [1200, 120];

export function mount({ body, tell }: Desk<CutNews>): Hand {
  const my = keep('cut', { how: 'exact' as keyof typeof HOWS });
  let it: Item | null = null;
  let part: [from: number, to: number] = [0, 0];
  /** Where the picture really begins when nothing gets saved again. */
  let real = 0;
  let now = 0;
  /** Where to stop, if somebody only wants to see the part. */
  let until = Infinity;
  let working = false;
  /** Changes with every file, so that nothing about the last one gets in the way. */
  let turn = 0;
  const names: string[] = [];

  const zone = drop('Choose a film', { accept: FILMS, many: false, take, more: 'Or a sound. One at a time.' });
  const other = drop('Take another one', { accept: FILMS, many: false, take });
  other.className = 'drop slim';
  const note = h('p', { 'aria-live': 'polite' });

  const screen = h('video', { playsInline: true, preload: 'auto', onclick: () => play(false) });
  const still = h('canvas', { width: 640, height: 360, 'aria-hidden': 'true' });
  const stage = h('div', { class: 'projected' }, screen, still);

  const strip = h('canvas', { width: WIDE, height: HIGH, 'aria-hidden': 'true' });
  const line = amiss();
  const ends = (['from', 'to'] as const).map((which) => {
    const slide = h('input', { type: 'range', min: '0', class: which, 'aria-label': which === 'from' ? 'Where it begins' : 'Where it ends', oninput: () => move(which, Number(slide.value)) });
    const text = h('input', { inputMode: 'decimal', autocomplete: 'off', spellcheck: false, size: 9 });
    text.addEventListener('input', () => {
      const at = moment(text.value);
      const wrong = at === null || at > it!.facts.seconds + 0.01;
      line.say(text, wrong ? `That should be a moment from ${clock(0)} to ${clock(it!.facts.seconds)}, or a number of seconds.` : '');
      if (!wrong) move(which, at, true);
    });
    // Whatever somebody has left in there: afterwards it says what counts.
    text.addEventListener('change', () => (line.say(text, ''), show()));
    return { slide, text };
  }) as [End, End];
  const film = h('div', { class: 'film' }, strip, h('i', { class: 'gone before' }), h('i', { class: 'gone after' }), h('i', { class: 'sooner' }), h('i', { class: 'now' }), ends.map((e) => e.slide));
  /** Somebody points at a place on the film, and wants to see it. */
  const point = (e: PointerEvent) => {
    const { left, width } = strip.getBoundingClientRect();
    seek(Math.min(1, Math.max(0, (e.clientX - left) / width)) * it!.facts.seconds);
  };
  film.addEventListener('pointerdown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    film.setPointerCapture(e.pointerId);
    point(e);
  });
  film.addEventListener('pointermove', (e) => film.hasPointerCapture(e.pointerId) && point(e));

  const start = key('Play', () => play(false));
  const only = key('Play the part', () => play(true), true);
  const keys = h('div', { class: 'row chips keys' }, start, only, key('Begin here', () => move('from', now), true), key('End here', () => move('to', now), true));
  const long = h('output', null);
  const how = choice<keyof typeof HOWS>('How', [['exact', 'As it is'], ['again', 'To the moment']], my.how, (v) => {
    my.how = v;
    ask();
    show();
  }, true);
  const hint = h('p', { class: 'source' });
  const says = h('p', { 'aria-live': 'polite' });
  const progress = bar();
  const go = key('Cut', () => void cut());
  go.classList.add('large');
  const stop = key('Stop', () => [films, old].forEach((crew) => crew.stop()), true);
  const out = h('div', { 'aria-live': 'polite' });
  const [from, to] = [field('From', ends[0].text), field('To', ends[1].text)];
  const table = h('div', { class: 'stack' }, stage, film, keys, h('div', { class: 'row timed' }, from, to, h('div', { class: 'field' }, h('small', null, 'That is'), long)), line.el, how.el, hint);
  const work = h('div', { class: 'stack' }, table, says, h('div', { class: 'row' }, go, stop), progress.el, out);

  async function take(files: File[]): Promise<void> {
    const file = files[0];
    if (!file || working) return;
    const mine = ++turn;
    screen.pause();
    fill(out);
    fill(note, 'Having a look…');
    try {
      const kind = await look(file);
      if (kind.sort === 'picture') throw new Plainly(`${file.name} is a picture.`);
      if (kind.sort === 'other') throw new Plainly(`${file.name} is neither a film nor a sound.`);
      let facts = await films.do('lookAt', [file]);
      const terms = facts && (await films.do('terms', [file, kind.id, facts.seconds]));
      if (!terms) {
        if (file.size > LARGE) throw new Plainly('It takes another program to cut this one, and the file is too large for that.');
        if (mine === turn) fill(note, 'This one takes another program. Getting it (12 MB, only once).');
        facts ??= await old.do('lookAt', [file]);
      }
      if (mine !== turn) return;
      if (!facts) throw new Plainly('I cannot read this one. It may be damaged, or not finished downloading.');
      if (!(facts.seconds > 0.1)) throw new Plainly('It does not say how long it is, so I cannot tell where to cut it.');
      if (it) URL.revokeObjectURL(it.url);
      it = { file, kind, facts, terms, sound: !facts.tracks.some((t) => t.sort === 'video'), plays: !facts.old, url: URL.createObjectURL(file) };
      fill(note);
    } catch (e) {
      if (mine === turn) fill(note, h('span', { class: 'problem' }, told(e)), /is a picture\.$/.test(told(e)) && [' ', carry('crop', [file], 'There is another tool for those.')]);
      return;
    }
    const { facts, sound, plays, url } = it;
    [part, now, real] = [[0, facts.seconds], 0, 0];
    for (const { slide } of ends) {
      slide.max = String(facts.seconds);
      slide.step = facts.seconds < 60 ? '0.01' : '0.1';
    }
    names.length = 0;
    film.classList.toggle('sounds', sound);
    if (plays) screen.src = url;
    else screen.removeAttribute('src');
    show();
    ask();
    void frame(0);
    await lay(mine);
  }

  // It may not know this kind of film, or only the sound in it.
  screen.addEventListener('error', () => mute());
  screen.addEventListener('loadedmetadata', () => it && !it.sound && !screen.videoWidth && mute());
  function mute(): void {
    if (!it || !screen.getAttribute('src')) return;
    it.plays = false;
    screen.removeAttribute('src');
    show();
    void frame(now);
  }

  /** Lays small pictures of the film onto the table, one after the other. Or how loud it is, if there is nothing to see. */
  async function lay(mine: number): Promise<void> {
    const { file, facts, sound } = it!;
    const g = strip.getContext('2d')!;
    g.fillStyle = sound ? '#f3e6c6' : '#1d130c';
    g.fillRect(0, 0, WIDE, HIGH);
    const cell = WIDE / MANY;
    /** Fills a place on the strip, and leaves out what is too much. */
    const put = (from: CanvasImageSource, i: number, sx: number, sw: number, sh: number) => {
      const k = Math.min(sw / cell, sh / HIGH);
      g.drawImage(from, sx + (sw - cell * k) / 2, (sh - HIGH * k) / 2, cell * k, HIGH * k, i * cell, 0, cell, HIGH);
    };
    if (facts.old) {
      const blob = await old.do('strip', [file, facts, MANY]).catch(() => null);
      const seen = blob && (await createImageBitmap(blob).catch(() => null));
      if (!seen || mine !== turn) return;
      if (sound) g.drawImage(seen, 0, 0, WIDE, HIGH);
      else for (let i = 0; i < MANY; i++) put(seen, i, (i * seen.width) / MANY, seen.width / MANY, seen.height);
    } else if (sound) {
      const loud = await films.do('wave', [file, 300]).catch(() => null);
      if (!loud || mine !== turn) return;
      g.fillStyle = '#6b4327';
      loud.forEach((v, i) => g.fillRect(i * 4, (HIGH - Math.max(2, v * (HIGH - 16))) / 2, 2.6, Math.max(2, v * (HIGH - 16))));
    } else {
      for (let i = 0; i < MANY; i++) {
        const seen = await films.do('still', [file, ((i + 0.5) / MANY) * facts.seconds, 320, true]).catch(() => null);
        if (mine !== turn) return;
        if (seen) put(seen, i, 0, seen.width, seen.height);
      }
    }
    tell({ strip: { it: strip, w: WIDE, h: HIGH }, sound });
  }

  /** For films the browser cannot play: a picture of the place somebody looks at. */
  const frame = async (at: number): Promise<void> => {
    if (!it || it.plays || it.sound) return;
    const mine = turn;
    const { file, facts } = it;
    const seen = facts.old ? await old.do('poster', [file, facts.seconds, Math.min(at, facts.seconds - 0.1)]).catch(() => null).then((b) => b && createImageBitmap(b).catch(() => null)) : await films.do('still', [file, at, 640]).catch(() => null);
    if (mine !== turn || at !== now || !seen) return;
    [still.width, still.height] = [seen.width, seen.height];
    still.getContext('2d')!.drawImage(seen, 0, 0);
  };
  const develop = calm(180, () => void frame(now));

  function seek(at: number): void {
    now = at;
    if (it!.plays) screen.currentTime = at;
    else develop();
    show();
  }

  function move(which: 'from' | 'to', at: number, typed = false): void {
    if (!it) return;
    const wish: [number, number] = which === 'from' ? [at, part[1]] : [part[0], at];
    part = kept(wish, it.facts.seconds, which);
    fill(out);
    if (!typed && !screen.paused) screen.pause();
    // Nobody can see the picture at the very end, so it shows the last one.
    seek(which === 'from' ? part[0] : Math.min(part[1], it.facts.seconds - 0.04));
    tell({ turn: (which === 'from' ? part[0] : part[1]) / it.facts.seconds });
    if (which === 'from') ask();
  }

  function play(part_: boolean): void {
    if (!it?.plays) return;
    if (!screen.paused && !part_) return screen.pause();
    until = part_ ? part[1] : Infinity;
    if (part_ || screen.ended) screen.currentTime = part_ ? part[0] : 0;
    void screen.play().catch(() => {});
  }
  function run(): void {
    if (screen.paused || !it) return;
    now = screen.currentTime;
    if (now >= until) screen.pause();
    show();
    requestAnimationFrame(run);
  }
  screen.addEventListener('play', () => (fill(start, 'Pause'), run()));
  screen.addEventListener('pause', () => fill(start, 'Play'));
  // While somebody looks at something else, nothing gets drawn, but it still has to stop in time.
  screen.addEventListener('timeupdate', () => screen.currentTime >= until && screen.pause());

  function show(): void {
    zone.hidden = !!it;
    work.hidden = other.hidden = !it;
    if (!it) return;
    const { facts: { seconds }, sound, plays, terms } = it;
    const again = my.how === 'again' && !!terms?.again;
    stage.hidden = sound;
    screen.hidden = !plays;
    still.hidden = plays;
    start.hidden = only.hidden = !plays;
    how.el.hidden = hint.hidden = sound || !terms?.again;
    fill(hint, HOWS[my.how]);
    for (const [name, at] of [['from', part[0]], ['real', again ? part[0] : real], ['rest', seconds - part[1]], ['now', now]] as const) film.style.setProperty(`--${name}-of`, String(at / seconds));
    ends.forEach(({ slide, text }, i) => {
      slide.value = String(part[i]!);
      slide.setAttribute('aria-valuetext', clock(part[i]!));
      if (document.activeElement !== text) text.value = clock(part[i]!);
    });
    // Whoever has pushed both of them to the right still wants to get hold of the first one.
    film.classList.toggle('late', part[0] > seconds / 2);
    fill(long, `${clock(part[1] - part[0])} of ${clock(seconds)}`);
    fill(says, about(again));
    go.disabled = working;
  }

  /** What is going to happen, before it does. */
  function about(again: boolean): Kid {
    const { sound, terms, facts } = it!;
    const sooner = part[0] - real;
    const loses = terms?.loses ?? [];
    if (again) return ['The picture gets saved again.', facts.hdr && ' Its bright colours (HDR) turn into ordinary ones.', loses.map((l) => ` ${l}`)];
    return [
      sound || sooner < 0.05 ? 'Nothing gets saved again, so nothing gets worse.' : `Nothing gets saved again, so it begins ${sooner < 0.95 ? `${plain(sooner, 1, 1)} seconds` : sooner < 1.05 ? 'a second' : `${plain(sooner, 1)} seconds`} sooner, at ${clock(real)}. That is where the last whole picture is.`,
      loses.map((l) => ` ${l}`),
      !sound && !terms?.again && sooner >= 0.05 && [' ', carry('convert', [it!.file], 'As an MP4'), ', it could begin anywhere.'],
    ];
  }

  let asked = 0;
  const find = calm(140, async () => {
    if (!it || it.sound) return;
    const [mine, at] = [++asked, part[0]];
    const found = await (it.terms ? films.do('begins', [it.file, at]) : old.do('begins', [it.file, at])).catch(() => at);
    if (mine !== asked) return;
    real = found;
    show();
  });
  function ask(): void {
    // Until I know better.
    real = part[0];
    asked++;
    find();
  }

  async function cut(): Promise<void> {
    if (!it || working) return;
    const { file, kind, terms } = it;
    const again = my.how === 'again' && !!terms?.again;
    screen.pause();
    working = go.disabled = table.inert = other.hidden = true;
    stop.hidden = false;
    fill(out);
    progress.go('Cutting…');
    try {
      const at = progress.at;
      const older = async () => old.do('cut', [file, kind.id, [it!.sound ? part[0] : await old.do('begins', [file, part[0]]), part[1]]], at);
      const made = (terms && (await films.do('cut', [file, kind.id, part, again], at))) || (await older());
      // I would rather look at it than promise something.
      const after = (await films.do('lookAt', [made])) ?? (await old.do('lookAt', [made]));
      if (!after?.seconds) throw new Plainly('Something went wrong: I cannot read what came out.');
      // The blade comes down first.
      if (tell({ cut: true })) await new Promise((r) => setTimeout(r, 420));
      const name = fresh(`${safe(stem(file.name), 'film')} cut.${ending(file.name) || kind.ends[0]}`, names);
      names.push(name);
      fill(out, saved(made, name, `${clock(after.seconds)} long`, again ? '' : ', and bit by bit what it was'));
    } catch (e) {
      fill(out, h('p', { class: 'problem' }, told(e)));
    }
    working = table.inert = false;
    stop.hidden = true;
    progress.stop();
    show();
  }

  stop.hidden = true;
  fill(body, zone, work, other, note);
  show();
  return { take, here: (on) => void (on || screen.pause()) };
}

interface End {
  slide: HTMLInputElement;
  text: HTMLInputElement;
}
