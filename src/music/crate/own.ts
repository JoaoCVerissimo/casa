import type { MetadataTags } from 'mediabunny';
import type { Album, Track } from '../records';
import { letters, plain } from './cards';

/** What one file says about itself. */
interface Read {
  file: File;
  seconds: number;
  tags: MetadataTags;
}

/** The name of a file, without what is only there for computers. */
export const nameOf = (file: string): string => file.replace(/\.[^.]{1,5}$/, '').replace(/[_]+/g, ' ').trim() || file;

/** The one answer everybody gives. If there are several, it is nobody's. */
const agreed = (all: (string | undefined)[]): string | undefined => (all[0] && all.every((a) => a === all[0]) ? all[0] : undefined);

/** Puts pieces of music on one side of a record, or on two sides that are about as long as each other. */
export function sided<T extends { seconds: number }>(tracks: T[]): T[][] {
  if (tracks.length < 2) return [tracks];
  const all = tracks.reduce((sum, t) => sum + t.seconds, 0);
  let [best, at, sum] = [Infinity, 1, 0];
  for (let i = 1; i < tracks.length; i++) {
    sum += tracks[i - 1]!.seconds;
    // How much longer one side would be than the other.
    const off = Math.abs(all - sum * 2);
    if (off < best) [best, at] = [off, i];
  }
  return [tracks.slice(0, at), tracks.slice(at)];
}

async function read(file: File): Promise<Read> {
  const m = await import('mediabunny');
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new Error('There is no sound in it');
    const [seconds, tags] = await Promise.all([track.computeDuration(), input.getMetadataTags().catch(() => ({}) as MetadataTags)]);
    if (!(seconds > 0.05)) throw new Error('It is over before it begins');
    return { file, seconds, tags };
  } finally {
    input.dispose();
  }
}

/** A sleeve for somebody who has none. */
async function drawn(about: Pick<Album, 'title' | 'artist' | 'year'>): Promise<Blob> {
  await letters(about.title + about.artist);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1000;
  plain(canvas.getContext('2d')!, 1000, about);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('No picture'))), 'image/png'));
}

let last = '';

/** Makes a record out of somebody's own files. They never leave the computer, and the record is gone with the page. */
export async function press(files: File[]): Promise<{ album: Album | null; wrong: File[] }> {
  const wrong: File[] = [];
  const good: Read[] = [];
  for (const file of files) await read(file).then((it) => good.push(it), () => wrong.push(file));
  if (!good.length) return { album: null, wrong };

  // In the order they had on the record they come from, or else by name, the way people count.
  const numbered = good.every(({ tags }) => tags.trackNumber);
  const order = new Intl.Collator(undefined, { numeric: true });
  good.sort((a, b) => (numbered ? (a.tags.discNumber ?? 1) - (b.tags.discNumber ?? 1) || a.tags.trackNumber! - b.tags.trackNumber! : order.compare(a.file.name, b.file.name)));

  const tracks = good.map(({ file, seconds, tags }): Track => ({ title: tags.title ?? nameOf(file.name), seconds, sound: file }));
  const tags = good.map((it) => it.tags);
  const single = tracks.length === 1 ? tracks[0]!.title : undefined;
  const title = agreed(tags.map((t) => t.album)) ?? single ?? 'White Label';
  const artist = agreed(tags.map((t) => t.artist)) ?? agreed(tags.map((t) => t.albumArtist)) ?? (tags.some((t) => t.artist) ? 'Various artists' : '');
  const date = tags.find((t) => t.date)?.date;
  const year = date && !Number.isNaN(+date) ? String(date.getUTCFullYear()) : '';
  const about = { title, artist, year };
  const picture = tags.flatMap((t) => t.images ?? []).sort((a, b) => Number(b.kind === 'coverFront') - Number(a.kind === 'coverFront'))[0];
  const cover = picture ? new Blob([picture.data as Uint8Array<ArrayBuffer>], { type: picture.mimeType }) : await drawn(about);
  URL.revokeObjectURL(last);
  last = URL.createObjectURL(cover);
  return {
    wrong,
    album: {
      ...about,
      id: 'white-label',
      added: '',
      text: '',
      speed: 33,
      vinyl: '#14110f',
      label: '#f4ebd8',
      ink: '#2b211a',
      cover: last,
      sides: sided(tracks),
      from: '',
      rights: 'This one is yours. It stays on this computer, and it is gone once you close the page.',
    },
  };
}
