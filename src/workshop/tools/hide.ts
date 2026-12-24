import { carry, type Desk, type Hand } from '../desk';
import { bar } from '../kit/bar';
import { choice, fill, h, key, type Kid } from '../../casa/dom';
import { drop } from '../../casa/drops';
import { facts } from '../kit/facts';
import { fresh, saved } from '../kit/files';
import { shelf, unpack, type Later } from '../kit/inside';
import { keep } from '../../casa/keep';
import { ending, stem } from '../kit/kind';
import { bytes, many } from '../../lib/numbers';
import { askPassword, newPassword } from '../kit/password';
import { close, draw, open, PICTURES, raw, type Opened } from '../kit/picture';
import { Plainly, told } from '../../lib/plainly';
import { room } from '../kit/stash';
import { WRONG } from '../kit/wrong';
import { readZip, writeZip } from '../kit/zip';
import { magick, own, secret } from '../kit/workers';
import type { HideNews } from '../things/hide';

type Where = 'pixels' | 'behind';
interface Pixels {
  data: Uint8Array;
  width: number;
  height: number;
  profile: Uint8Array | null;
}

/** What the ZIP holds when there is a password on it. */
const LOCKED = 'locked.age';
const WAYS: Record<Where, string> = {
  pixels: 'Every colour changes a little, less than anybody can see. It comes out as a PNG. It is gone when somebody saves the picture as a JPEG, or an app makes it smaller, so send it as a file.',
  behind: 'The picture stays exactly as it is, only the file grows. But whoever looks for it finds it: with .zip at the end of its name it opens as one. Most apps throw it away, so send it as a file.',
};

