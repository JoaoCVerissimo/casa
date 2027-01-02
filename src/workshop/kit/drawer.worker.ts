import { Plainly } from '../../lib/plainly';
import { report, serve } from '../../lib/serve';
import { compare } from './compare';
import { decode64, decodeUrl, encodeFile, encodeUrl, words } from './codes';
import { lay } from './json';
import { kindOf } from './kind';
import { printsOf } from './prints';

/** The drawer's work. Somebody may open a file of a hundred megabytes in there, and the page should not stand still for that. */

/** What is written in a file. Old programs on Windows write two bytes for every letter, and say so at the beginning. */
async function textOf(it: string | File): Promise<string> {
  if (typeof it === 'string') return it;
  const bytes = new Uint8Array(await it.arrayBuffer());
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : null;
  const text = wide ? new TextDecoder(wide).decode(bytes) : words(bytes);
  if (text === null) throw new Plainly(`${it.name} is not a text, or not one in UTF-8.`);
  return text;
}

const jobs = {
  lay: async (it: string | File, indent: string | null) => lay(await textOf(it), indent),
  compare: async (a: string | File, b: string | File, loose: boolean) => compare(await textOf(a), await textOf(b), { loose }),
  encode: (it: Blob, safe: boolean) => encodeFile(it, safe, report),
  /** A text, if it is one, and the bytes in any case. */
  async decode(it: string | File) {
    const { bytes, type } = decode64(await textOf(it));
    const kind = kindOf(bytes.slice(0, 4096));
    return { text: words(bytes), kind: kind.sort === 'other' && kind.id !== 'zip' ? null : { name: kind.name, end: kind.ends[0]!, mime: kind.mime }, file: new Blob([bytes], { type: type ?? '' }) };
  },
  encodeUrl: async (it: string | File, how: 'part' | 'whole') => encodeUrl(await textOf(it), how),
  decodeUrl: async (it: string | File, plus: boolean) => decodeUrl(await textOf(it), plus),
  prints: (it: Blob) => printsOf(it, report),
};
export type DrawerJobs = typeof jobs;

serve(jobs);
