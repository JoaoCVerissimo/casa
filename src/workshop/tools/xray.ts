import { carry, type Desk, type Hand } from '../desk';
import { fill, h, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { bar } from '../kit/bar';
import { facts, HALF, type Facts } from '../kit/facts';
import { save } from '../kit/files';
import { shelf, unpack, type Later } from '../kit/inside';
import { KINDS, stem } from '../kit/kind';
import { lightBox } from '../kit/lightbox';
import { lower } from '../kit/lower';
import { bytes, many, plain } from '../../lib/numbers';
import { close, draw, open, PICTURES, raw, type Opened } from '../kit/picture';
import { told } from '../../lib/plainly';
import { magick, own } from '../kit/workers';
import type { Find, Inner, Noise } from '../kit/xray';
import type { XrayNews } from '../things/xray';

const an = (name: string) => `${/^([aeiou]|HE|MP|M4|X)/i.test(name) ? 'an' : 'a'} ${name}`;
const Large = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);

const USUAL: Record<NonNullable<Find['usual']>, string> = {
  preview: 'a small preview',
  twin: 'a brighter twin, for good screens',
  film: 'the film of a moving photo',
  maker: 'a note from whoever made the camera or the program',
};
const what = (f: Find): string => (f.usual ? USUAL[f.usual] : f.kind === 'text' ? 'words' : f.kind === 'file' ? 'something I do not know' : f.where === 'below' ? 'the rest of the picture' : f.where === 'under' ? 'more of the picture' : f.where === 'faint' ? 'a very faint drawing' : f.where === 'bits' && f.kind === 'png' && f.how?.includes('in place of') ? 'another picture' : an(KINDS[f.kind].name));

function place({ where, at, part, how, letters }: Find): string {
  const from = at === undefined ? '' : `, from byte ${plain(at)} on`;
  switch (where) {
    case 'behind':
      return `Behind the picture${from}`;
    case 'within':
      return `${part ? `In its notes, under “${part}”` : 'Inside the file'}${from}${letters ? `. Written in letters (${letters === 'hex' ? 'two for every byte' : 'base64'})` : ''}`;
    case 'bits':
      return Large(how!);
    case 'below':
      return `Below its edge: ${many(Number(how), 'row')} that nobody draws`;
    case 'under':
      return `Under its see-through parts, which are ${how}% of it`;
    case 'faint': {
      const [a, b] = how!.split(' ').map(Number);
      return `Between row ${plain(a!)} and row ${plain(b!)}, in nearly the same colour as what is around it. Here it is 24 times as strong`;
    }
  }
}

/** Where a picture that is written over begins and ends, in words. */
function stretch({ from, to }: Noise, height: number): string {
  const [a, b] = [from / height, to / height];
  if (b - a > 0.94) return 'all over the picture';
  const part = (v: number) => (v < 0.3 ? 'a quarter' : v < 0.42 ? 'a third' : v < 0.6 ? 'half' : v < 0.8 ? 'two thirds' : 'most');
  return a < 0.04 ? (b < 0.18 ? 'at its very top' : `from the top down, over about ${part(b)} of it`) : `between row ${plain(from)} and row ${plain(to)}`;
}

/** What is written in codes for machines. Not every browser can read them. */
async function codes(el: HTMLImageElement): Promise<string[]> {
  const { BarcodeDetector: Reader } = window as unknown as { BarcodeDetector?: new () => { detect(it: CanvasImageSource): Promise<{ rawValue: string }[]> } };
  try {
    return Reader ? (await new Reader().detect(el)).map((c) => c.rawValue).filter(Boolean) : [];
  } catch {
    return [];
  }
}

interface Seen {
  finds: Find[];
  noise: Noise | null;
  inner: Inner | null;
  /** Its numbers are the ones somebody has saved, to the last bit. */
  exact: boolean;
  height: number;
  said: string[];
}

