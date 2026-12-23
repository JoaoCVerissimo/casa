import type { Sound } from '../player/tape';
import type { Rpm } from '../player/works.ts';

/** One piece of music on a record. */
export interface Track {
  title: string;
  /** How long it takes. The groove is cut to that length before anybody has loaded the music. */
  seconds: number;
  sound: Sound;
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
  /** Where to find the picture on the sleeve. */
  cover: string;
  sides: Track[][];
  /** Who put it here, and why that is allowed. */
  from: string;
  rights: string;
  source?: string;
}

/** The same thing the way it is written down, in `record.json`. */
export interface Written extends Omit<Album, 'id' | 'cover' | 'sides'> {
  sides: { title: string; seconds: number; file: string }[][];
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
      sides: it.sides.map((side) => side.map(({ file, ...track }) => ({ ...track, sound: sounds[`${folder}${file}`] ?? '' }))),
    };
  })
  .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));

/** How long all of it takes, in seconds. */
export const longOf = ({ sides }: Pick<Album, 'sides'>): number => sides.flat().reduce((sum, { seconds }) => sum + seconds, 0);
