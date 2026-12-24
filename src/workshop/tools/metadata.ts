import ExifReader, { type ExpandedTags } from 'exifreader';
import { carry, type Desk, type Hand } from '../desk';
import { CLEANERS } from '../kit/clean';
import { mainColours } from '../kit/colours';
import { copier, fill, h, key, svg, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { aboutDrawing, cleanDrawing } from '../kit/drawing';
import { facts, type Facts } from '../kit/facts';
import { save, saved } from '../kit/files';
import { ending, kindOf, KINDS, stem, type Kind } from '../kit/kind';
import { AGAIN } from '../kit/again';
import type { KindId } from '../kit/magick';
import { everything, know, sections, story, telling, type Known, type Row } from '../kit/notes';
import { bytes, many, plain } from '../../lib/numbers';
import { close, draw, open, PICTURES, type Opened } from '../kit/picture';
import { told } from '../../lib/plainly';
import { magick, own } from '../kit/workers';
import type { MetadataNews } from '../things/metadata';

const an = (name: string) => `${/^([aeiou]|HE|MP|M4|X)/i.test(name) ? 'an' : 'a'} ${name}`;

async function read(b: Uint8Array): Promise<ExpandedTags> {
  try {
    return await ExifReader.load(b.buffer as ArrayBuffer, { expanded: true, includeUnknown: true, async: true });
  } catch {
    // Some formats have no place for notes.
    return {} as ExpandedTags;
  }
}

/** Looks for a word in a file. */
function holds(b: Uint8Array, word: string): boolean {
  const w = Uint8Array.from(word, (c) => c.charCodeAt(0));
  for (let i = b.indexOf(w[0]!); i >= 0; i = b.indexOf(w[0]!, i + 1)) if (w.every((v, k) => b[i + k] === v)) return true;
  return false;
}

/** The shape of a picture in small numbers: 3 : 2. */
function shape(w: number, h: number): string {
  for (let d = 1; d <= 21; d++) {
    const n = (w / h) * d;
    if (Math.abs(n - Math.round(n)) < 0.004 * d) return `${Math.round(n)} : ${d}`;
  }
  return `${plain(w / h)} : 1`;
}

const table = (rows: Row[]): HTMLElement =>
  h('table', { class: 'facts' }, h('tbody', null, rows.map(({ name, value, why }) => h('tr', null, h('th', { scope: 'row' }, name), h('td', null, value, why ? h('small', null, why) : null)))));

export function mount({ body, tell }: Desk<MetadataNews>): Hand {
  let pic: Opened | null = null;
  const zone = drop('Choose a picture', { accept: PICTURES, many: false, take });
  const again = drop('Look at another one', { accept: PICTURES, many: false, take });
  again.className = 'drop slim';
  const note = h('p', { 'aria-live': 'polite' });
  const sheet = h('div', { class: 'stack' });
  again.hidden = true;

  async function take([file]: File[]): Promise<void> {
    if (!file) return;
    fill(note, 'Reading…');
    try {
      const it = await open(file, (why) => fill(note, why));
      const b = new Uint8Array(await file.arrayBuffer());
      const [tags, hash] = await Promise.all([read(b), crypto.subtle?.digest('SHA-256', b)]);
      if (pic) close(pic);
      pic = it;
      fill(note);
      zone.hidden = true;
      again.hidden = false;
      show(it, b, tags, hash);
      tell({ picture: { it: it.el, w: it.el.naturalWidth || it.width, h: it.el.naturalHeight || it.height } });
    } catch (e) {
      fill(note, h('span', { class: 'problem' }, told(e)));
    }
  }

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

    fill(sheet,
      h('div', { class: 'row meet' }, h('div', { class: 'mounted' }, h('img', { src: it.url, alt: file.name })), h('div', { class: 'story' }, words.map((line) => h('p', null, line)))),
      copyOf(it, b, known, talk.length || lines.length, !!rest),
      lines.length > 0 && [h('h3', null, 'Written in it'), table(lines)],
      sections(tags, known).map(({ name, rows }) => [h('h3', null, name), table(rows), name === 'Where' && known.place && map(known.place, tags)]),
      signed && [h('h3', null, 'Signed'), h('p', null, 'It carries Content Credentials (C2PA): a signed note about where it comes from and what was done to it. '), h('p', { class: 'source' }, 'Whether the signature is right, I do not check.')],
      h('h3', null, 'The picture'), table(looks(it, about, tags)),
      swatches(it),
      preview(tags, it),
      h('h3', null, 'The file'), table(paper(it, b, about, hash)),
      rest && behind(rest, it),
      about.comments.length > 0 && [h('h3', null, 'Written into it'), about.comments.map((c) => h('blockquote', null, c.slice(0, 2000)))],
      raw(all),
      h('p', { class: 'source' }, 'That is what it says about itself. Whether something is hidden in it, ', carry('xray', [file], 'the X-ray'), ' knows better.'),
    );
  }

  /** The key that saves a copy without all of it. */
  function copyOf(it: Opened, b: Uint8Array, known: Known, notes: number, extra: boolean): Kid {
    const { kind } = it;
    const same = kind.id in CLEANERS || (AGAIN as readonly string[]).includes(kind.id);
    const drawn = kind.id === 'svg';
    const to: Kind = same || drawn ? kind : KINDS.png;
    const out = h('div', { 'aria-live': 'polite' });
    const go = key(same || drawn ? 'Save a clean copy' : 'Save a clean copy as PNG', async () => {
      go.disabled = true;
      fill(out);
      try {
        const it_ = { bytes: b, kind: kind.id as KindId, name: it.file.name };
        const clean = drawn ? new TextEncoder().encode(cleanDrawing(new TextDecoder().decode(b))) : kind.id in CLEANERS ? await own.do('clean', [b, kind.id]) : same ? await magick.do('strip', [it_]) : await magick.do('strip', [{ bytes: await magick.do('convert', [it_, { to: 'png', exact: true, quality: 100 }]), kind: 'png', name: 'it.png' }]);
        const left = drawn ? aboutDrawing(new TextDecoder().decode(clean)).filter((r) => !['Title', 'Written in it'].includes(r.name)) : telling(everything(await read(clean)));
        fill(out, saved(new Blob([clean as BlobPart], { type: to.mime }), `${stem(it.file.name)} clean.${to.id === kind.id ? ending(it.file.name) || to.ends[0] : to.ends[0]}`, left.length ? `${many(left.length, 'note')} left` : 'I looked again: nothing is left'));
      } catch (e) {
        fill(out, h('p', { class: 'problem' }, told(e)));
      }
      go.disabled = false;
    });
    const gone = [notes > 0 && many(notes, 'note'), known.place && 'the place', known.serial && 'the serial number', extra && 'what comes after the picture'].filter(Boolean) as string[];
    return h('div', { class: 'stack' }, h('div', { class: 'row' }, go, h('p', { class: 'source beside' }, gone.length ? `Without ${gone.length > 1 ? `${gone.slice(0, -1).join(', ')} and ${gone.at(-1)}` : gone[0]}. ${same ? 'The picture itself stays the same, to the last pixel.' : drawn ? 'It looks the same.' : 'This format cannot be cleaned as it is.'}` : 'There is hardly anything to clean.')), out);
  }

  function map({ lat, lon }: { lat: number; lon: number }, tags: ExpandedTags): Kid {
    const facing = Number((tags.exif as Record<string, { description?: string }> | undefined)?.GPSImgDirection?.description ?? NaN);
    const where = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
    return h('div', { class: 'row place-of' },
      Number.isFinite(facing) && svg('svg', { viewBox: '-50 -50 100 100', class: 'compass', role: 'img', 'aria-label': `The camera was looking at ${Math.round(facing)} degrees` },
        svg('circle', { r: 46 }), Array.from({ length: 24 }, (_, i) => svg('path', { d: `M0-46V${i % 6 ? -42 : -37}`, transform: `rotate(${i * 15})` })),
        svg('text', { y: -23, 'text-anchor': 'middle' }, 'N'), svg('path', { class: 'needle', d: 'M0-34 7 0 0 34-7 0Z', transform: `rotate(${facing})` }), svg('path', { class: 'point', d: 'M0-34 7 0H-7Z', transform: `rotate(${facing})` })),
      h('div', null,
        h('p', { class: 'row chips' }, h('a', { class: 'key quiet', target: '_blank', rel: 'noreferrer', href: `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lon.toFixed(6)}#map=16/${lat.toFixed(6)}/${lon.toFixed(6)}` }, 'Look at the map'), copier(() => where, 'Copy the place')),
        h('p', { class: 'source' }, 'Only the map gets to know the place, and only when you open it.')),
    );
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

  function paper({ file, kind }: Opened, b: Uint8Array, about: Facts, hash?: ArrayBuffer): Row[] {
    const end = ending(file.name);
    const wrong = end && !kind.ends.includes(end) && kind.id !== 'raw';
    const raw = about.width && about.height && about.bits ? about.width * about.height * 3 * Math.ceil(about.bits / 8) * about.frames : 0;
    const rows: (Row | false)[] = [
      { name: 'Name', value: file.name, why: wrong ? `It is called .${end}, but really it is ${an(kind.name)}` : undefined },
      { name: 'Format', value: kind.name },
      { name: 'Size', value: bytes(b.length), why: raw > b.length * 1.5 ? `Without packing it would be ${bytes(raw)}` : undefined },
      file.lastModified > 0 && { name: 'Saved here', value: new Date(file.lastModified).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }), why: 'What this computer says, not the picture' },
      !!hash && { name: 'Fingerprint', value: [...new Uint8Array(hash)].map((v) => v.toString(16).padStart(2, '0')).join('').replace(/(.{8})(?=.)/g, '$1 '), why: 'SHA-256. Two files with the same one are the same file' },
    ];
    return rows.filter((r) => r !== false);
  }

  /** Something follows after the end of the picture. */
  function behind(rest: Uint8Array, it: Opened): Kid {
    const kind = kindOf(rest);
    const what = kind.id === 'mp4' ? 'a short film: this is a moving photo' : kind.id === 'jpeg' ? 'another JPEG, often a brighter version for good screens' : kind.id === 'zip' ? 'a ZIP file. Somebody has hidden something in here' : kind.id === 'file' ? 'something I do not know' : an(kind.name);
    return [h('h3', null, 'After the end'), h('p', null, `The picture is over, and then ${bytes(rest.length)} follow. It is ${what}.`), h('div', null, key('Save it on its own', () => save(new Blob([rest as BlobPart], { type: kind.mime }), `${stem(it.file.name)} (behind).${kind.ends[0] || 'bin'}`), true))];
  }

  function raw(all: ReturnType<typeof everything>): Kid {
    if (!all.length) return null;
    const rows = all.map((r) => ({ el: h('tr', null, h('td', null, h('small', null, r.group)), h('th', { scope: 'row' }, r.name), h('td', null, r.value)), text: `${r.group} ${r.name} ${r.value}`.toLowerCase() }));
    const search = h('input', { type: 'text', placeholder: 'Search', autocomplete: 'off', 'aria-label': 'Search all of it', oninput: () => {
      const words = search.value.toLowerCase().split(/\s+/);
      for (const { el, text } of rows) el.hidden = !words.every((w) => text.includes(w));
    } });
    return h('details', { class: 'all-of-it' }, h('summary', null, `All of it, as it is written (${plain(all.length)})`), h('div', { class: 'stack' }, h('div', { class: 'row' }, search, copier(() => all.map((r) => `${r.group}\t${r.name}\t${r.value}`).join('\n'), 'Copy all')), h('table', { class: 'facts' }, h('tbody', null, rows.map((r) => r.el)))));
  }

  fill(body, zone, note, sheet, again);
  return { take };
}