export function mount({ body, tell }: Desk<XrayNews>): Hand {
  let pic: Opened | null = null;
  let later: Later = [];
  let round = 0;

  const zone = drop('Choose a picture', { accept: PICTURES, many: false, take, more: 'Take the file itself, the way it was sent. A screenshot of it only has what can be seen.' });
  const again = drop('Look at another one', { accept: PICTURES, many: false, take });
  again.className = 'drop slim';
  again.hidden = true;
  const note = h('p', { 'aria-live': 'polite' });
  const progress = bar();
  const report = h('div', { class: 'stack', 'aria-live': 'polite' });
  const box = lightBox({
    changed: (it, fresh) => void tell({ picture: { it, w: it.width, h: it.height }, fresh }),
    saved: (it, name) => it.toBlob((blob) => blob && save(blob, `${stem(pic!.file.name)} (${name}).png`)),
  });
  const look = h('div', { class: 'stack', hidden: true }, h('h3', null, 'Look for yourself'), box.el);

  async function take([file]: File[]): Promise<void> {
    if (!file) return;
    const mine = ++round;
    const says = h('p', null, 'Having a look…');
    fill(note);
    progress.go('Opening it…');
    try {
      const it = await open(file, (why) => progress.go(why));
      const b = new Uint8Array(await file.arrayBuffer());
      if (mine !== round) return close(it);
      if (pic) close(pic);
      for (const f of later.splice(0)) f();
      later = [];
      pic = it;
      zone.hidden = true;
      again.hidden = false;
      look.hidden = true;
      fill(report, meet(it, says));
      const about = facts(b, it.kind);
      progress.go('Looking behind it, and in between…');
      const [finds, below, said] = await Promise.all([own.do('lookInto', [b, it.kind.id]), it.kind.id === 'jpeg' && it.width * it.height < 40e6 ? lower(b) : null, codes(it.el)]);
      if (below) finds.push(below);
      if (mine !== round) return;
      progress.go('Reading its colours, bit by bit…');
      const { data, width, height, exact } = await pixels(it, b, about);
      if (mine !== round) return;
      const more = await own.do('lookAt', [data, width, height, exact]);
      if (mine !== round) return;
      const seen: Seen = { finds: [...finds, ...more.finds], noise: more.finds.some((f) => f.where === 'bits') ? null : more.noise, inner: more.inner, exact, height, said };
      const done = await tellAll(it, about, seen);
      if (mine !== round) return;
      fill(report, ...done);
      look.hidden = false;
      box.put(data, width, height, about.clear ?? false, seen.inner ? { view: 'bits', bits: seen.inner.bits, only: seen.inner.only } : seen.noise ? { view: 'bits', bits: 1 } : {});
    } catch (e) {
      if (mine === round) {
        says.remove();
        fill(note, h('span', { class: 'problem' }, told(e)));
      }
    }
    if (mine === round) progress.stop();
  }

  /** The numbers of a picture. What has lost a little when it was saved has lost everything in its lowest bits, so there the ones on the screen will do. */
  async function pixels(it: Opened, b: Uint8Array, about: Facts): Promise<{ data: Uint8Array; width: number; height: number; exact: boolean }> {
    if (about.lossy === false && it.kind.id !== 'svg') {
      const plain = it.kind.id === 'png' ? await own.do('rgba', [b]) : null;
      return { ...(plain ?? (await magick.do('pixels', [await raw(it.file, it.kind)]))), exact: true };
    }
    const drawing = it.kind.id === 'svg';
    const s = drawing ? Math.min(4, 2000 / Math.max(it.width, it.height)) : Math.min(1, Math.sqrt(24e6 / (it.width * it.height)));
    const canvas = draw(it.el, it.width * s, it.height * s);
    return { data: new Uint8Array(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.buffer), width: canvas.width, height: canvas.height, exact: false };
  }

  const meet = (it: Opened, ...says: Kid[]): Kid => h('div', { class: 'row meet' }, h('div', { class: 'mounted' }, h('img', { src: it.url, alt: it.file.name })), h('div', { class: 'story' }, says, h('small', null, `${it.file.name}, ${bytes(it.file.size)}`)));

  /** One thing that was found: what it is, where it was, and all of it to look at. */
  async function found(it: Opened, f: Find): Promise<{ title: string; el: HTMLElement }> {
    const kind = KINDS[f.kind];
    const name = `${stem(it.file.name)} (${f.where === 'within' ? 'inside' : f.where}).${kind.ends[0] || 'bin'}`;
    const blob = new Blob([f.data as BlobPart], { type: kind.mime });
    let title = what(f);
    let files = [{ name, blob }];
    let more: Kid = null;
    if (f.kind === 'zip')
      try {
        files = await unpack(blob);
        title = files.length ? `a ZIP with ${many(files.length, 'file')}` : 'an empty ZIP';
        if (files.length === 1 && files[0]!.name === 'locked.age') {
          title = 'something with a password on it';
          files = [];
          more = h('p', null, carry('hide', [it.file], 'Open it in “Files in a picture”'), ', if you know the password.');
        }
      } catch (e) {
        title = 'a ZIP';
        more = h('p', { class: 'source' }, told(e));
      }
    if (f.kind === 'age') more = h('p', null, 'It has a password on it. ', carry('lock', [new File([blob], name)], 'Open it in “Lock a file”'), ', if you know it.');
    if (f.kind === 'exe' || f.kind === 'elf') more = h('p', { class: 'problem' }, 'Do not start it, unless you know who made it.');
    return { title, el: h('div', { class: 'stack tight find' }, h('p', null, h('strong', null, Large(title)), h('small', null, place(f))), more, files.length > 0 && (await shelf(files, later))) };
  }

  async function tellAll(it: Opened, about: Facts, seen: Seen): Promise<Kid[]> {
    const { finds, noise, said } = seen;
    const odd = finds.filter((f) => !f.usual);
    const usual = finds.filter((f) => f.usual);
    const [those, others] = await Promise.all([Promise.all(odd.map((f) => found(it, f))), Promise.all(usual.map((f) => found(it, f)))]);
    const lines = [
      those.length > 1 ? `${Large(many(those.length, 'thing is', 'things are'))} hidden in it.` : those.length ? `Something is hidden in it: ${those[0]!.title}.` : noise ? 'Something may be hidden in it.' : 'Nothing is hidden in it, as far as I can tell.',
      noise && `The lowest bit of its colours looks written over, ${stretch(noise, seen.height)}${noise.share < 0.75 ? `, about every ${noise.share > 0.4 ? 'second' : noise.share > 0.28 ? 'third' : noise.share > 0.15 ? 'fifth' : 'tenth'} number` : ''}. Whatever it is, I cannot read it. It may be locked, or packed in a way I do not know. A picture that is nothing but noise looks the same.`,
      usual.length > 0 && `${those.length || noise ? 'There is also' : 'There is'} ${[...new Set(usual.map(what))].join(', and ')} in it. That is usual.`,
    ].filter(Boolean) as string[];
    return [
      meet(it, lines.map((l) => h('p', null, l))),
      those.map((t) => t.el),
      said.length > 0 && [h('h3', null, 'Only machines can read this'), said.map((s) => h('blockquote', null, s))],
      others.length > 0 && [h('h3', null, 'Also in it, and quite usual'), others.map((t) => t.el)],
      h('h3', null, 'Where I looked'),
      h('table', { class: 'facts' }, h('tbody', null, looked(it, about, seen).map(([where, result, why]) => h('tr', null, h('th', { scope: 'row' }, where), h('td', null, result, why ? h('small', null, why) : null))))),
      h('p', { class: 'source' }, 'What is locked well looks like noise, and some programs (steghide, F5) hide things so deep in a JPEG that nobody sees them this way. So “nothing” means: nothing I know how to find. What the picture says about itself is in ', carry('metadata', [it.file], 'Metadata'), '.'),
    ];
  }

  /** Every place I know of, and what was there. */
  function looked(it: Opened, about: Facts, { finds, noise, exact }: Seen): [where: string, result: string, why?: string][] {
    const at = (...where: Find['where'][]) => Large([...new Set(finds.filter((f) => where.includes(f.where)).map(what))].join(', '));
    const id = it.kind.id;
    return [
      ['Behind the picture', at('behind') || (about.end === null ? 'Nothing I could tell apart' : 'Nothing. It ends where the file ends'), about.end === null && !at('behind') ? (about.cut ? HALF : 'This format does not say where it ends') : undefined],
      ['Inside the file', at('within') || 'Nothing', 'Between its parts, and in its notes'],
      ['In its lowest bits', at('bits') || (noise ? 'Something I cannot read' : exact ? 'Nothing that makes sense' : 'I did not look'), !exact ? (id === 'svg' ? 'A drawing has none' : `${it.kind.name} changes them whenever it saves a picture, so nothing would last in there`) : about.bits !== null && about.bits > 8 ? 'It has more bits than a screen, and I only looked at the upper 8' : about.frames > 1 ? `Only in the first of its ${plain(about.frames)} pictures` : undefined],
      ...(id === 'png' || id === 'jpeg' ? [['Below its edge', at('below') || 'Nothing', 'A file can hold more rows than it admits'] as [string, string, string]] : []),
      ['What is very faint', at('faint') || 'Nothing', 'Drawn in nearly the same colour as what is around it'],
      ...(about.clear && exact ? [['Under its see-through parts', at('under') || 'Nothing to speak of', 'What is see-through can still have a colour'] as [string, string, string]] : []),
    ];
  }

  fill(body, zone, note, progress.el, report, look, again);
  return { take };
}
