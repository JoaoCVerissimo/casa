import { codecName, lasts, type FilmNotes, type Strand } from './film';
import type { Label } from './labels';
import { cameraName, dated, inDegrees, timed, towards, when, type Known, type Row, type Section } from './notes';
import { bytes, many, plain } from '../../lib/numbers';

/** The same as in notes.ts, but for films and sounds: what they know, in words that make sense to people. */

/** What matters most about a film. */
export interface FilmKnown extends Known {
  /** Metres above the sea. */
  height: number | null;
  /** Where the camera was looking, in degrees. */
  facing: number | null;
}

/** Every program has its own name for the same thing. Apple puts its own in front of everything. */
const short = (name: string) => name.toLowerCase().replace(/^com\.apple\.quicktime\./, '');
function finder(labels: Label[]) {
  const all = new Map<string, string>();
  for (const { name, value } of labels) if (value && !all.has(short(name))) all.set(short(name), value);
  return (...names: string[]): string | null => names.map((n) => all.get(n)).find((v) => v) ?? null;
}

/** +38.7100-009.1333+012.345/ is how phones write down where they are. */
function spot(text: string | null): { lat: number; lon: number; height: number | null } | null {
  const m = text && /^([+-]\d{1,2}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?/.exec(text.trim());
  if (!m) return null;
  const [lat, lon] = [Number(m[1]), Number(m[2])];
  // Some write 0, 0 when they do not know.
  if ((!lat && !lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon, height: m[3] ? Number(m[3]) : null };
}
const zoneOf = (text: string | null): string | null => {
  const m = text && /([+-]\d\d):?(\d\d)$/.exec(text);
  return m && /[ T]\d\d:/.test(text!) ? `${m[1]}:${m[2]}` : /[ T]\d\d:.*Z$/.test(text ?? '') ? '+00:00' : null;
};
const inZone = (zone: string | null) => (zone ? ` (${zone === '+00:00' ? 'UTC' : `UTC${zone.replace('-', '−')}`})` : '');
const number = (text: string | null) => (text !== null && /^[+-]?\d+(\.\d+)?/.test(text) ? parseFloat(text) : null);
const isSound = (it: FilmNotes) => !it.strands.some((s) => s.sort === 'video');

export function knowFilm(it: FilmNotes): FilmKnown {
  const get = finder(it.labels);
  const said = get('creationdate', 'date_recorded', 'datetimeoriginal');
  const at = when(said);
  const place = spot(get('location.iso6709', '©xyz', '@xyz', 'location', 'location-eng', 'loci'));
  const model = get('model', 'com.android.model', '©mod', '@mod', 'modl', 'minf');
  const number_ = get('software', '©swr', '@swr', 'firm', 'fmwr', 'creatortool', '©too', 'encoder', 'encoding_tool', 'tsse', 'isft', 'written with');
  const android = get('com.android.version');
  return {
    camera: cameraName(get('make', 'com.android.manufacturer', '©mak', '@mak', 'manu') ?? (get('minf') ? 'GoPro' : null), model),
    taken: at && /[ T]\d\d:/.test(said!) ? { at, zone: zoneOf(said), exact: true } : it.made ? { at: it.made, zone: '+00:00', exact: false } : null,
    place: place && { lat: place.lat, lon: place.lon },
    height: place?.height ?? null,
    facing: number(get('direction.facing')),
    owner: get('author', 'auth', '©aut', 'copyright', '©cpy', 'cprt', 'tcop') ?? (isSound(it) ? null : it.usual.artist ?? get('artist')),
    software: android ? `Android ${android}` : number_ && /^\d+(\.\d+)*$/.test(number_) && /^(iPhone|iPad|iPod)/.test(model ?? '') ? `iOS ${number_}` : number_,
    ai: it.signed === 'partly' ? 'It says that parts of it come from an AI.' : it.signed === 'ai' ? 'It says that an AI made it.' : null,
    serial: get('casn', 'snum', 'slno', 'came', 'serialnumber', 'cameraserialnumber'),
  };
}

/** Tracks that hold neither picture nor sound, and what is known about them. */
const BESIDE: Record<string, [name: string, value: string]> = {
  gpmd: ['Notes of a GoPro', 'How the camera moved, many times a second. When it had a signal, where it was as well'],
  camm: ['Notes of the camera', 'How it moved, many times a second. Some write down the place as well'],
  rtmd: ['Notes of the camera', 'What it was set to, picture by picture'],
  tmcd: ['A clock', 'The time code, for whoever cuts the film'],
  tx3g: ['Subtitles', 'Words that belong to the picture'],
  wvtt: ['Subtitles', 'Words that belong to the picture'],
  stpp: ['Subtitles', 'Words that belong to the picture'],
  c608: ['Subtitles', 'For people who do not hear well'],
  'text': ['Words', 'Usually the names of the chapters'],
};
/** What an iPhone writes down while it films. */
const KEYS: readonly [RegExp, string][] = [
  [/detected-face/, 'where it saw a face'],
  [/scene-illuminance/, 'how bright it was'],
  [/video-orientation/, 'which way up it was held'],
  [/live-photo-info|still-image-time/, 'which moment is the photo'],
  [/location/, 'where it was'],
];
function alongside({ beside }: FilmNotes): Row[] {
  return beside.map(({ id, keys }) => {
    if (id === 'mebx') {
      const known = [...new Set(keys.map((k) => KEYS.find(([test]) => test.test(k))?.[1]).filter((v) => v !== undefined))];
      return { name: 'Notes of the phone', value: known.length ? known.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'I do not know what they say', why: keys.join(', ') || undefined };
    }
    const [name, value] = BESIDE[id] ?? ['Something else', `A track called ${id.trim()}. I do not know what is in it`];
    return { name, value };
  });
}

const SIZES: readonly (readonly [long: number, name: string])[] = [[7600, '8K'], [3800, '4K'], [2500, 'Between Full HD and 4K'], [1900, 'Full HD'], [1200, 'HD']];
const LANGUAGES = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames('en', { type: 'language', fallback: 'none' }) : null;
function language(code: string): string {
  try {
    return LANGUAGES?.of(code) ?? code;
  } catch {
    return code;
  }
}

function strand(it: Strand, n: number, all: number, slow: number | null): (Row | false)[] {
  const which = all > 1 ? ` ${n + 1}` : '';
  if (it.sort === 'sound') {
    const how = it.channels === 1 ? 'mono' : it.channels === 2 ? 'stereo' : it.channels ? `${it.channels} channels` : '';
    return [{ name: `Sound${which}`, value: [codecName(it.codec), how, it.hertz && `${plain(it.hertz / 1000, 1)} kHz`, it.language && language(it.language)].filter(Boolean).join(', ') }];
  }
  const [w, h] = [it.width ?? 0, it.height ?? 0];
  const name = SIZES.find(([long]) => Math.max(w, h) >= long)?.[1];
  const rate = it.rate && plain(it.rate, it.rate < 100 ? 2 : 0);
  return [
    w > 0 && { name: `Size${which}`, value: `${plain(w)} × ${plain(h)} pixels`, why: name },
    !!it.turned && { name: 'Lies on its side', value: it.turned === 180 ? 'It was saved upside down, with a note to turn it' : 'It was saved lying down, with a note to turn it', why: 'Phones do that. Programs that ignore the note show it the wrong way up' },
    !!rate && { name: 'Pictures a second', value: it.steady === false ? `About ${rate}, but not always the same` : rate, why: slow && it.rate && slow > it.rate * 1.5 ? `The camera took ${plain(slow, 0)}. That is why it is so slow` : it.steady === false ? 'Phones take fewer when it gets dark, and recordings of a screen when nothing moves' : it.rate! > 45 ? 'Twice as many as in most films. It looks very smooth' : it.rate! > 23 && it.rate! < 24.5 ? 'Like in the cinema' : undefined },
    { name: `Picture${which}`, value: codecName(it.codec), why: it.exact && it.exact !== it.codec ? it.exact : undefined },
    !!it.bright && { name: 'Light', value: `HDR (${it.bright})`, why: 'Brighter than an ordinary screen can show' },
  ];
}

const FFMPEG = /^(Lavf|Lavc)/;

/** What a film or a sound says, in groups. */
export function filmSections(it: FilmNotes, known: FilmKnown, size: number): Section[] {
  const get = finder(it.labels);
  const { usual } = it;
  const out: Section[] = [];
  const add = (name: string, rows: (Row | false | null | undefined | '')[]) => {
    const real = rows.filter((r): r is Row => !!r);
    if (real.length) out.push({ name, rows: real });
  };
  const row = (name: string, value: string | null | undefined, why?: string): Row | null => (value ? { name, value: value.length > 600 ? `${value.slice(0, 600)}…` : value, why } : null);
  const { taken, place } = known;
  const sound = isSound(it);

  add('When', [
    taken?.exact && row(sound ? 'Recorded' : 'Filmed', `${dated(taken.at)}, ${timed(taken.at)}${inZone(taken.zone)}`, taken.zone ? undefined : 'By the clock of the camera'),
    it.made && row('The file was finished', `${dated(it.made)}, ${timed(it.made)} (UTC)`, taken?.exact ? undefined : `Its clock always runs on UTC. It may be the day it was ${sound ? 'recorded' : 'filmed'}, or the day somebody cut it or sent it`),
  ]);
  const near = number(get('location.accuracy.horizontal'));
  add('Where', [
    place && row('Place', `${inDegrees(place.lat, ['N', 'S'])}, ${inDegrees(place.lon, ['E', 'W'])}`, near !== null && near > 0 ? `To within ${near < 1.5 ? 'a metre' : `${plain(near, 0)} metres`}` : 'Close enough to find the house'),
    place && row('For a map', `${place.lat.toFixed(6)}, ${place.lon.toFixed(6)}`),
    known.height !== null && row('Height', `${plain(known.height, 0)} metres above the sea`),
    known.facing !== null && row('Looking', `${towards(known.facing).replace(/^./, (c) => c.toUpperCase())} (${plain(known.facing, 0)}°)`),
    row('Its name', get('location.name')),
  ]);
  const slow = number(get('com.android.capture.fps'));
  const wide = get('camera.focal_length.35mm_equivalent');
  add('With what', [
    row('Camera', known.camera),
    row('Lens', get('camera.lens_model')),
    row('Focal length', wide && `Like ${plain(parseFloat(wide), 0)} mm on a film camera`),
    row('Serial number', known.serial, 'The same in every film this camera takes'),
    row('Software', known.software, FFMPEG.test(known.software ?? '') ? 'That is FFmpeg. Many programs and websites have it inside' : undefined),
    get('live-photo.auto', 'live-photo.vitality-score') && row('Live Photo', 'This is the part that moves', 'It carries a number, and the photo it belongs to has the same one'),
  ]);
  add(sound ? 'What it is' : 'Who and what', [
    row('Title', usual.title ?? get('title', '©nam', 'titl')),
    row('Artist', usual.artist ?? get('artist', 'author')),
    row('Album', [usual.album ?? get('album'), usual.albumArtist && usual.albumArtist !== usual.artist && `by ${usual.albumArtist}`].filter(Boolean).join(', ')),
    row('Track', usual.track),
    row('Genre', usual.genre ?? get('genre')),
    row('Released', get('©day', 'tdrc', 'tyer', 'icrd', 'tdrl', 'date', 'year')?.replace(/^(\d{4})-(\d\d)-(\d\d)T.*$/, '$1-$2-$3')),
    row('Description', usual.description ?? get('description')),
    row('Comment', usual.comment ?? get('comment')),
    row('Rights', get('copyright', '©cpy', 'cprt', 'tcop')),
    !!usual.lyrics && row('Words', many(usual.lyrics.trim().split(/\n+/).length, 'line'), 'The lyrics are in it, or what was said'),
  ]);
  const { seconds } = it.facts;
  const rate = plain((size * 8) / seconds / 1e6, size * 8 < seconds * 1e6 ? 2 : 1);
  const videos = it.strands.filter((s) => s.sort === 'video');
  const sounds = it.strands.filter((s) => s.sort === 'sound');
  add(sound ? 'The sound' : 'The film', [
    seconds > 0 && row('Length', seconds < 60 ? `${plain(seconds, 1)} ${plain(seconds, 1) === '1' ? 'second' : 'seconds'}` : lasts(seconds)),
    ...videos.flatMap((s, i) => strand(s, i, videos.length, slow)),
    ...sounds.flatMap((s, i) => strand(s, i, sounds.length, slow)),
    !sound && !sounds.length && row('Sound', 'None'),
    seconds > 0 && row('Takes', `${rate} ${rate === '1' ? 'megabit' : 'megabits'} a second`, seconds > 10 ? `${bytes((size / seconds) * 60)} for every minute` : undefined),
    it.ready !== null && row('On the way', it.ready ? 'It starts to play while the rest is still arriving' : 'What tells a player where everything is comes last', it.ready ? undefined : 'On a website, some players have to wait for all of it before they start'),
  ]);
  add('Runs alongside', alongside(it));
  add('Chapters', it.chapters.slice(0, 200).map(({ at, title }, i) => row(lasts(at), title || `Chapter ${i + 1}`)));
  return out;
}

/** The whole thing in a few sentences. */
export function filmStory(it: FilmNotes, known: FilmKnown): string[] {
  const out: string[] = [];
  const { usual } = it;
  const sound = isSound(it);
  const at = known.taken && `on ${dated(known.taken.at)} at ${timed(known.taken.at)}${known.taken.exact ? '' : ' (UTC)'}`;
  const did = sound ? 'Recorded' : 'Filmed';
  const title = usual.title ?? finder(it.labels)('title', '©nam', 'titl');
  if (sound && title) out.push(`“${title}”${usual.artist ? ` by ${usual.artist}` : ''}${usual.album && usual.album !== title ? `, from “${usual.album}”` : ''}.`);
  if (known.camera) out.push(`${did} with ${/^[aeiou]/i.test(known.camera) ? 'an' : 'a'} ${known.camera}${at ? ` ${at}` : ''}.`);
  else if (known.taken?.exact) out.push(`${did} ${at}. With what, it does not say.`);
  else if (known.taken) out.push(`This file was finished ${at}. With what, it does not say.`);
  if (!sound && title) out.push(`It is called “${title}”.`);
  if (known.place) out.push('It knows exactly where that was. Think twice before you give it to somebody you do not know.');
  if (known.owner) out.push(`It carries a name: ${known.owner.slice(0, 80)}.`);
  if (known.ai) out.push(known.ai);
  if (known.serial) out.push('It also carries the serial number of the camera, which connects it to every other film from the same one.');
  if (it.beside.some((b) => b.id === 'gpmd')) out.push('Next to the picture run the notes of the camera: how it moved, and often where it was, many times a second.');
  if (it.beside.some((b) => b.keys.some((k) => /detected-face/.test(k)))) out.push('Next to the picture runs a list of where the phone saw a face.');
  if (!out.length) out.push('It keeps everything to itself: no camera, no date, no place, no name.', ...(sound ? [] : ['Most messengers take all of that out when they send something. The original may know more.']));
  return out;
}

/** What every box has on it, even the one I pack myself. It tells nothing about anybody. */
const NEEDED = /^(vendor|packed with|written with|major_brand|minor_version|compatible_brands|handler_name|vendor_id|language|duration|isft|encoder|metadatacreator|hasvideo|hasaudio)$/;
/** The notes that say something about somebody, or about the program that made them. */
export const tellingFilm = (labels: Label[]) => labels.filter((l) => !NEEDED.test(short(l.name)));
