import { serve } from '../../lib/serve';
import { long, replayed } from './names';
import { answer, type Level } from './think';

/** Thinking takes up to a few seconds, and nobody should have to wait for the room to move again. */
const jobs = {
  /** What it plays after all of these. */
  answer(moves: string[], level: Level): string {
    return long(answer(replayed(moves), level));
  },
};

export type ThinkJobs = typeof jobs;
serve(jobs);
