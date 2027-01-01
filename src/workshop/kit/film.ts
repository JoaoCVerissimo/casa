import type { Cut } from '../../lib/chaptered';
import { KINDS } from './kind';
import type { Label, Labels } from './labels';

/** What films and sounds are, for the page and for the workers. */

export type FilmGoal = 'mp4' | 'mov' | 'mkv' | 'webm' | 'gif';
export type SoundGoal = 'mp3' | 'm4a' | 'wav' | 'flac' | 'ogg';
export type Goal = FilmGoal | SoundGoal;
/** Copy what can be copied, make something every device can play, or make it smaller. */
export type How = 'exact' | 'anywhere' | 'smaller';

export interface Track {
  sort: 'video' | 'sound' | 'other';
  /** Its codec, by a short name. Null when nobody knows it. */
  codec: string | null;
  /** The same for people: H.264, 1280 × 720. */
  text: string;
  /** A sound with more than 16 bits. */
  deep?: true;
}
export interface FilmFacts {
  seconds: number;
  width: number;
  height: number;
  tracks: Track[];
  hdr: boolean;
  /** An old format. It takes another program to read it, and more time. */
  old: boolean;
}
/** A picture or a sound in a film, looked at closely. */
export interface Strand {
  sort: 'video' | 'sound';
  codec: string | null;
  /** Its codec the way programs write it: avc1.64001e. */
  exact: string | null;
  /** The language, unless it does not say. */
  language: string | null;
  width?: number;
  height?: number;
  /** How far it has to be turned before anybody looks at it, in degrees. */
  turned?: number;
  /** Pictures a second. `steady` is false when it is not always the same. */
  rate?: number;
  steady?: boolean;
  /** How it writes down light that is too bright for ordinary screens. */
  bright?: 'HLG' | 'PQ' | null;
  channels?: number;
  /** How often a second the sound was measured. */
  hertz?: number;
}
/** Everything a film or a sound says about itself. */
export interface FilmNotes extends Omit<Labels, 'signed'> {
  facts: FilmFacts;
  /** What nearly every format has a place for. */
  usual: { title?: string; artist?: string; album?: string; albumArtist?: string; genre?: string; description?: string; comment?: string; lyrics?: string; track?: string };
  /** When the file was finished. The clock in it runs on UTC. */
  made: Date | null;
  cover: { data: Uint8Array; type: string } | null;
  strands: Strand[];
  chapters: Cut[];
  /** Whether it carries a signature, and whether that says that a computer has made it up. */
  signed: 'yes' | 'partly' | 'ai' | null;
}

/** What happens on the way to another format. */
export interface Plan {
  possible: boolean;
  /** Everything that changes or stays behind. Empty when nothing does. */
  loses: string[];
  /** Something good to know that is not a loss. */
  note?: string;
  /** Nobody could do that, whatever program they use. */
  never?: boolean;
}

/** What to choose from, when films and sounds are wanted. */
export const FILMS = 'video/*,audio/*,.mkv,.avi,.wmv,.flv,.ts,.mts,.m2ts,.vob,.flac,.opus';
/** More than that is too much for the program that reads old formats. */
export const LARGE = 1.9e9;

export const GIF = 'A GIF has no sound, 256 colours and 12 pictures a second.';
export const SOUNDS: readonly Goal[] = ['mp3', 'm4a', 'wav', 'flac', 'ogg'];

const NAMES: Record<string, string> = {
  avc: 'H.264', h264: 'H.264', hevc: 'H.265', vp8: 'VP8', vp9: 'VP9', av1: 'AV1', prores: 'ProRes', mpeg4: 'MPEG-4 (DivX, Xvid)', msmpeg4v3: 'DivX 3', msmpeg4v2: 'MS MPEG-4', mpeg1video: 'MPEG-1', mpeg2video: 'MPEG-2', mjpeg: 'Motion JPEG', flv1: 'Flash video', vp6f: 'VP6', wmv1: 'WMV 7', wmv2: 'WMV 8', wmv3: 'WMV 9', vc1: 'VC-1', theora: 'Theora', h263: 'H.263',
  aac: 'AAC', opus: 'Opus', mp3: 'MP3', mp2: 'MP2', vorbis: 'Vorbis', flac: 'FLAC', ac3: 'Dolby Digital', eac3: 'Dolby Digital Plus', dts: 'DTS', truehd: 'Dolby TrueHD', wmav1: 'WMA', wmav2: 'WMA', wmapro: 'WMA Pro', alac: 'Apple Lossless', nellymoser: 'Nellymoser', adpcm_ms: 'ADPCM', adpcm_ima_wav: 'ADPCM', amr_nb: 'AMR',
};
export const codecName = (codec: string | null): string => (codec ? NAMES[codec] ?? (/^(pcm|ulaw|alaw)/.test(codec) ? 'PCM' : codec) : 'something I do not know');

