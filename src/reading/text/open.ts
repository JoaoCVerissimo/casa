import type { Text } from './chapters.ts';
import { decoded, epub, Shut } from './epub.ts';
import { languageOf } from './language.ts';
import { textOf } from './blocks.ts';
import { page, plain } from './plain.ts';

/** What kind of book a file is. Its name is only a hint, and what is in it knows better. */
export type Sort = 'epub' | 'pdf' | 'page' | 'plain';

const starts = (data: Uint8Array, sign: string, at = 0) => [...sign].every((c, i) => data[at + i] === c.charCodeAt(0));

export function sortOf(data: Uint8Array): Sort {
  if (starts(data, 'PK')) return 'epub';
  // Some have a few bytes of something else in front of it.
  if (new TextDecoder('latin1').decode(data.subarray(0, 1024)).includes('%PDF-')) return 'pdf';
  if (starts(data, 'BOOKMOBI', 60) || starts(data, 'TPZ')) throw new Shut('This is a book for a Kindle. Only Amazon’s own programs can open those. An EPUB or a PDF of it would work.');
  if (starts(data, '{\\rtf')) throw new Shut('This is a document from a word processor. Save it as a PDF there, and it will open.');
  if (starts(data, '\xd0\xcf\x11\xe0')) throw new Shut('This is an old Word document. Save it as a PDF there, and it will open.');
  const text = decoded(data.subarray(0, 4096));
  // Nobody writes a text with those in it.
  if (/[\0-\x08\x0e-\x1a]/.test(text.slice(0, 2000))) throw new Shut('This does not look like a book. EPUB, PDF, web pages and plain text work.');
  return /<(?:!doctype\s+html|html|head|body)\b/i.test(text) ? 'page' : 'plain';
}

/** The name of a file, without what is only there for computers. */
export const nameOf = (file: string): string => file.replace(/^.*[\\/]/, '').replace(/\.[^.]{1,6}$/, '').replace(/[_]+/g, ' ').trim() || file;

/** Opens all of them, except for a PDF: that needs somebody else. */
export async function opened(data: Uint8Array, file: string, sort = sortOf(data)): Promise<Text> {
  const name = nameOf(file);
  const text = sort === 'epub' ? await epub(data) : sort === 'page' ? page(decoded(data), name) : plain(decoded(data), name);
  return complete(text, name);
}

/** What the file did not say. */
export function complete(text: Text, name: string): Text {
  if (!text.chapters.length) throw new Shut('There is nothing to read in this file.');
  text.title ||= name;
  // Voices need to know. Some writers never say, and others leave it at English.
  const some = text.chapters.slice(text.start, text.start + 3).flatMap((c) => c.blocks.slice(0, 60)).map(textOf).join(' ').slice(0, 6000);
  const heard = languageOf(some);
  if (heard && !text.lang.toLowerCase().startsWith(heard)) text.lang = heard;
  return text;
}
