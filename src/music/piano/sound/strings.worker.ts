import { serve } from '../../../lib/serve';
import { room, struck } from './strings.ts';

/** Builds the sound of every string, where nobody has to wait for it. */
const jobs = { struck: (key: number, rate: number) => struck(key, rate), room: (rate: number) => room(rate) };
export type Jobs = typeof jobs;
serve(jobs);
