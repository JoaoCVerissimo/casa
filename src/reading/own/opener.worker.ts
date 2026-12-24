import { serve } from '../../lib/serve';
import { opened, type Sort } from '../text/open';
import type { Words } from './store';

/** Opens books in the back room. A long one takes a while, and nobody should have to wait for the room to move again. */
const jobs = {
  async open(data: Uint8Array, file: string, sort?: Sort): Promise<Words> {
    // Whoever asks for a picture can do so without this one.
    const { picture: _, cover: __, ...words } = await opened(data, file, sort);
    return words;
  },
};

export type OpenerJobs = typeof jobs;
serve(jobs);
