import { begins, cut, still, terms, wave } from './cuts';
import { clean, fromFrames, lookAt, make, notes, planFor, poster } from './films';
import type { Goal, How } from './film';
import type { KindName } from './kind';
import type { Moving } from './magick';
import { report, serve } from '../../lib/serve';

const jobs = {
  lookAt,
  planFor,
  poster,
  notes,
  clean: (file: Blob, kind: KindName) => clean(file, kind, report),
  make: (file: Blob, goal: Goal, how: How, most?: number) => make(file, goal, how, most, report),
  terms,
  begins,
  still,
  wave,
  cut: (file: Blob, kind: KindName, part: readonly [number, number], again: boolean) => cut(file, kind, part, again, report),
  fromFrames: (it: Moving, goal: 'mp4' | 'webm') => fromFrames(it, goal, report),
};
export type FilmJobs = typeof jobs;

serve(jobs);
