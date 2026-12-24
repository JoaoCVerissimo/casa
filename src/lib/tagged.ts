import type { MetadataTags } from 'mediabunny';

/** What a sound file says about itself. */
export interface Tagged {
  file: File;
  seconds: number;
  tags: MetadataTags;
}

/** The name of a file, without what is only there for computers. */
export const nameOf = (file: string): string => file.replace(/\.[^.]{1,5}$/, '').replace(/[_]+/g, ' ').trim() || file;

/** The one answer everybody gives. If there are several, it is nobody's. */
export const agreed = (all: (string | undefined)[]): string | undefined => (all[0] && all.every((a) => a === all[0]) ? all[0] : undefined);

/** No browser knows the ending of an audiobook. Safari only plays it when somebody says that it is an MP4 like any other. */
const known = (file: File): File => (/\.m4[ab]$/i.test(file.name) ? new File([file], file.name, { type: 'audio/mp4', lastModified: file.lastModified }) : file);

export async function tagged(file: File): Promise<Tagged> {
  const m = await import('mediabunny');
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error('There is no sound in it');
    const [seconds, tags] = await Promise.all([track.computeDuration(), input.getMetadataTags().catch(() => ({}) as MetadataTags)]);
    if (!(seconds > 0.05)) throw new Error('It is over before it begins');
    return { file: known(file), seconds, tags };
  } finally {
    input.dispose();
  }
}

/** Asks all of them, and puts them in the order they belong in: by their numbers, or else by name, the way people count. */
export async function allTagged(files: File[]): Promise<{ good: Tagged[]; wrong: File[] }> {
  const wrong: File[] = [];
  const good: Tagged[] = [];
  for (const file of files) await tagged(file).then((it) => good.push(it), () => wrong.push(file));
  const numbered = good.every(({ tags }) => tags.trackNumber);
  const order = new Intl.Collator(undefined, { numeric: true });
  good.sort((a, b) => (numbered ? (a.tags.discNumber ?? 1) - (b.tags.discNumber ?? 1) || a.tags.trackNumber! - b.tags.trackNumber! : order.compare(a.file.name, b.file.name)));
  return { good, wrong };
}

/** The picture on the front, if somebody has put one in. */
export function frontOf(all: Tagged[]): Blob | undefined {
  const picture = all.flatMap(({ tags }) => tags.images ?? []).sort((a, b) => Number(b.kind === 'coverFront') - Number(a.kind === 'coverFront'))[0];
  return picture && new Blob([picture.data as Uint8Array<ArrayBuffer>], { type: picture.mimeType });
}
