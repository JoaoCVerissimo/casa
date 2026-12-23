import type { About } from '../../casa/film';
import { watch } from '../../lib/youtube';
import type { Album } from '../records';
import { covered } from './own';

/** What people write behind the name of a song, so that a computer finds it. Nobody would print it on a record. */
const NOISE = /\b(official|video|audio|lyrics?|visuali[sz]er|hd|hq|4k|8k|uhd|m\/?v|remaster(?:ed)?(?: \d{4})?|full album|clip|with lyrics|high quality)\b/i;

/** Makes a name for a record out of the name of a film: whose song it is, and what it is called. */
export function named(title: string, channel: string): { title: string; artist: string } {
  // Whatever is in brackets, as long as it is only there to be found.
  const plain = title
    .replace(/\s*[([【|][^)\]】|]*[)\]】|]?/g, (part) => (NOISE.test(part) ? '' : part))
    .replace(/\s+(?:official\s+(?:music\s+)?(?:video|audio)|m\/v|lyrics?\s+video)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim() || title;
  const by = channel.replace(/ - Topic$/, '').replace(/\s*VEVO$/, '').trim();
  const [, artist, song] = /^(.+?)\s+[-–—]\s+(.+)$/.exec(plain) ?? /^([^:]{2,40}):\s+(.+)$/.exec(plain) ?? [];
  if (!artist || !song) return { title: plain, artist: by };
  // Some people write it the other way around, and their channel gives them away.
  const same = (a: string, b: string) => a.replace(/\W/g, '').toLowerCase() === b.replace(/\W/g, '').toLowerCase();
  return by && same(song, by) ? { title: artist, artist: song } : { title: song.replace(/^["“'](.*)["”']$/, '$1'), artist };
}

/** Puts a film on a record, so that there is something for the needle. */
export async function pressed(film: About): Promise<Album> {
  const { title, artist } = named(film.title || 'A film without a name', film.by);
  return {
    id: 'youtube',
    title,
    artist,
    year: '',
    added: '',
    text: '',
    speed: 33,
    vinyl: '#14110f',
    label: '#f4ebd8',
    ink: '#2b211a',
    cover: await covered({ title, artist, year: '' }),
    sides: [[{ title: film.title || title, seconds: film.seconds, sound: '', film: film.id, endless: film.live }]],
    from: '',
    rights: '',
    more: !!film.of && film.of[0] < film.of[1],
    source: watch({ id: film.id }),
  };
}
