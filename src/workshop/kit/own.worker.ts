import { CLEANERS } from './clean';
import { Plainly } from './plainly';
import { printPixels, printPng } from './pdf';
import { encodePng } from './png';
import { serve } from './serve';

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
};
export type OwnJobs = typeof jobs;

serve(jobs);
