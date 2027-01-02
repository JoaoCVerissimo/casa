import type { ExpandedTags } from 'exifreader';
import { carry, type Desk, type Hand } from '../desk';
import { cleanable } from '../kit/clean';
import { mainColours } from '../kit/colours';
import { copier, fill, h, key, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { bar } from '../kit/bar';
import { aboutDrawing, cleanDrawing } from '../kit/drawing';
import { facts, HALF, type Facts } from '../kit/facts';
import { save, saved } from '../kit/files';
import { FILMS, LARGE, type FilmNotes } from '../kit/film';
import { filmSections, filmStory, knowFilm, tellingFilm, type FilmKnown } from '../kit/filmed';
import { ending, kindOf, KINDS, look, stem, type Kind } from '../kit/kind';
import { AGAIN } from '../kit/again';
import { lost } from '../kit/lost';
import type { KindId } from '../kit/magick';
import { doubt, everything, know, sections, story, telling, type Known, type Row } from '../kit/notes';
import { bytes, many, plain } from '../../lib/numbers';
import { close, draw, open, PICTURES, type Opened } from '../kit/picture';
import { Plainly, told } from '../../lib/plainly';
import { and } from '../../lib/written';
import { an, fingerprint, inWords, map, named, raw, savedHere, shape, table } from '../kit/sheets';
import { read } from '../kit/tags';
import { films, magick, old, own } from '../kit/workers';
import type { MetadataNews } from '../things/metadata';

/** Where the camera was looking, in degrees. */
function facing(tags: ExpandedTags): number | null {
  const it = Number((tags.exif as Record<string, { description?: string }> | undefined)?.GPSImgDirection?.description ?? NaN);
  return Number.isFinite(it) ? it : null;
}

/** Looks for a word in a file. */
function holds(b: Uint8Array, word: string): boolean {
  const w = Uint8Array.from(word, (c) => c.charCodeAt(0));
  for (let i = b.indexOf(w[0]!); i >= 0; i = b.indexOf(w[0]!, i + 1)) if (w.every((v, k) => b[i + k] === v)) return true;
  return false;
}

/** One, two and three. */
const signature = (): Kid => [h('h3', null, 'Signed'), h('p', null, 'It carries Content Credentials (C2PA): a signed note about where it comes from and what was done to it. '), h('p', { class: 'source' }, 'Whether the signature is right, I do not check.')];

export function mount({ body, tell }: Desk<MetadataNews>): Hand {
  let pic: Opened | null = null;
  /** Changes with every file, so that nobody waits for an answer about the one before. */
  let turn = 0;
  const accept = `${PICTURES},${FILMS}`;
  const zone = drop('Choose a file', { accept, many: false, take, more: 'A picture, a film or a sound.' });
  const again = drop('Look at another one', { accept, many: false, take });
  again.className = 'drop slim';
  const note = h('p', { 'aria-live': 'polite' });
  const sheet = h('div', { class: 'stack' });
  again.hidden = true;

  async function take([file]: File[]): Promise<void> {
    if (!file) return;
    const mine = ++turn;
    fill(note, 'Reading…');
    try {
      const kind = await look(file);
      if (kind.sort === 'video' || kind.sort === 'sound') return await film(file, kind, mine);
      if (kind.sort === 'other') throw new Plainly(`${file.name} is neither a picture nor a film nor a sound${kind.id === 'file' ? '' : `, it is ${an(kind.name)}`}.`);
      const it = await open(file, (why) => fill(note, why));
      const b = new Uint8Array(await file.arrayBuffer());
      const [tags, hash] = await Promise.all([read(b), crypto.subtle?.digest('SHA-256', b)]);
      if (mine !== turn) return close(it);
      ready();
      pic = it;
      show(it, b, tags, hash);
      tell({ picture: { it: it.el, w: it.el.naturalWidth || it.width, h: it.el.naturalHeight || it.height } });
    } catch (e) {
      if (mine === turn) fill(note, h('span', { class: 'problem' }, told(e)));
    }
  }
  /** There is something to read now, instead of a place to put it. */
  function ready(): void {
    if (pic) close(pic);
    pic = null;
    fill(note);
    zone.hidden = true;
    again.hidden = false;
  }

  /* Films and sounds --------------------------------------------------------------------------- */

  async function film(file: File, kind: Kind, mine: number): Promise<void> {
    let it = await films.do('notes', [file]).catch(() => null);
    if (!it) {
      if (file.size > LARGE) throw new Plainly('This is an old format, and too large for the program that reads those.');
      if (mine === turn) fill(note, 'An old format. Getting the program that reads it (12 MB, only once).');
      it = await old.do('notes', [file]);
    }
    if (!it) throw new Plainly('I cannot read this one. It may be damaged, or not finished downloading.');
    const seen = await still(file, it);
    if (mine !== turn) return;
    ready();
    const known = knowFilm(it);
    const print = h('span', null, 'Working it out…');
    fill(sheet,
      h('div', { class: 'row meet' }, seen && h('div', { class: 'mounted' }, framed(seen, file.name)), h('div', { class: 'story' }, filmStory(it, known).map((line) => h('p', null, line)))),
      copyOfFilm(file, kind, it, known),
      filmSections(it, known, file.size).map(({ name, rows }) => [h('h3', null, name), table(rows), name === 'Where' && known.place && map(known.place, known.facing)]),
      it.signed && signature(),
      h('h3', null, 'The file'), table([...named(file, kind), { name: 'Size', value: bytes(file.size) }, savedHere(file), fingerprint(print)]),
      raw(it.labels),
    );
    if (seen) tell({ picture: { it: seen, w: seen.width, h: seen.height } });
    // A large film takes a while to go through, and nobody has to wait for that.
    fill(print, await own.do('fingerprint', [file]).then(inWords, () => 'I could not read all of it'));
  }

  /** One picture out of a film, or the cover of a record. */
  async function still(file: File, it: FilmNotes): Promise<ImageBitmap | null> {
    try {
      if (it.strands.some((s) => s.sort === 'video')) {
        if (!it.facts.old) return await films.do('poster', [file]);
        const blob = await old.do('poster', [file, it.facts.seconds]);
        return blob && (await createImageBitmap(blob));
      }
      return it.cover && (await createImageBitmap(new Blob([it.cover.data as BlobPart], { type: it.cover.type })));
    } catch {
      return null;
    }
  }
  function framed(it: ImageBitmap, name: string): HTMLElement {
    const s = Math.min(1, 420 / Math.max(it.width, it.height));
    const el = draw(it, it.width * s, it.height * s);
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', name);
    return el;
  }

  function copyOfFilm(file: File, kind: Kind, it: FilmNotes, known: FilmKnown): Kid {
    // Nothing gets promised that I could not keep.
    if (kind.id === 'ts') return h('p', { class: 'source' }, 'This format has no place for notes. Some video cameras write the date in between the pictures, though, and I cannot take that out.');
    const count = tellingFilm(it.labels).length;
    const gone = [count > 0 && many(count, 'note'), known.place && 'the place', it.made && 'the day it was made', it.chapters.length > 0 && 'its chapters', it.beside.length > 0 && 'what runs alongside'].filter(Boolean) as string[];
    const out = h('div', { 'aria-live': 'polite' });
    const progress = bar();
    const go = key('Save a clean copy', async () => {
      go.disabled = true;
      fill(out);
      progress.go('Moving it into a new box…');
      try {
        let clean = it.facts.old ? null : await films.do('clean', [file, kind.id], progress.at);
        if (!clean) {
          if (file.size > LARGE) throw new Plainly('This file is too large for the program that can do that.');
          progress.go('Getting a program that can do that (12 MB, only once).');
          clean = await old.do('clean', [file, kind.id, it.facts.seconds], progress.at);
        }
        const again = it.facts.old ? await old.do('notes', [clean]) : await films.do('notes', [clean]);
        const left = again ? tellingFilm(again.labels).length + again.beside.length + again.chapters.length + (again.made ? 1 : 0) : 0;
        fill(out, saved(clean, `${stem(file.name)} clean.${ending(file.name) || kind.ends[0]}`, !again ? 'I could not read it again, so have a look yourself' : left ? `${many(left, 'note')} left` : 'I looked again: nothing is left'));
      } catch (e) {
        fill(out, h('p', { class: 'problem' }, told(e)));
      }
      progress.stop();
      go.disabled = false;
    });
    const what = it.strands.some((s) => s.sort === 'video') ? 'Picture and sound stay' : 'The sound stays';
    return h('div', { class: 'stack' }, h('div', { class: 'row' }, go, h('p', { class: 'source beside' }, gone.length ? `Without ${and(gone)}. ${what} the same, bit by bit.` : 'There is hardly anything to clean.')), progress.el, out);
  }

  /* Pictures ----------------------------------------------------------------------------------- */

  function show(it: Opened, b: Uint8Array, tags: ExpandedTags, hash?: ArrayBuffer): void {
    const { file, kind } = it;
    const about = facts(b, kind);
    const known = know(tags);
    const signed = holds(b, 'jumbc2pa') || holds(b, 'c2pa.claim');
    const extra = about.end !== null && about.end < b.length ? b.subarray(about.end) : null;
    const rest = extra && extra.some((v) => v !== 0) ? extra : null;
    const all = everything(tags);
    const talk = telling(all);
    const lines = kind.id === 'svg' ? aboutDrawing(new TextDecoder().decode(b)) : [];
    const words = story(known, { drawing: kind.id === 'svg' && !lines.length, name: file.name, extra: rest?.length ?? 0, notes: talk.length });
    if (lines.length) words.splice(0, 1, `A drawing. It is written in words, and ${lines.length > 1 ? 'some of them say' : 'one of them says'} more than what to draw.`);
    const maybe = doubt(known, kind.id, { phone: matchMedia('(hover: none)').matches, apple: /^Apple/.test(navigator.vendor) });
    if (maybe) words.push(maybe);

    if (about.cut) words.push(HALF);

    fill(sheet,
      h('div', { class: 'row meet' }, h('div', { class: 'mounted' }, h('img', { src: it.url, alt: file.name })), h('div', { class: 'story' }, words.map((line) => h('p', null, line)))),
      copyOf(it, b, about, known, talk.length || lines.length, !!rest, !!maybe),
      lines.length > 0 && [h('h3', null, 'Written in it'), table(lines)],
      sections(tags, known).map(({ name, rows }) => [h('h3', null, name), table(rows), name === 'Where' && known.place && map(known.place, facing(tags))]),
      signed && signature(),
      h('h3', null, 'The picture'), table(looks(it, about, tags)),
      swatches(it),
      preview(tags, it),
      h('h3', null, 'The file'), paper(it, b, about, hash),
      rest && behind(rest, it),
      about.comments.length > 0 && [h('h3', null, 'Written into it'), about.comments.map((c) => h('blockquote', null, c.slice(0, 2000)))],
      raw(all),
      h('p', { class: 'source' }, 'That is what it says about itself. Whether something is hidden in it, ', carry('xray', [file], 'the X-ray'), ' knows better.'),
    );
  }

  /** The key that saves a copy without all of it. */
  function copyOf(it: Opened, b: Uint8Array, about: Facts, known: Known, notes: number, extra: boolean, maybe: boolean): Kid {
    const { kind } = it;
    // Only a JPEG can be cleaned piece by piece until there is no more of it. From the others, something would be missing.
    if (about.cut && kind.id !== 'jpeg') return h('p', { class: 'source' }, 'Half a picture I cannot clean.');
    const whole = cleanable(b, kind.id);
    const same = whole || (AGAIN as readonly string[]).includes(kind.id);
    const drawn = kind.id === 'svg';
    const to: Kind = same || drawn ? kind : KINDS.png;
    const out = h('div', { 'aria-live': 'polite' });
    const go = key(same || drawn ? 'Save a clean copy' : 'Save a clean copy as PNG', async () => {
      go.disabled = true;
      fill(out);
      try {
        const it_ = { bytes: b, kind: kind.id as KindId, name: it.file.name };
        const clean = drawn ? new TextEncoder().encode(cleanDrawing(new TextDecoder().decode(b))) : whole ? await own.do('clean', [b, kind.id]) : same ? await magick.do('strip', [it_]) : await magick.do('strip', [{ bytes: await magick.do('convert', [it_, { to: 'png', exact: true, quality: 100 }]), kind: 'png', name: 'it.png' }]);
        const left = drawn ? aboutDrawing(new TextDecoder().decode(clean)).filter((r) => !['Title', 'Written in it'].includes(r.name)) : telling(everything(await read(clean)));
        fill(out, saved(new Blob([clean as BlobPart], { type: to.mime }), `${stem(it.file.name)} clean.${to.id === kind.id ? ending(it.file.name) || to.ends[0] : to.ends[0]}`, left.length ? `${many(left.length, 'note')} left` : 'I looked again: nothing is left'));
      } catch (e) {
        fill(out, h('p', { class: 'problem' }, told(e)));
      }
      go.disabled = false;
    });
    const gone = [notes > 0 && many(notes, 'note'), known.place && 'the place', known.serial && 'the serial number', extra && 'what comes after the picture'].filter(Boolean) as string[];
    // Whatever does not stay the same gets said, even if there is nothing to take out.
    const stays = drawn ? 'It looks the same.' : whole || (same && kind.id !== 'tiff') ? 'The picture itself stays the same, to the last pixel.' : null;
    const loses = stays ? null : same ? 'This one has to be written anew, with 8 bits for every colour at most.' : ['This format cannot be cleaned as it is.', ...lost(kind, about, false, { to: 'png', exact: true })].join(' ');
    return h('div', { class: 'stack' }, h('div', { class: 'row' }, go, h('p', { class: 'source beside' }, [gone.length ? `Without ${and(gone)}.` : `There is hardly anything to clean${maybe ? ' in the file that got here' : ''}.`, gone.length ? (stays ?? loses) : loses].filter(Boolean).join(' '))), out);
  }

  function looks(it: Opened, about: Facts, tags: ExpandedTags): Row[] {
    const { width: w, height: hi, kind } = it;
    if (kind.id === 'svg') return [{ name: 'Size', value: `${plain(w)} × ${plain(hi)}, or as large as you like`, why: 'It is made of lines, not of pixels, and stays sharp' }, { name: 'Shape', value: shape(w, hi) }];
    const dpi = Number((tags.exif as Record<string, { description?: string }> | undefined)?.XResolution?.description);
    const [cw, ch] = [(w / 300) * 2.54, (hi / 300) * 2.54];
    const turned = about.width !== null && about.width === hi && about.height === w && w !== hi;
    const icc = (tags.icc as Record<string, { description?: string }> | undefined)?.['ICC Description']?.description;
    const rows: (Row | false)[] = [
      { name: 'Size', value: `${plain(w)} × ${plain(hi)} pixels`, why: w * hi >= 1e6 ? `${plain((w * hi) / 1e6, 1)} megapixels` : undefined },
      { name: 'Shape', value: shape(w, hi), why: w === hi ? 'A square' : w > hi ? 'Wider than high' : 'Higher than wide' },
      { name: 'On paper', value: `${plain(cw, cw < 10 ? 1 : 0)} × ${plain(ch, ch < 10 ? 1 : 0)} cm`, why: `As large as it goes and still looks sharp (300 dots per inch)${dpi > 1 && dpi !== 300 ? `. It says ${plain(dpi, 0)} itself, which means nothing on a screen` : ''}` },
      turned && { name: 'Lies on its side', value: 'It was saved lying down, with a note to turn it', why: 'Phones do that. Programs that ignore the note show it the wrong way up' },
      about.bits !== null && { name: 'Shades', value: `${about.bits} bits, ${plain(2 ** Math.min(16, about.bits))} for every colour`, why: about.bits > 8 ? 'More than a screen can show. Good for editing' : undefined },
      about.clear !== null && { name: 'See-through', value: about.clear ? 'Some of it may be' : 'No' },
      about.frames > 1 && { name: 'Pictures in it', value: `${plain(about.frames)}${about.seconds ? `, ${plain(about.seconds, 1)} seconds long` : ''}` },
      { name: 'Colours', value: icc ?? 'It does not say which', why: icc ? (/p3|adobe|prophoto|2020/i.test(icc) ? 'More colours than an ordinary screen has' : undefined) : 'Then it is sRGB, like nearly everything' },
      about.lossy !== null && { name: 'Kept', value: about.lossy ? 'It has lost a little when it was saved' : 'Every pixel, exactly', why: about.how.join('. ') || undefined },
    ];
    return rows.filter((r) => r !== false);
  }

  function swatches(it: Opened): Kid {
    const s = Math.min(1, 56 / Math.max(it.width, it.height));
    const canvas = draw(it.el, it.width * s, it.height * s);
    const list = mainColours(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data);
    if (!list.length) return null;
    return h('div', { class: 'swatches', role: 'group', 'aria-label': 'Its main colours' }, list.map(({ hex, share }) => {
      const it = copier(() => hex, hex);
      it.className = '';
      it.title = `Copy ${hex}, ${Math.round(share * 100)}% of the picture`;
      return h('div', { style: `flex-grow:${Math.max(0.08, share)};--c:${hex}` }, h('i'), it);
    }));
  }

  /** The small picture that is hidden in most photos. */
  function preview(tags: ExpandedTags, it: Opened): Kid {
    const image = (tags as { Thumbnail?: { image?: ArrayBuffer; type?: string } }).Thumbnail?.image;
    if (!image) return null;
    const el = h('img', { src: URL.createObjectURL(new Blob([image], { type: 'image/jpeg' })), alt: 'The preview' });
    const text = h('p', null, 'There is a small preview in it, for cameras and folders.');
    el.addEventListener('load', () => {
      const [a, b] = [el.naturalWidth / el.naturalHeight, it.width / it.height];
      if (Math.min(Math.abs(a / b - 1), Math.abs((a * it.width) / it.height - 1)) > 0.06) text.append(' It has another shape than the picture. Somebody may have cut something off, and forgotten the preview.');
    });
    return [h('h3', null, 'Hidden in it'), h('div', { class: 'row meet' }, h('div', { class: 'mounted small' }, el), text)];
  }

  function paper({ file, kind }: Opened, b: Uint8Array, about: Facts, hash?: ArrayBuffer): HTMLElement {
    const raw = about.width && about.height && about.bits ? about.width * about.height * 3 * Math.ceil(about.bits / 8) * about.frames : 0;
    return table([
      ...named(file, kind),
      { name: 'Size', value: bytes(b.length), why: raw > b.length * 1.5 ? `Without packing it would be ${bytes(raw)}` : undefined },
      savedHere(file),
      !!hash && fingerprint(inWords(new Uint8Array(hash))),
    ]);
  }

  /** Something follows after the end of the picture. */
  function behind(rest: Uint8Array, it: Opened): Kid {
    const kind = kindOf(rest);
    const what = kind.id === 'mp4' ? 'a short film: this is a moving photo' : kind.id === 'jpeg' ? 'another JPEG, often a brighter version for good screens' : kind.id === 'zip' ? 'a ZIP file. Somebody has hidden something in here' : kind.id === 'file' ? 'something I do not know' : an(kind.name);
    return [h('h3', null, 'After the end'), h('p', null, `The picture is over, and then ${bytes(rest.length)} follow. It is ${what}.`), h('div', null, key('Save it on its own', () => save(new Blob([rest as BlobPart], { type: kind.mime }), `${stem(it.file.name)} (behind).${kind.ends[0] || 'bin'}`), true))];
  }

  fill(body, zone, note, sheet, again);
  return { take };
}
