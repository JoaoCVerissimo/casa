import { sha256 } from '@noble/hashes/sha2.js';
import { CLEANERS } from './clean';
import { Plainly } from '../../lib/plainly';
import { printPixels, printPng } from './pdf';
import { encodePng, rgba } from './png';
import { serve } from '../../lib/serve';
import { KINDS, type KindName } from './kind';
import { behind, findBehind, solid, tuck, untuck } from './stash';
import { lookAt, lookInto } from './xray';

/** The workshop's own heavy work. */
const jobs = {
  printPng,
  printPixels,
  encodePng,
  clean(bytes: Uint8Array, kind: string) {
    const clean = CLEANERS[kind];
    if (!clean) throw new Plainly('I cannot clean this format without changing the picture.');
    return clean(bytes);
  },
  /** The fingerprint of a file, however large it is. What browsers have for this wants all of it at once. */
  async fingerprint(file: Blob): Promise<Uint8Array> {
    const it = sha256.create();
    for (let at = 0; at < file.size; at += 4e6) it.update(new Uint8Array(await file.slice(at, at + 4e6).arrayBuffer()));
    return it.digest();
  },
  /** What somebody has hidden in a picture. `sure` is false when only its pixels, seen by somebody else, can tell. */
  async find(bytes: Uint8Array, kind: string) {
    const zip = findBehind(bytes);
    if (zip) return { zip, how: 'behind' as const, sure: true };
    const px = kind === 'png' ? await rgba(bytes) : null;
    return { zip: px && untuck(px.data), how: 'pixels' as const, sure: !!px };
  },
  /** Everything in a file that is not the picture. */
  lookInto: (bytes: Uint8Array, kind: KindName) => lookInto(bytes, KINDS[kind]),
  /** Everything the numbers of a picture hold that nobody sees. */
  lookAt,
  untuck,
  behind,
  /** The pixels of a PNG, if it is one of the ordinary ones. */
  rgba,
  solid,
  async tuck(px: Uint8Array, width: number, height: number, profile: Uint8Array | null, zip: Uint8Array, bits: number) {
    tuck(px, zip, bits);
    return new Uint8Array(await (await encodePng(px, width, height, profile)).arrayBuffer());
  },
};
export type OwnJobs = typeof jobs;

serve(jobs);
