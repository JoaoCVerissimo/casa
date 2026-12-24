import wasm from '@imagemagick/magick-wasm/magick.wasm?url';
import { checked, convert, cut, frames, pixels, preview, start, strip } from './magick';
import { part } from '../../lib/part';
import { serve } from '../../lib/serve';

const jobs = { checked, convert, cut, frames, pixels, preview, strip };
export type MagickJobs = typeof jobs;

serve(jobs, part(wasm, 'The part that reads this format').then(start));
