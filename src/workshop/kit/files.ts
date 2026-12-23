import { h, key, type Kid } from '../../casa/dom';
import { bytes } from './numbers';

/** An empty place in the album: choose files, or drop them anywhere on the page. It says where they go as well, which is nowhere. */
export function drop(what: string, { accept, many = true, anywhere = true, take, more }: { accept?: string; many?: boolean; anywhere?: boolean; take(files: File[]): void; more?: Kid }): HTMLLabelElement {
  const input = h('input', { type: 'file', accept: accept ?? '', multiple: many });
  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    // So that the same file can be chosen again.
    input.value = '';
    if (files.length) take(files);
  });
  return h('label', { class: 'drop' }, input, h('span', { class: 'key' }, what), anywhere ? h('span', { class: 'source by-mouse' }, many ? 'or drop them anywhere on this page, or paste one' : 'or drop it anywhere on this page, or paste it') : null, more ? h('span', { class: 'source' }, more) : null, h('span', { class: 'source promise' }, 'Nothing gets uploaded. It all happens in your browser.'));
}

/** Lets the browser save something, the way it saves a download. */
export function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  // Large files take a while to leave.
  setTimeout(() => URL.revokeObjectURL(url), 120_000);
}

/** Saves something, and says so, with a way to do it again. */
export function saved(blob: Blob, name: string, ...note: Kid[]): HTMLElement {
  save(blob, name);
  return result(blob, name, ...note);
}

export function result(blob: Blob, name: string, ...note: Kid[]): HTMLElement {
  const file = new File([blob], name, { type: blob.type });
  const shares = matchMedia('(hover: none)').matches && navigator.canShare?.({ files: [file] });
  return h('div', { class: 'done-with row' },
    h('p', null, h('strong', null, name), h('small', null, bytes(blob.size), note.length ? [', ', note] : null)),
    h('div', { class: 'row chips' },
      key('Save again', () => save(blob, name), true),
      shares ? key('Share', () => void navigator.share({ files: [file] }).catch(() => {}), true) : null,
    ),
  );
}

/** A name nobody in the list has yet: photo.png, photo 2.png. */
export function fresh(name: string, taken: Iterable<string>): string {
  const all = new Set([...taken].map((n) => n.toLowerCase()));
  if (!all.has(name.toLowerCase())) return name;
  const [, start, end] = /^(.*?)(\.[^.]+)?$/s.exec(name)!;
  for (let i = 2; ; i++) if (!all.has(`${start} ${i}${end ?? ''}`.toLowerCase())) return `${start} ${i}${end ?? ''}`;
}

/** What a name may not have in it, on one computer or another. */
export const safe = (name: string, instead: string): string => name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '') || instead;
