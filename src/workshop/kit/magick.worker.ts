import wasm from '@imagemagick/magick-wasm/magick.wasm?url';
import { convert, cut, pixels, preview, start, strip } from './magick';
import { Plainly } from './plainly';
import { serve } from './serve';

const jobs = { convert, cut, pixels, preview, strip };
export type MagickJobs = typeof jobs;

serve(jobs, start(new URL(wasm, location.origin)).catch(() => {
  throw new Plainly('The part that reads this format did not arrive. Are you online?');
}));
