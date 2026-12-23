import { h, key, type Kid } from '../../casa/dom';
import { fresh, safe, save } from './files';
import { look } from './kind';
import { bytes, many } from '../../lib/numbers';
import { close, open, type Opened } from './picture';
import { readZip, writeZip } from './zip';

export interface Found {
  name: string;
  blob: Blob;
}

/** Where everything that is shown on a page right now has to go afterwards. */
export type Later = (() => void)[];

/** Shows what is in a file, right here. Nothing gets saved. */
async function preview({ name, blob }: Found, later: Later): Promise<Kid> {
  const kind = await look(new File([blob.slice(0, 4096)], name));
  const url = () => {
    const it = URL.createObjectURL(new Blob([blob], { type: kind.mime }));
    later.push(() => URL.revokeObjectURL(it));
    return it;
  };
  if (kind.sort === 'picture' && blob.size < 60e6) {
    let it: Opened;
    try {
      it = await open(new File([blob], name));
    } catch {
      return null;
    }
    later.push(() => close(it));
    it.el.alt = name;
    return h('div', { class: 'mounted' }, it.el);
  }
  if (kind.sort === 'video') return h('video', { controls: true, src: url(), preload: 'metadata' });
  if (kind.sort === 'sound') return h('audio', { controls: true, src: url(), preload: 'metadata' });
  if (kind.id !== 'file' || blob.size > 2e6) return null;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await blob.arrayBuffer());
    return /[\u0000-\u0008\u000e-\u001f]/.test(text) || !text.trim() ? null : h('pre', { tabIndex: 0 }, text.length > 6000 ? `${text.slice(0, 6000)}…` : text);
  } catch {
    return null;
  }
}

/** A few files, each with a look inside and a way to keep it. */
export async function shelf(files: Found[], later: Later): Promise<HTMLElement> {
  const taken: string[] = [];
  const named = files.map(({ name, blob }) => {
    // Folders stay behind.
    const own = fresh(safe(name.split(/[\\/]/).pop()!, 'file'), taken);
    taken.push(own);
    return { name: own, blob };
  });
  const list = await Promise.all(named.map(async (f, i) => h('li', null,
    i < 12 ? await preview(f, later) : null,
    h('div', { class: 'row' }, h('p', null, f.name, h('small', null, bytes(f.blob.size))), key('Save', () => save(f.blob, f.name), true)),
  )));
  return h('div', { class: 'stack' }, h('ul', { class: 'found' }, list), files.length > 1 ? h('div', null, key(`Save all ${many(files.length, 'file')} as one ZIP`, async () => save(await writeZip(named), 'files.zip'), true)) : null);
}

/** Everything that is in a ZIP. */
export const unpack = async (zip: Blob): Promise<Found[]> => Promise.all((await readZip(zip)).map(async (e) => ({ name: e.name, blob: await e.blob() })));
