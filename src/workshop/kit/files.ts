import { h, key, type Kid } from '../../casa/dom';
import { bytes } from '../../lib/numbers';

/**
 * An iPhone does not save a PDF. It shows it where the page was, and whoever goes back has to begin again. If it does not
 * know what it gets, it asks politely, and the page stays. The name still says that it is a PDF.
 */
const shown = ({ type }: Blob): boolean => type === 'application/pdf' && navigator.maxTouchPoints > 1 && /^Apple/.test(navigator.vendor);

/** Lets the browser save something, the way it saves a download. */
export function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(shown(blob) ? new Blob([blob], { type: 'application/octet-stream' }) : blob);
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
