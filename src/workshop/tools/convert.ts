import type { Desk, Hand } from '../desk';
import { bar } from '../kit/bar';
import { amiss, calmly, choice, fill, h, key, tick, type Choice, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { facts, HALF, type Facts } from '../kit/facts';
import { codecName, FILMS, LARGE, lasts, oldPlan, SOUNDS, type FilmFacts, type FilmGoal, type Goal, type How, type Plan, type SoundGoal } from '../kit/film';
import { fresh, result, safe, save } from '../kit/files';
import { keep } from '../../casa/keep';
import { KINDS, look, stem, type Kind } from '../kit/kind';
import { EXACT_NAMES, impossible, lost, noted, NOTES, NOWHERE, STILL, type PictureGoal, type Wanted } from '../kit/lost';
import { bytes, many, plain, read } from '../../lib/numbers';
import { close, draw, open, PICTURES, raw } from '../kit/picture';
import { leavePlace } from '../kit/place';
import { Plainly, told } from '../../lib/plainly';
import { films, magick, old } from '../kit/workers';
import { writeZip } from '../kit/zip';
import type { ConvertNews } from '../things/convert';

type Sort = 'picture' | 'video' | 'sound';

/** Something that wants to be something else. */
interface Item {
  file: File;
  kind: Kind;
  sort: Sort;
  /** What a picture is made of. */
  facts?: Facts;
  noted?: boolean;
  /** It says where it was taken. */
  placed?: boolean;
  /** What a film or a sound is made of. */
  film?: FilmFacts;
  /** The same, as the program for old formats sees it. */
  older?: FilmFacts | null;
  /** A small picture of it. */
  thumb?: HTMLCanvasElement;
  /** What is going to happen to it. */
  plan?: Plan & { old?: boolean };
  /** Until I know what it is. */
  met: Promise<void>;
  /** Its place in the list. */
  el: HTMLElement;
  says: HTMLElement;
}

const PICTURE: readonly (readonly [PictureGoal, string, string])[] = [
  ['jpeg', 'JPEG', 'Small, and opens everywhere. Made for photos.'],
  ['png', 'PNG', 'Keeps every pixel, and opens everywhere.'],
  ['webp', 'WebP', 'Keeps every pixel, and takes less space than a PNG. Every browser opens it.'],
  ['avif', 'AVIF', 'Photos get very small in it. New browsers and telephones open it.'],
  ['jxl', 'JPEG XL', 'Keeps every pixel in the least space. Not everything can open it yet.'],
  ['tiff', 'TIFF', 'Keeps every pixel. Printers like it.'],
  ['gif', 'GIF', 'Has 256 colours, and can move.'],
  ['bmp', 'BMP', 'Keeps every pixel, and takes a lot of space. For old programs.'],
  ['ico', 'Icon', 'The small picture of a website, or of a program for Windows.'],
  ['mp4', 'MP4', 'Turns pictures that move into a film, which is much smaller.'],
];
const VIDEO: readonly (readonly [FilmGoal, string, string])[] = [
  ['mp4', 'MP4', 'Plays on nearly everything.'],
  ['mov', 'MOV', 'The one Apple likes, and programs for cutting films.'],
  ['mkv', 'MKV', 'Has room for anything, so nothing has to be saved again.'],
  ['webm', 'WebM', 'Made for websites.'],
  ['gif', 'GIF', 'Short, without sound, and plays by itself.'],
];
const SOUND: readonly (readonly [SoundGoal, string, string])[] = [
  ['mp3', 'MP3', 'Plays on everything.'],
  ['m4a', 'M4A', 'What is in most films fits in here as it is.'],
  ['wav', 'WAV', 'Exact, and large.'],
  ['flac', 'FLAC', 'Exact, in about half the space.'],
  ['ogg', 'Ogg', 'Small, and free for everybody.'],
];
const HOWS: readonly (readonly [How, string, string])[] = [
  ['exact', 'As it is', 'Whatever fits into the new format moves over bit by bit. Only the rest gets saved again, as well as possible.'],
  ['anywhere', 'Plays anywhere', 'Everything a telephone or a television may not know gets saved again (H.264 and AAC).'],
  ['smaller', 'Smaller', 'Everything gets saved again, and takes less space.'],
];
const TIP = (list: readonly (readonly [string, string, string])[], value: string) => list.find(([v]) => v === value)![2];

export function mount({ body, tell }: Desk<ConvertNews>): Hand {
  const my = keep('convert', { picture: 'png' as PictureGoal, exact: true, quality: 82, limit: false, most: 2000, video: 'mp4' as Goal, how: 'exact' as How, filmMost: 1280, gifMost: 480, sound: 'mp3' as SoundGoal });
  let items: Item[] = [];
  /** Changes with every question, so that old answers can be told from new ones. */
  let turn = 0;
  let planning = Promise.resolve();
  let working = false;
  let stopped = false;

  const zone = drop('Choose files', { accept: `${PICTURES},${FILMS}`, take, more: 'Pictures, films and sounds, as many as you like.' });
  const list = h('ul', { class: 'files things' });
  const more = drop('Add more', { take });
  more.className = 'drop slim';

  /** A choice, with a sentence below about what is chosen. */
  const hinted = <T extends string>(label: string, options: readonly (readonly [T, string, string])[], value: T, change: (v: T) => void) => {
    const hint = h('p', { class: 'source' }, TIP(options, value));
    const it: Choice<T> = choice<T>(label, options.map(([v, text]) => [v, text] as const), value, (v) => {
      fill(hint, TIP(options, v));
      change(v);
    }, true);
    return { it, hint };
  };

  const picture = hinted('Pictures become', PICTURE, my.picture, (v) => ((my.picture = v), change()));
  const exact = choice<'exact' | 'smaller'>('How', [['exact', 'As exact as possible'], ['smaller', 'Smaller']], my.exact ? 'exact' : 'smaller', (v) => ((my.exact = v === 'exact'), change()));
  const quality = h('input', { type: 'range', min: '30', max: '100', step: '1', value: String(my.quality), class: 'level plain' });
  const shown = h('output', null, String(my.quality));
  const limit = h('input', { inputMode: 'numeric', autocomplete: 'off', value: String(my.most) });
  const line = amiss();
  const limited = tick('No side longer than', my.limit, (on) => ((my.limit = on), change(), on && limit.select()));
  const nowhere = tick('Leave out where it was taken', true, () => change());
  const pictures = h('section', { class: 'stack', hidden: true }, picture.it.el, picture.hint, nowhere.el, exact.el,
    h('div', { class: 'field' }, h('div', { class: 'ends' }, h('small', null, 'Quality'), shown), quality),
    h('div', { class: 'limit' }, limited.el, limit, 'pixels'), line.el);
  const slide = quality.parentElement!;
  quality.setAttribute('aria-label', 'Quality');
  limit.setAttribute('aria-label', 'Longest side, in pixels');

  const video = hinted<Goal>('Films become', [...VIDEO, ...SOUND.map(([v, text, tip]) => [v, text, `Only the sound. ${tip}`] as const)], my.video, (v) => ((my.video = v), change()));
  const how = hinted('How', HOWS, my.how, (v) => ((my.how = v), change()));
  const size = choice<string>('Longest side, in pixels', [['1920', '1,920'], ['1280', '1,280'], ['854', '854']], String(my.filmMost), (v) => ((my.filmMost = Number(v)), change()), true);
  const gifSize = choice<string>('Longest side, in pixels', [['320', '320'], ['480', '480'], ['640', '640'], ['854', '854']], String(my.gifMost), (v) => ((my.gifMost = Number(v)), change()), true);
  const movies = h('section', { class: 'stack', hidden: true }, video.it.el, video.hint, how.it.el, how.hint, size.el, gifSize.el);

  const sound = hinted('Sounds become', SOUND, my.sound, (v) => ((my.sound = v), change()));
  const sounds = h('section', { class: 'stack', hidden: true }, sound.it.el, sound.hint);

  const note = h('p', { class: 'problem', 'aria-live': 'polite' });
  const progress = bar();
  const go = key('Convert', () => void run());
  go.classList.add('large');
  const stop = key('Stop', () => {
    stopped = true;
    for (const crew of [films, old, magick]) crew.stop();
  }, true);
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const work = h('div', { class: 'stack', hidden: true }, list, more, pictures, movies, sounds, note, h('div', { class: 'row' }, go, stop), progress.el, out);
  stop.hidden = true;

  quality.addEventListener('input', () => {
    my.quality = Number(quality.value);
    fill(shown, quality.value);
    change();
  });
  limit.addEventListener('input', () => {
    const n = read(limit.value);
    const ok = n !== null && n >= 1 && n <= 30000;
    line.say(limit, ok ? '' : 'That should be a number from 1 to 30,000.');
    if (ok) my.most = Math.round(n);
    limited.box.checked = my.limit = true;
    change();
  });

  const has = (sort: Sort) => items.some((i) => i.sort === sort);
  const goalOf = (it: Item): PictureGoal | Goal => (it.sort === 'picture' ? my.picture : it.sort === 'sound' ? my.sound : my.video);
  const wanted = (it: Item): Wanted => {
    const drawn = it.kind.id === 'svg';
    return { to: my.picture, exact: my.exact, most: my.limit ? my.most : drawn ? Math.max(1024, it.facts!.width!, it.facts!.height!) : undefined, nowhere: it.placed && nowhere.box.checked };
  };
  const howFor = (it: Item): How => (it.sort === 'sound' ? 'exact' : my.how);
  const mostFor = (): number | undefined => (my.video === 'gif' ? my.gifMost : my.how === 'smaller' ? my.filmMost : undefined);

  async function take(files: File[]): Promise<void> {
    if (!files.length || working) return;
    fill(note);
    fill(out);
    const wrong: string[] = [];
    for (const file of files) {
      const kind = await look(file);
      if (kind.sort === 'other') {
        wrong.push(file.name);
        continue;
      }
      const says = h('small', null, 'Having a look…');
      const it: Item = { file, kind, sort: kind.sort, el: h('li'), says, met: Promise.resolve() };
      items.push(it);
      row(it);
      it.met = meet(it);
    }
    if (wrong.length) fill(note, `${wrong.length === 1 ? `${wrong[0]} is` : `${many(wrong.length, 'file')} are`} neither a picture nor a film nor a sound, so I left ${wrong.length === 1 ? 'it' : 'them'} out.`);
    show();
  }

  function row(it: Item, about?: Kid): void {
    fill(it.el,
      h('i', { class: it.sort === 'sound' ? 'thumb disc' : 'thumb', 'aria-hidden': 'true' }, it.thumb ?? null),
      h('span', null, it.file.name, h('small', null, about ?? `${it.kind.name}, ${bytes(it.file.size)}`), it.says),
      h('button', { type: 'button', 'aria-label': `Leave ${it.file.name} out`, title: 'Leave it out', onclick: () => {
        items = items.filter((i) => i !== it);
        fill(out);
        show();
      } }, '×'));
  }

  /** Finds out what somebody has brought along. */
  async function meet(it: Item): Promise<void> {
    try {
      if (it.sort === 'picture') {
        magick.warm();
        const [seen, { bytes: b }] = await Promise.all([open(it.file, (why) => fill(it.says, why)), raw(it.file, it.kind)]);
        const about = facts(b, it.kind);
        it.placed = await (await import('../kit/tags')).placed(b);
        it.facts = { ...about, width: seen.width, height: seen.height };
        it.noted = noted(b, it.kind);
        it.thumb = small(seen.el, seen.width, seen.height);
        const screen = draw(seen.el, ...within(seen.width, seen.height, 900));
        close(seen);
        row(it, `${it.kind.name}, ${plain(seen.width)} × ${plain(seen.height)}${about.frames > 1 ? `, ${plain(about.frames)} pictures` : ''}, ${bytes(it.file.size)}`);
        tell({ done: null, picture: { it: screen, w: screen.width, h: screen.height } });
      } else {
        it.film = (await films.do('lookAt', [it.file])) ?? undefined;
        if (!it.film) {
          fill(it.says, 'An old format. Getting the program that reads it (12 MB, only once).');
          it.film = (await old.do('lookAt', [it.file])) ?? undefined;
          if (!it.film) throw new Plainly('I cannot read this one. It may be damaged, or not finished downloading.');
          it.older = it.film;
        }
        const f = it.film;
        // Some films are only sound, whatever their name says.
        if (!f.tracks.some((t) => t.sort === 'video')) it.sort = 'sound';
        const about = [it.kind.name, f.seconds && lasts(f.seconds), f.width && `${plain(f.width)} × ${plain(f.height)}`, [...new Set(f.tracks.filter((t) => t.sort !== 'other').map((t) => codecName(t.codec)))].join(' and '), bytes(it.file.size)].filter(Boolean).join(', ');
        row(it, about);
        void poster(it).then(() => row(it, about));
      }
    } catch (e) {
      const why = told(e);
      it.plan = { possible: false, never: true, loses: [why] };
      fill(it.says, h('span', { class: 'problem' }, why));
    }
    show();
  }

  async function poster(it: Item): Promise<void> {
    if (it.sort !== 'video') return;
    const f = it.film!;
    let seen: ImageBitmap | null = null;
    if (!f.old) seen = await films.do('poster', [it.file]).catch(() => null);
    else {
      const blob = await old.do('poster', [it.file, f.seconds]).catch(() => null);
      seen = blob && (await createImageBitmap(blob).catch(() => null));
    }
    if (!seen) return;
    it.thumb = small(seen, seen.width, seen.height);
    if (!working) tell({ done: null, picture: { it: seen, w: seen.width, h: seen.height } });
  }

  function show(): void {
    zone.hidden = items.length > 0;
    work.hidden = !items.length;
    fill(list, items.map((i) => i.el));
    pictures.hidden = !has('picture');
    movies.hidden = !has('video');
    sounds.hidden = !has('sound');
    // Only pictures that move can become a film.
    const moving = items.some((i) => (i.facts?.frames ?? 1) > 1 && (i.kind.id === 'gif' || i.kind.id === 'webp'));
    const film = picture.it.el.querySelector<HTMLElement>('label:has([value="mp4"])')!;
    film.hidden = !moving;
    if (!moving && my.picture === 'mp4') {
      my.picture = picture.it.value = 'png';
      fill(picture.hint, TIP(PICTURE, 'png'));
    }
    change();
  }

  /** Something is different now, so say again what is going to happen. */
  function change(): void {
    fill(out);
    const able = EXACT_NAMES.includes(my.picture);
    const both = able && my.picture !== 'png' && my.picture !== 'tiff' && my.picture !== 'bmp';
    exact.el.hidden = !(both || my.picture === 'jpeg');
    slide.hidden = exact.el.hidden || my.exact;
    limit.classList.toggle('unused', !my.limit);
    nowhere.el.hidden = !items.some((i) => i.placed);
    const onlySound = SOUNDS.includes(my.video);
    how.it.el.hidden = how.hint.hidden = my.video === 'gif' || my.video === 'wav' || my.video === 'flac';
    // A sound plays anywhere, or it does not. That is up to its format.
    how.it.el.querySelector<HTMLElement>('label:has([value="anywhere"])')!.hidden = onlySound;
    if (onlySound && my.how === 'anywhere') {
      my.how = how.it.value = 'exact';
      fill(how.hint, TIP(HOWS, 'exact'));
    }
    size.el.hidden = onlySound || my.video === 'gif' || my.how !== 'smaller';
    gifSize.el.hidden = my.video !== 'gif';
    planning = plans();
  }

  async function plans(): Promise<void> {
    const mine = ++turn;
    for (const it of items) {
      // Not known yet, or never going to be.
      if (it.sort === 'picture' ? !it.facts : !it.film) continue;
      let plan: Item['plan'];
      try {
        plan = it.sort === 'picture' ? planPicture(it) : await planFilm(it);
      } catch (e) {
        plan = { possible: false, loses: [told(e)] };
      }
      if (mine !== turn) return;
      it.plan = plan;
      fill(it.says, plan!.possible ? (plan!.loses.length ? plan!.loses.join(' ') : 'Nothing gets lost.') : h('span', { class: 'problem' }, plan!.loses.join(' ')), plan!.note ? ` ${plan!.note}` : '', plan!.old && plan!.possible && (goalOf(it) === 'gif' || plan!.loses.some((l) => l.startsWith('The picture'))) ? ' This takes a while.' : '');
    }
    ready();
  }
  const ready = () => (go.disabled = working || !items.some((i) => !i.plan || i.plan.possible));

  function planPicture(it: Item): Plan {
    const want = wanted(it);
    const no = impossible(it.facts!, want);
    if (no) return { possible: false, loses: [no] };
    if (want.to === 'mp4' && it.facts!.frames < 2) return { possible: false, loses: ['This one does not move, so it cannot become a film.'] };
    const already = untouched(it, want);
    const along = it.placed && !want.nowhere && (already || NOTES.includes(want.to)) && 'Where it was taken goes along.';
    return { possible: true, loses: already ? [...(it.facts!.cut ? [HALF] : []), ...(want.nowhere ? [NOWHERE] : [])] : lost(it.kind, it.facts!, it.noted!, want), note: [already && 'It is one already.', along].filter(Boolean).join(' ') };
  }
  /** Nothing to do: it is what it should become. */
  const untouched = (it: Item, want: Wanted) => it.kind.id === want.to && want.exact && !(want.most && want.most < Math.max(it.facts!.width!, it.facts!.height!));

  async function planFilm(it: Item): Promise<Item['plan']> {
    const goal = goalOf(it) as Goal;
    const [h_, most] = [howFor(it), mostFor()];
    let plan: Plan | null = null;
    if (!it.film!.old) {
      plan = await films.do('planFor', [it.file, goal, h_, most]);
      if (plan.possible || plan.never) return plan;
    }
    // Somebody else may know how, as long as it is not too much for them.
    if (it.file.size > LARGE) return plan ?? { possible: false, loses: ['This file is too large for the program that reads old formats.'] };
    if (it.older === undefined) {
      fill(it.says, 'Your browser cannot do that by itself. Getting a program that can (12 MB, only once).');
      it.older = await old.do('lookAt', [it.file]);
    }
    const other = it.older && oldPlan(it.older, goal, h_, most);
    return other?.possible ? { ...other, old: true } : (plan ?? { possible: false, loses: other?.loses ?? ['I do not know how to do that.'] });
  }

  async function film(it: Item, at: (share: number) => void): Promise<{ blob: Blob; end: string; says: string }> {
    const [goal, h_, most] = [goalOf(it) as Goal, howFor(it), mostFor()];
    const done = (blob: Blob, { loses }: Plan) => ({ blob, end: KINDS[goal].ends[0]!, says: loses.length ? '' : 'nothing got lost' });
    let plan: Plan = it.plan!;
    if (!it.plan!.old) {
      try {
        return done(await films.do('make', [it.file, goal, h_, most], at), plan);
      } catch (e) {
        // Some browsers promise more than they can do, like Safari with a FLAC. Before anybody has to read that, somebody else gets a try.
        if (stopped || e instanceof Plainly || it.file.size > LARGE) throw e;
        progress.go(`${it.file.name}: your browser could not do it after all. Getting a program that can (12 MB, only once).`);
        if (it.older === undefined) it.older = await old.do('lookAt', [it.file]);
        plan = it.older ? oldPlan(it.older, goal, h_, most) : plan;
        if (!it.older || !plan.possible) throw e;
      }
    }
    return done(await old.do('make', [it.file, it.older!, goal, h_, most], at), plan);
  }

  async function one(it: Item, at: (share: number) => void): Promise<{ blob: Blob; end: string; says: string }> {
    if (it.sort !== 'picture') return film(it, at);
    const want = wanted(it);
    const end = KINDS[want.to].ends[0]!;
    const { placed } = await import('../kit/tags');
    if (untouched(it, want)) {
      if (!want.nowhere) return { blob: it.file, end, says: 'exactly as it was' };
      const rest = leavePlace(new Uint8Array(await it.file.arrayBuffer()), it.kind.id);
      if (!rest || (await placed(rest))) throw new Plainly(STILL);
      return { blob: new Blob([rest], { type: it.kind.mime }), end, says: 'the same picture, without the place' };
    }
    let source = await raw(it.file, it.kind);
    if (it.kind.id === 'svg') source = await drawn(it, want);
    if (want.to === 'mp4') return { blob: await films.do('fromFrames', [await magick.do('frames', [source]), 'mp4'], at), end, says: '' };
    const { data, same } = await magick.do('checked', [source, { to: want.to, exact: want.exact, quality: want.exact ? 95 : my.quality, most: it.kind.id === 'svg' ? undefined : want.most, nowhere: nowhere.box.checked }]);
    if (want.nowhere && (await placed(data))) throw new Plainly(STILL);
    return { blob: new Blob([data], { type: KINDS[want.to].mime }), end, says: it.kind.id === 'svg' || same === null ? '' : same ? 'I compared every pixel: all the same' : 'a few pixels are slightly different' };
  }

  /** A drawing, as large as it should become. */
  async function drawn(it: Item, want: Wanted) {
    const seen = await open(it.file);
    const s = want.most! / Math.max(seen.width, seen.height);
    const canvas = draw(seen.el, seen.width * s, seen.height * s);
    close(seen);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    if (!blob) throw new Plainly('That is too large for this browser.');
    return { bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'png' as const, name: 'drawing.png' };
  }

  function busy(on: boolean): void {
    working = on;
    stop.hidden = !on;
    more.hidden = on;
    // Nothing may change under the hands of whoever is working.
    for (const it of [list, pictures, movies, sounds]) it.inert = on;
    ready();
  }

  async function run(): Promise<void> {
    if (working) return;
    stopped = false;
    busy(true);
    fill(out);
    fill(note);
    progress.go('Having a look…');
    see(progress.el);
    await Promise.all(items.map((i) => i.met));
    await planning;
    const all = items.filter((i) => i.plan?.possible);
    const made: { name: string; blob: Blob; says: string }[] = [];
    const wrong: string[] = [];
    for (const [i, it] of all.entries()) {
      progress.go(all.length > 1 ? `${it.file.name}, ${i + 1} of ${all.length}` : it.file.name);
      const at = (share: number) => {
        progress.at((i + share) / all.length);
        tell({ done: (i + share) / all.length });
      };
      if (all.length > 1) at(0);
      else tell({ done: 0 });
      try {
        const { blob, end, says } = await one(it, at);
        made.push({ name: fresh(`${safe(stem(it.file.name), 'file')}.${end}`, made.map((m) => m.name)), blob, says });
      } catch (e) {
        if (stopped) break;
        wrong.push(`${it.file.name}: ${told(e)}`);
      }
      if (stopped) break;
    }
    progress.stop();
    busy(false);
    const last = all.findLast((i) => i.thumb)?.thumb;
    tell({ done: null, ...(last ? { picture: { it: last, w: last.width, h: last.height } } : {}) });
    if (stopped) wrong.push('Stopped.');
    if (wrong.length) fill(note, wrong.map((w) => h('span', { style: 'display:block' }, w)));
    if (made.length === 1) {
      const { name, blob, says } = made[0]!;
      save(blob, name);
      fill(out, result(blob, name, against(all[0]!.file.size, blob.size), says ? `, ${says}` : ''));
    } else if (made.length) {
      fill(out,
        h('ul', { class: 'files' }, made.map(({ name, blob, says }) => h('li', null, h('span', null, name, h('small', null, bytes(blob.size), says ? `, ${says}` : '')), h('button', { type: 'button', class: 'word', onclick: () => save(blob, name) }, 'Save')))),
        h('div', null, key(`Save all ${many(made.length, 'file')} as one ZIP`, async () => save(await writeZip(made), 'converted.zip'))));
    }
    see(out);
  }

  fill(body, zone, work);
  return { take };
}

/** Brings something into view that has just appeared further down. */
const see = (el: HTMLElement) => el.scrollIntoView({ block: 'nearest', behavior: calmly() ? 'auto' : 'smooth' });

/** How much larger or smaller it has become. */
function against(before: number, now: number): string {
  const r = now / before;
  if (r > 0.95 && r < 1.05) return 'about as large as before';
  return r < 1 ? `${plain((1 - r) * 100, 0)}% smaller than before` : `${plain(r, r < 10 ? 1 : 0)} times as large as before`;
}

const within = (w: number, h_: number, most: number): [number, number] => {
  const s = Math.min(1, most / Math.max(w, h_));
  return [w * s, h_ * s];
};
/** A small picture for the list, sharp on every screen. */
function small(it: CanvasImageSource, w: number, h_: number): HTMLCanvasElement {
  const canvas = draw(it, ...within(w, h_, 320));
  canvas.removeAttribute('style');
  return canvas;
}
