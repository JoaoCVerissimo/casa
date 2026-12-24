import { serve } from '../lib/serve';
import { noise } from './noise';

/** So many dice take a third of a second, and the room should not stand still for that long. */
const jobs = { noise };

export type NoiseJobs = typeof jobs;
serve(jobs);