export function mount({ body, tell }: Desk<HideNews>): Hand {
  const my = keep('hide', { where: 'pixels' as Where });
  const items: File[] = [];
  let pic: Opened | null = null;
  let data: Uint8Array | null = null;
  /** The numbers behind the picture. They are only needed for hiding something in them. */
  let px: Promise<Pixels> | null = null;
  /** How many of the pixels can carry something. */
  let solid: Promise<number> | null = null;
  let later: Later = [];
  let round = 0;
  /** True while something is being hidden. Once is enough. */
  let busy = false;

  const note = h('p', { 'aria-live': 'polite' });
  const zone = drop('Choose a picture', { accept: PICTURES, many: false, take, more: 'Something may be hidden in it already. I will have a look.' });
  const meet = h('div', { class: 'row meet' });
  const doors = h('div', { class: 'stack', 'aria-live': 'polite' });
  const list = h('ul', { class: 'files' });
  const more = drop('Choose files to hide', { take: add });
  more.className = 'drop slim';
  const where = choice<Where>('Where', [['pixels', 'In the pixels'], ['behind', 'Behind the picture']], my.where, (v) => ((my.where = v), weigh()), true);
  const way = h('p', { class: 'source' });
  const meter = h('div', { class: 'gauge' });
  const wrong = h('p', { class: 'problem', 'aria-live': 'polite' });
  const password = newPassword(() => fill(wrong), true);
  const go = h('button', { type: 'submit', class: 'key large' }, 'Hide');
  const rest = h('div', { class: 'stack' }, h('div', { class: 'stack tight' }, where.el, way, meter), password.el, wrong, go);
  const work = h('form', { class: 'stack', hidden: true, onsubmit: (e: SubmitEvent) => (e.preventDefault(), void hide()) }, h('h3', null, 'Put something in'), list, more, rest);
  const progress = bar();
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const other = drop('Take another picture', { accept: PICTURES, many: false, anywhere: false, take: (f) => void use(f[0]) });
  other.className = 'drop slim';
  other.hidden = true;

  function take(files: File[]): void {
    if (pic) return add(files);
    // The first picture carries the others.
    const at = Math.max(0, files.findIndex((f) => f.type.startsWith('image/')));
    items.push(...files.filter((_, i) => i !== at));
    void use(files[at]);
  }
  function add(files: File[]): void {
    items.push(...files);
    fill(out);
    show();
  }

  async function use(file?: File): Promise<void> {
    if (!file) return;
    const mine = ++round;
    fill(note, 'Opening…');
    try {
      const it = await open(file, (why) => fill(note, why));
      const all = new Uint8Array(await file.arrayBuffer());
      if (mine !== round) return close(it);
      if (pic) close(pic);
      for (const f of later.splice(0)) f();
      [pic, data, px, solid] = [it, all, null, null];
      fill(note);
      fill(out);
      fill(doors);
      zone.hidden = true;
      work.hidden = other.hidden = false;
      const says = h('p', null, 'Having a look inside…');
      fill(meet, h('div', { class: 'mounted' }, h('img', { src: it.url, alt: file.name })), h('div', { class: 'story' }, says, h('small', null, `${file.name}, ${bytes(file.size)}`)));
      tell({ picture: { it: it.el, w: it.el.naturalWidth || it.width, h: it.el.naturalHeight || it.height } });
      show();
      const zip = await find(it, all);
      if (mine !== round) return;
      if (zip) await found(zip, says);
      else fill(says, 'Nothing is hidden in it. At least nothing that was put there with this tool. ', carry('xray', [file], 'The X-ray looks deeper'), '.');
    } catch (e) {
      if (mine === round) fill(note, h('span', { class: 'problem' }, told(e)));
    }
  }

  /** Looks in both places. */
  async function find(it: Opened, all: Uint8Array): Promise<Uint8Array | null> {
    if (it.kind.id === 'svg') return null;
    const { zip, sure } = await own.do('find', [all, it.kind.id]);
    // What loses a little when it is saved has lost everything that was hidden in its pixels.
    if (zip || sure || facts(all, it.kind).lossy !== false) return zip;
    return own.do('untuck', [(await (px ??= pixels())).data]);
  }

  /** The picture has something in it. */
  async function found(zip: Uint8Array, says: HTMLElement): Promise<void> {
    const blob = new Blob([zip as BlobPart]);
    let names: string[];
    try {
      names = (await readZip(blob)).map((e) => e.name);
    } catch {
      fill(says, 'There is something in this picture, but it is damaged.');
      return;
    }
    const show = async (from: Blob) => {
      const files = await unpack(from);
      tell({ go: 'out' });
      fill(doors, h('p', null, 'For now it is only here on this page. Save it if you want to keep it.'), await shelf(files, later));
    };
    if (names.length === 1 && names[0] === LOCKED) {
      fill(says, 'There is something in this picture, and it has a password.');
      const no = h('p', { class: 'problem', 'aria-live': 'assertive' });
      const ask = askPassword(async (p) => {
        fill(no);
        ask.go.disabled = true;
        progress.go('Trying the password…');
        try {
          const [it] = await unpack(blob);
          await show(await secret.do('unlock', [it!.blob, p], progress.at));
        } catch (e) {
          fill(no, told(e));
          if (e instanceof Plainly && e.message === WRONG) ask.input.select();
        }
        progress.stop();
        ask.go.disabled = false;
      });
      fill(doors, ask.el, no);
    } else {
      fill(says, `There ${names.length === 1 ? 'is a file' : `are ${many(names.length, 'file')}`} in this picture.`);
      const get = key(names.length === 1 ? 'Take it out' : 'Take them out', () => {
        get.disabled = true;
        show(blob).catch((e: unknown) => fill(doors, h('p', { class: 'problem' }, told(e))));
      });
      fill(doors, h('div', null, get));
    }
  }

  async function pixels(): Promise<Pixels> {
    const { file, kind, width, height, el } = pic!;
    const plain = kind.id === 'png' && (await own.do('rgba', [data!]));
    if (plain) return plain;
    if (kind.id === 'svg') {
      const s = Math.min(4, 2400 / Math.max(width, height));
      const canvas = draw(el, width * s, height * s);
      const it = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      return { data: new Uint8Array(it.data.buffer), width: canvas.width, height: canvas.height, profile: null };
    }
    return magick.do('pixels', [await raw(file, kind)]);
  }

  /** It takes a moment to find out, and by then somebody may have pressed Hide already. So whoever needs it waits for it. */
  const enough = () => (solid ??= (px ??= pixels()).then((it) => own.do('solid', [it.data])));

  const size = () => items.reduce((sum, f) => sum + f.size + f.name.length * 3 + 110, 22);

  function show(): void {
    fill(list, items.map((f, i) => h('li', null, h('span', null, f.name), h('small', null, bytes(f.size)), h('button', { type: 'button', 'aria-label': `Leave ${f.name} out`, title: 'Leave it out', onclick: () => (items.splice(i, 1), fill(out), show()) }, '×'))));
    list.hidden = !items.length;
    rest.hidden = !items.length || !pic;
    weigh();
  }

  /** Finds out whether it fits. */
  async function weigh(): Promise<void> {
    fill(way, WAYS[my.where]);
    fill(wrong);
    go.disabled = busy;
    const mine = round;
    if (!pic || !items.length || my.where === 'behind') return fill(meter);
    if (!solid) fill(meter, h('small', null, 'Measuring how much fits…'));
    let free: number;
    try {
      free = await enough();
    } catch (e) {
      if (mine === round) fill(meter, h('p', { class: 'problem' }, told(e)));
      return;
    }
    if (mine !== round || my.where !== 'pixels') return;
    const need = size();
    const most = room(free, 4);
    const bits = [1, 2, 3, 4].find((b) => need <= room(free, b));
    const share = (need / most) * 100;
    const says: Kid = !bits ? `That is too much. About ${bytes(most)} fit into the pixels of this one. Put it behind the picture, or take a larger picture.` : bits < 3 ? 'Nobody is going to see a difference.' : 'It gets full. Somebody may notice a little grain in a clear sky.';
    fill(meter, h('div', { class: 'ends' }, h('small', null, `${bytes(need)} of ${bytes(most)}`), h('small', null, share < 1 ? 'less than 1% full' : `${Math.round(share)}% full`)), h('progress', { max: 1, value: Math.min(1, need / most) }), h('small', { class: bits ? '' : 'problem' }, says));
    go.disabled = busy || !bits;
  }

  async function hide(): Promise<void> {
    const it = pic!;
    const no = password.value && password.wrong();
    if (no) {
      fill(wrong, no);
      password.focus();
      return;
    }
    if (!items.length) return;
    fill(out);
    fill(wrong);
    go.disabled = busy = true;
    try {
      progress.go(password.value ? 'Making a key out of the password…' : 'Packing…');
      const names: string[] = [];
      const files = items.map((f) => {
        const name = fresh(f.name, names);
        names.push(name);
        return { name, blob: f as Blob, date: f.lastModified };
      });
      const packed = password.value ? await writeZip([{ name: LOCKED, blob: await secret.do('lock', [files, password.value, true], progress.at) }]) : await writeZip(files, progress.at);
      const zip = new Uint8Array(await packed.arrayBuffer());
      progress.go('Hiding it…');
      let made: Uint8Array;
      let name: string;
      if (my.where === 'behind') {
        // Whatever was behind it before makes room.
        const { end } = facts(data!, it.kind);
        made = await own.do('behind', [data!.subarray(0, end ?? data!.length), zip]);
        name = fresh(it.file.name, [it.file.name]);
      } else {
        const free = await enough();
        const plain = await px!;
        const bits = [1, 2, 3, 4].find((b) => zip.length <= room(free, b));
        if (!bits) throw new Plainly('That does not fit into this picture.');
        made = await own.do('tuck', [plain.data, plain.width, plain.height, plain.profile, zip, bits]);
        name = `${stem(it.file.name)}${ending(it.file.name) === 'png' ? ' 2' : ''}.png`;
      }
      // Better to notice now than when somebody needs it.
      const back = await own.do('find', [made, my.where === 'pixels' ? 'png' : it.kind.id]);
      if (back.zip?.length !== zip.length || back.zip.some((v, i) => v !== zip[i])) throw new Plainly('I looked again and it was not all there. Please try the other way.');
      const type = my.where === 'pixels' ? 'image/png' : it.kind.mime;
      fill(out, saved(new Blob([made as BlobPart], { type }), name, 'I looked again: it is all there'), h('p', { class: 'source' }, `To get it out again, choose that picture here${password.value ? '. Without the password nobody can, me included' : ''}.`));
      tell({ go: 'in' });
    } catch (e) {
      fill(wrong, told(e));
    }
    progress.stop();
    go.disabled = busy = false;
  }

  fill(body, zone, note, meet, doors, work, progress.el, out, other);
  // Whoever comes from another tool brings a picture, and not something to hide.
  return { take, bring: ([file]) => void use(file) };
}
