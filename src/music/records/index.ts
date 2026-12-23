import type { Sound } from '../player/tape';
import type { Rpm } from '../player/works.ts';

/** One piece of music on a record. */
export interface Track {
  title: string;
  /** How long it takes. The groove is cut to that length before anybody has loaded the music. */
  seconds: number;
  sound: Sound;
  /** Or the music is a film on YouTube, and this is its name. Then there is no sound of our own. */
  film?: string;
  /** It is a broadcast, and nobody knows how long it is. */
  endless?: boolean;
}

export interface Album {
  /** The folder it is in, and also its address: `/music/player/#gymnopedie`. */
  id: string;
  title: string;
  artist: string;
  year: string;
  /** What there is to say about it. */
  text: string;
  speed: Rpm;
  /** The day it came into the house. The newest ones stand at the front of the crate. */
  added: string;
  /** What the record is made of, what its label is printed on, and with. */
  vinyl: string;
  label: string;
  ink: string;
  /** Where to find the picture on the sleeve. A record without one gets one drawn. */
  cover: string;
  sides: Track[][];
  /** Who put it here, and why that is allowed. */
  from: string;
  rights: string;
  source?: string;
  /** There is another film behind this one, and it comes by itself. */
  more?: boolean;
}

/** The same thing the way it is written down, in `record.json`. A track is either a file, or a film on YouTube. */
export interface Written extends Omit<Album, 'id' | 'cover' | 'sides' | 'more'> {
  sides: { title: string; seconds: number; file?: string; youtube?: string }[][];
}

const written = import.meta.glob<Written>('./*/record.json', { eager: true, import: 'default' });
const sounds = import.meta.glob<string>('./*/*.{mp3,m4a,ogg,opus,flac,wav}', { eager: true, query: '?url', import: 'default' });
const covers = import.meta.glob<string>('./*/cover.{jpg,png,webp,avif}', { eager: true, query: '?url', import: 'default' });

/** What lies on the player when somebody comes in for the first time. */
export const FIRST = 'quiet-please';

/** Every folder in here is a record. CONTRIBUTING.md says how to add one. */
export const ALBUMS: readonly Album[] = Object.entries(written)
  .map(([path, it]): Album => {
    const folder = path.slice(0, path.lastIndexOf('/') + 1);
    return {
      ...it,
      id: folder.slice(2, -1),
      cover: Object.entries(covers).find(([p]) => p.startsWith(folder))?.[1] ?? '',
      sides: it.sides.map((side) => side.map(({ title, seconds, file, youtube }) => ({ title, seconds, sound: sounds[`${folder}${file}`] ?? '', film: youtube }))),
    };
  })
  .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));

/** Whether YouTube plays it, and nobody else. */
export const filmed = (album: Pick<Album, 'sides'> | undefined): boolean => !!album?.sides[0]?.[0]?.film;

/** How long all of it takes, in seconds. */
export const longOf = ({ sides }: Pick<Album, 'sides'>): number => sides.flat().reduce((sum, { seconds }) => sum + seconds, 0);
