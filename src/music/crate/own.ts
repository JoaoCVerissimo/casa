import { agreed, allTagged, frontOf, nameOf } from '../../lib/tagged';
import type { Album, Track } from '../records';
import { sleeve, type About } from './cards';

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

let last = '';
/** The address of the picture on the white sleeve. There is only one of those, so whatever was on it before is gone. */
export async function covered(about: About, picture?: Blob): Promise<string> {
  const it = picture ?? (await new Promise<Blob>((done, fail) => {
    void sleeve(about).then((canvas) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('No picture'))), 'image/png'), fail);
  }));
  URL.revokeObjectURL(last);
  return (last = URL.createObjectURL(it));
}

/** Makes a record out of somebody's own files. They never leave the computer, and the record is gone with the page. */
export async function press(files: File[]): Promise<{ album: Album | null; wrong: File[] }> {
  const { good, wrong } = await allTagged(files);
  if (!good.length) return { album: null, wrong };

  const tracks = good.map(({ file, seconds, tags }): Track => ({ title: tags.title ?? nameOf(file.name), seconds, sound: file }));
  const tags = good.map((it) => it.tags);
  const single = tracks.length === 1 ? tracks[0]!.title : undefined;
  const title = agreed(tags.map((t) => t.album)) ?? single ?? 'White Label';
  const artist = agreed(tags.map((t) => t.artist)) ?? agreed(tags.map((t) => t.albumArtist)) ?? (tags.some((t) => t.artist) ? 'Various artists' : '');
  const date = tags.find((t) => t.date)?.date;
  const year = date && !Number.isNaN(+date) ? String(date.getUTCFullYear()) : '';
  const about = { title, artist, year };
  const cover = await covered(about, frontOf(good));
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
      cover,
      sides: sided(tracks),
      from: '',
      rights: 'This one is yours. It stays on this computer, and it is gone once you close the page.',
    },
  };
}