export const lasts = (seconds: number): string => {
  const s = Math.round(seconds);
  const [h, m] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60)];
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
};

/** An even size, because films do not like odd ones. */
export function shrink(width: number, height: number, most?: number): [width: number, height: number] {
  const s = most && Math.max(width, height) > most ? most / Math.max(width, height) : 1;
  return [width, height].map((v) => Math.max(2, Math.round((v * s) / 2) * 2)) as [number, number];
}

/** What can be put into a box of another kind without touching it. For old films, which do not go through mediabunny. */
const FITS: Partial<Record<Goal, RegExp>> = { mp4: /^(h264|hevc|mpeg4|mpeg[12]video|aac|mp[23]|e?ac3)$/, mov: /^(h264|hevc|mpeg4|mjpeg|prores|aac|mp3|ac3|alac|pcm_\w+)$/, mkv: /./, mp3: /^mp3$/, m4a: /^(aac|alac)$/, flac: /^flac$/, ogg: /^(opus|vorbis|flac)$/, wav: /^pcm_[suf]\d+le$/ };
const EASY = /^(h264|aac|mp3)$/;

/** The longest side gets no longer than this, and both stay even. */
const within = (most: number) => `scale='if(gt(iw,ih),trunc(min(iw,${most})/2)*2,-2)':'if(gt(iw,ih),-2,trunc(min(ih,${most})/2)*2)'`;

/** What to tell ffmpeg, and what gets lost on the way. */
export function oldPlan({ tracks }: FilmFacts, goal: Goal, how: How, most?: number): Plan & { args: string[] } {
  const [video, sound] = [tracks.find((t) => t.sort === 'video'), tracks.find((t) => t.sort === 'sound')];
  const onlySound = SOUNDS.includes(goal);
  if (onlySound && !sound) return { possible: false, never: true, loses: ['There is no sound in it.'], args: [] };
  if (!onlySound && !video) return { possible: false, never: true, loses: ['There is no picture in it.'], args: [] };
  const copies = (t: Track | undefined) => !!t && how !== 'smaller' && !!FITS[goal]?.test(t.codec ?? '') && (how === 'exact' || onlySound || goal === 'mkv' || EASY.test(t.codec ?? ''));
  const loses: string[] = [];
  const args: string[] = [];
  const { name } = KINDS[goal];
  if (onlySound) args.push('-vn');
  else if (goal === 'gif') {
    // Old films often have pixels that are not square.
    args.push('-an', '-filter_complex', `fps=12,scale=iw*sar:ih,setsar=1,${within(most ?? 480)}:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`);
    return { possible: true, loses: [GIF], args };
  } else if (copies(video)) args.push('-c:v', 'copy', ...(video!.codec === 'mpeg4' ? ['-bsf:v', 'mpeg4_unpack_bframes'] : []));
  else {
    // Old films were often made for televisions that draw every other line first.
    args.push('-vf', `yadif=deint=interlaced,${how === 'smaller' && most ? within(most) : 'scale=trunc(iw/2)*2:trunc(ih/2)*2'}`, '-pix_fmt', 'yuv420p', '-c:v', ...(goal === 'webm' ? ['libvpx', '-deadline', 'realtime', '-cpu-used', '4', '-crf', how === 'smaller' ? '30' : '8', '-b:v', how === 'smaller' ? '2M' : '12M'] : ['libx264', '-preset', 'veryfast', '-crf', how === 'smaller' ? '26' : '17']));
    loses.push(how === 'smaller' ? 'The picture gets saved again, a little less exactly.' : `The picture has to be saved again, because ${how === 'anywhere' ? 'not everything can play' : `${name} cannot hold`} ${codecName(video!.codec)}.`);
  }
  if (!sound) args.push('-an');
  else if (copies(sound)) args.push('-c:a', 'copy');
  else {
    const to: Partial<Record<Goal, string[]>> = { mp3: ['libmp3lame', '-q:a', how === 'smaller' ? '4' : '0'], wav: [sound.deep ? 'pcm_s24le' : 'pcm_s16le'], flac: ['flac'], ogg: ['libvorbis', '-q:a', how === 'smaller' ? '3' : '7'], webm: ['libvorbis', '-q:a', how === 'smaller' ? '3' : '7'] };
    args.push('-c:a', ...(to[goal] ?? ['aac', '-b:a', how === 'smaller' ? '112k' : '224k']));
    if (goal !== 'wav' && goal !== 'flac') loses.push(how === 'smaller' ? 'The sound gets saved again, a little less exactly.' : `The sound has to be saved again, because ${how === 'anywhere' && !onlySound ? 'not everything can play' : `${name} cannot hold`} ${codecName(sound.codec)}.`);
  }
  if (goal === 'mp4' || goal === 'mov' || goal === 'm4a') args.push('-movflags', '+faststart');
  const more = tracks.filter((t) => t.sort === 'sound').length - 1;
  if (goal === 'mkv') args.unshift('-map', '0:v?', '-map', '0:a?');
  else if (more > 0) loses.push('Only the first sound track stays.');
  if (onlySound && video) loses.push('Only the sound stays.');
  const odd = (goal === 'mp4' || goal === 'mov') && copies(video) && !EASY.test(video?.codec ?? '') ? video!.codec : null;
  return { possible: true, loses, args, note: odd ? rarely(odd, goal) : undefined };
}
/** Moves over fine, but that does not mean that everybody can play it. */
export const rarely = (codec: string | null, goal: Goal): string => `Not everything can play ${codecName(codec)} inside of ${goal === 'mp4' ? 'an MP4' : 'a MOV'}, though.`;

