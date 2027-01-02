import { Crew } from '../../lib/crew';
import type { Sort } from '../text/open';
import type { OpenerJobs } from './opener.worker';
import type { Words } from './store';

const opener = new Crew<OpenerJobs>(() => new Worker(new URL('./opener.worker.ts', import.meta.url), { type: 'module' }));
/** There will be something to open soon. */
export const warm = (): void => opener.warm();

/** Opens a file, whatever is in it. `report` says how far that is, for the kinds that take a while. */
export async function read(data: Uint8Array, file: string, report?: (share: number) => void): Promise<{ words: Words; sort: Sort }> {
  // Whoever only looks at the shelves does not need what opens a book.
  const { nameOf, sortOf, complete } = await import('../text/open');
  const sort = sortOf(data);
  if (sort !== 'pdf') return { sort, words: await opener.do('open', [data, file, sort]) };
  // This one brings its own back room along.
  const [{ mozilla }, { pdf }] = await Promise.all([import('../../lib/mozilla'), import('../text/pdf')]);
  const name = nameOf(file);
  const { picture: _, cover: __, ...words } = complete(await pdf(data, name, await mozilla(), report), name);
  return { sort, words };
}
