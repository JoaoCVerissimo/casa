import { Crew } from '../../lib/crew';
import type { FilmJobs } from './films.worker';
import type { MagickJobs } from './magick.worker';
import type { OldJobs } from './old.worker';
import type { OwnJobs } from './own.worker';
import type { SecretJobs } from './secret.worker';

/** Reads and writes nearly every kind of picture. Five megabytes, sent for when somebody needs them. */
export const magick = new Crew<MagickJobs>(() => new Worker(new URL('./magick.worker.ts', import.meta.url), { type: 'module' }));
export const own = new Crew<OwnJobs>(() => new Worker(new URL('./own.worker.ts', import.meta.url), { type: 'module' }));
/** Locks things, and unlocks them. */
export const secret = new Crew<SecretJobs>(() => new Worker(new URL('./secret.worker.ts', import.meta.url), { type: 'module' }));
/** Films and sounds. */
export const films = new Crew<FilmJobs>(() => new Worker(new URL('./films.worker.ts', import.meta.url), { type: 'module' }));
/** Films and sounds browsers know nothing about. */
export const old = new Crew<OldJobs>(() => new Worker(new URL('./old.worker.ts', import.meta.url), { type: 'module' }));
