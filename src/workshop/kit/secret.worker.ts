import { lock, unlock } from './secret';
import { report, serve } from '../../lib/serve';
import { writeZip, type Packed } from './zip';

const jobs = {
  /** Locks a file. A few of them, or one that must not show its name, go into a ZIP first. */
  async lock(files: Packed[], password: string, together: boolean) {
    const one = together ? await writeZip(files, (s) => report(s * 0.3)) : files[0]!.blob;
    return lock(one, password, (s) => report(together ? 0.3 + s * 0.7 : s));
  },
  unlock: (file: Blob, password: string) => unlock(file, password, report),
};
export type SecretJobs = typeof jobs;

serve(jobs);