/** Reads what ffmpeg has to say about a file. */
export function readLog(log: string): FilmFacts | null {
  const time = /Duration: (\d+):(\d\d):(\d\d(?:\.\d+)?)/.exec(log);
  const tracks: Track[] = [];
  let [width, height] = [0, 0];
  for (const m of log.matchAll(/Stream #0:\d+[^:]*: (Video|Audio|Subtitle|Data): (\w+)([^\n]*)/g)) {
    const [, sort, codec, rest] = m as unknown as [string, string, string, string];
    if (sort === 'Video') {
      // Pictures of a cover count as video, too.
      if (/attached pic/.test(rest)) continue;
      const size = /, (\d{2,5})x(\d{2,5})/.exec(rest);
      const fps = /([\d.]+) fps/.exec(rest)?.[1];
      if (!width) [width, height] = [Number(size?.[1] ?? 0), Number(size?.[2] ?? 0)];
      tracks.push({ sort: 'video', codec, text: [codecName(codec), size && `${size[1]} × ${size[2]}`, fps && `${fps} pictures a second`].filter(Boolean).join(', ') });
    } else if (sort === 'Audio') tracks.push({ sort: 'sound', codec, text: codecName(codec), ...(/\((?:2\d|3[012]) bit\)|, s32p?\b/.test(rest) && { deep: true }) });
    else tracks.push({ sort: 'other', codec, text: sort.toLowerCase() });
  }
  return tracks.length ? { seconds: time ? +time[1]! * 3600 + +time[2]! * 60 + +time[3]! : 0, width, height, tracks, hdr: false, old: true } : null;
}

/** The same, but everything that somebody has written into it as well. */
export function readNotes(log: string): FilmNotes | null {
  const facts = readLog(log);
  if (!facts) return null;
  const labels: Label[] = [];
  let group = 'File';
  for (const line of log.split('\n')) {
    const track = /^\s*Stream #0:(\d+)/.exec(line);
    // After this it says what it would do with it, if it had something to do.
    if (/^(Output #|Stream mapping|At least one output)/.test(line)) break;
    if (track) group = `Track ${Number(track[1]) + 1}`;
    const [, name, value] = /^ {4,8}([\w\u00a9@./ -]+?)\s*: (.+)$/.exec(line) ?? [];
    // A Windows film always has room for a date. If nobody has written one there, its clock has not begun to run.
    if (name === 'creation_time' && value!.startsWith('1970-01-01T00:00:00')) continue;
    if (name && !track && !/^(Stream|Chapter|Duration|cpb|CPB properties|Side data)\b/.test(name)) labels.push({ group, name, value: value!.trim() });
  }
  const get = (...names: string[]) => labels.find((l) => names.includes(l.name.toLowerCase()))?.value;
  const made = new Date(get('creation_time') ?? NaN);
  return {
    facts, labels, made: made.getUTCFullYear() > 1980 ? made : null,
    usual: { title: get('title'), artist: get('artist', 'author'), album: get('album'), albumArtist: get('album_artist'), genre: get('genre'), description: get('description'), comment: get('comment'), track: get('track')?.replace('/', ' of ') }, cover: null, chapters: [], beside: [], ready: null, signed: null,
    strands: facts.tracks.filter((t) => t.sort !== 'other').map((t) => ({ sort: t.sort as Strand['sort'], codec: t.codec, exact: null, language: null, ...(t.sort === 'video' && { width: facts.width, height: facts.height, rate: Number(/([\d.]+) pictures a second/.exec(t.text)?.[1]) || undefined }) })),
  };
}
