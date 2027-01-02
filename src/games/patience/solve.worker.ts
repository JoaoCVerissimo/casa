import { serve } from '../../lib/serve';
import { look, turning } from './solve';

/** Looking for a way to win takes up to a few seconds, and nobody should have to wait for the room to move again. */
const jobs = { look, turning };

export type SolveJobs = typeof jobs;
serve(jobs);
