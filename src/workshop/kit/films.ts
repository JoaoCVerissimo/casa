import {
  ALL_FORMATS, AdtsOutputFormat, AttachedFile, BlobSource, BufferTarget, canEncodeAudio, CanvasSink, CanvasSource, Conversion, FlacOutputFormat, Input, Logging, LogLevel, MkvOutputFormat, MovOutputFormat, Mp3OutputFormat, Mp4OutputFormat, NullTarget, OggOutputFormat, Output, Quality, RichImageData, StreamTarget, WavOutputFormat, WebMOutputFormat,
  type AudioCodec, type ConversionAudioOptions, type ConversionVideoOptions, type InputAudioTrack, type InputTrack, type InputVideoTrack, type MetadataTags, type OutputFormat, type StreamTargetChunk, type Target, type VideoCodec,
} from 'mediabunny';
import { bytes as view, synchsafe, text } from '../../lib/boxes';
import { chaptersIn } from '../../lib/chaptered';
import { codecName, GIF, rarely, shrink, SOUNDS, type FilmFacts, type FilmNotes, type Goal, type How, type Plan, type Strand, type Track } from './film';
import { KINDS, look, type KindName } from './kind';
import { boxed, numbered, type Label } from './labels';
import type { Moving } from './magick';
import { bytes, plain } from '../../lib/numbers';
import { Plainly } from '../../lib/plainly';

/**
 * Films and sounds, with what the browser has built in. As long as the new format can hold what is in the old one,
 * nothing gets saved again: the same bits just move into another box.
 */

Logging.level = LogLevel.Errors;

/** An MP4 has three places for what is written in it. Not every one of them can hold everything. */
export type Place = 'auto' | 'mdta' | 'udta';
const FORMATS: Record<Exclude<Goal, 'gif'>, (large: boolean, place?: Place) => OutputFormat> = {
  mp4: (large, metadataFormat = 'auto') => new Mp4OutputFormat({ fastStart: large ? 'reserve' : 'in-memory', metadataFormat }),
  mov: (large, metadataFormat = 'auto') => new MovOutputFormat({ fastStart: large ? 'reserve' : 'in-memory', metadataFormat }),
  m4a: (_, metadataFormat = 'auto') => new Mp4OutputFormat({ fastStart: 'in-memory', metadataFormat }),
  mkv: () => new MkvOutputFormat(),
  webm: () => new WebMOutputFormat(),
  mp3: () => new Mp3OutputFormat(),
  wav: () => new WavOutputFormat(),
  flac: () => new FlacOutputFormat(),
  ogg: () => new OggOutputFormat(),
};
/** What to use when something has to be saved again. */
export const VIDEO: Partial<Record<Goal, VideoCodec>> = { mp4: 'avc', mov: 'avc', mkv: 'avc', webm: 'vp9' };
const AUDIO: Record<Exclude<Goal, 'gif'>, AudioCodec> = { mp4: 'aac', mov: 'aac', m4a: 'aac', mkv: 'aac', webm: 'opus', ogg: 'opus', mp3: 'mp3', flac: 'flac', wav: 'pcm-s16' };
/** What nearly every telephone and television can play. */
const EASY: readonly string[] = ['avc', 'aac', 'mp3'];
/** What may be copied into which box. An M4A could hold more, but nobody would expect that. */
const copies = (codec: string, goal: Goal, how: How): boolean => (goal === 'm4a' ? codec === 'aac' : how === 'exact' || goal === 'mkv' || SOUNDS.includes(goal) || EASY.includes(codec));

/** When its first picture or sound is due. That is 0, except in what a camera has cut out of something longer. */
export const zero = async (input: Input): Promise<number> => Math.max(0, await input.getFirstTimestamp());

export const openFilm = (file: Blob): Input => new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });

/** Some browsers cannot write every kind of sound. Then somebody else helps. */
async function helpers(codec: AudioCodec | undefined): Promise<void> {
  if (!codec || codec.startsWith('pcm') || (await canEncodeAudio(codec))) return;
  if (codec === 'mp3') (await import('@mediabunny/mp3-encoder')).registerMp3Encoder();
  if (codec === 'flac') (await import('@mediabunny/flac-encoder')).registerFlacEncoder();
  if (codec === 'aac') (await import('@mediabunny/aac-encoder')).registerAacEncoder();
}

async function describe(track: InputTrack): Promise<Track> {
  const codec = await track.getCodec();
  if (track.isVideoTrack()) return { sort: 'video', codec, text: `${codecName(codec)}, ${plain(await track.getDisplayWidth())} × ${plain(await track.getDisplayHeight())}` };
  if (track.isAudioTrack()) {
    const n = await track.getNumberOfChannels();
    return { sort: 'sound', codec, text: `${codecName(codec)}, ${n === 1 ? 'mono' : n === 2 ? 'stereo' : `${n} channels`}, ${plain((await track.getSampleRate()) / 1000, 1)} kHz` };
  }
  return { sort: 'other', codec, text: 'subtitles' };
}

/** Somebody who looks for an MP3 finds one in nearly anything, and most of all in old films. */
const OLD: readonly KindName[] = ['mpeg', 'avi', 'wmv', 'flv'];

/** What is in a film. Null when this is one of the old formats. */
export async function lookAt(file: Blob): Promise<FilmFacts | null> {
  if (OLD.includes((await look(file)).id)) return null;
  const input = openFilm(file);
  try {
    if (!(await input.canRead())) return null;
    const tracks = await input.getTracks();
    // It knows the box, but nothing in it.
    if (!tracks.length) return null;
    const video = await input.getPrimaryVideoTrack();
    return {
      seconds: (await input.getDurationFromMetadata()) ?? (await input.computeDuration()) - (await zero(input)),
      width: video ? await video.getDisplayWidth() : 0,
      height: video ? await video.getDisplayHeight() : 0,
      tracks: await Promise.all(tracks.map(describe)),
      hdr: video ? await video.hasHighDynamicRange() : false,
      old: false,
    };
  } finally {
    input.dispose();
  }
}

/** What the library has found in there, for everything that is not made of boxes. */
function written(raw: MetadataTags['raw']): Label[] {
  return Object.entries(raw ?? {}).flatMap(([name, it]) => {
    if (it === null) return [];
    const say = (v: typeof it): string => {
      if (typeof v === 'string') return v;
      if (v instanceof RichImageData) return `a picture, ${bytes(v.data.length)}`;
      if (v instanceof AttachedFile) return `a file${v.name ? ` called ${v.name}` : ''}, ${bytes(v.data.length)}`;
      if (v instanceof Uint8Array) return bytes(v.length);
      return Array.isArray(v) ? v.map(say).join(', ') : Object.entries(v).map(([k, w]) => `${k}: ${w}`).join(', ');
    };
    return { group: 'File', name, value: say(it) };
  });
}

async function closely(track: InputVideoTrack | InputAudioTrack): Promise<Strand> {
  const language = await track.getLanguageCode();
  const it = { codec: await track.getCodec(), exact: await track.getCodecParameterString().catch(() => null), language: language === 'und' ? null : language };
  if (track.isAudioTrack()) return { sort: 'sound', ...it, channels: await track.getNumberOfChannels(), hertz: await track.getSampleRate() };
  const rate = await track.computeFrameRateMetrics();
  const light: string | null | undefined = (await track.getColorSpace()).transfer;
  return {
    sort: 'video', ...it, width: await track.getDisplayWidth(), height: await track.getDisplayHeight(), turned: await track.getRotation(),
    rate: rate.underlyingFrameRate ?? rate.medianFrameRate, steady: rate.underlyingFrameRate !== null,
    bright: light === 'hlg' ? 'HLG' : light === 'pq' ? 'PQ' : null,
  };
}

/** Everything a film or a sound says about itself. Null when this is one of the old formats. */
export async function notes(file: Blob): Promise<FilmNotes | null> {
  const facts = await lookAt(file);
  if (!facts) return null;
  const input = openFilm(file);
  try {
    const { mimeType } = await input.getFormat();
    const tags = await input.getMetadataTags();
    const { labels, signed, beside, ready } = /mp4|quicktime/.test(mimeType) ? await boxed(file) : { labels: [...(/matroska|webm/.test(mimeType) ? await numbered(file) : []), ...written(tags.raw)], signed: null, beside: [], ready: null };
    const { title, artist, album, albumArtist, genre, description, comment, lyrics, creationTime: made, images } = tags;
    return {
      facts, labels, beside, ready,
      usual: { title, artist, album, albumArtist, genre, description, comment, lyrics, track: tags.trackNumber ? [tags.trackNumber, tags.tracksTotal].filter(Boolean).join(' of ') : undefined },
      // Whoever does not know what day it is writes down where his clock begins: 1904, or 1970.
      made: made && made.getUTCFullYear() > 1980 ? made : null,
      cover: images?.[0] ? { data: images[0].data, type: images[0].mimeType } : null,
      strands: await Promise.all((await input.getTracks()).filter((t) => t.isVideoTrack() || t.isAudioTrack()).map(closely)),
      chapters: await chaptersIn(file, tags, facts.seconds),
      signed: signed === null ? null : /compositeWithTrained/i.test(signed) ? 'partly' : /trainedAlgorithmic/i.test(signed) ? 'ai' : 'yes',
    };
  } finally {
    input.dispose();
  }
}

/** An MP3 has its notes glued on in front and behind. Without them it is exactly what it was, down to the silence it skips. */
async function peeled(file: Blob): Promise<Blob> {
  let [from, to] = [0, file.size];
  const at = async (where: number, many: number) => (where < from || where + many > to ? null : view(file, where, many));
  for (;;) {
    const v = await at(from, 10);
    if (!v || text(v, 0, 3, 'latin1') !== 'ID3') break;
    from += 10 + synchsafe(v, 6) + (v.getUint8(5) & 0x10 ? 10 : 0);
  }
  for (;;) {
    const [old, ape, words] = await Promise.all([at(to - 128, 3), at(to - 32, 32), at(to - 15, 15)]);
    if (old && text(old, 0, 3, 'latin1') === 'TAG') to -= 128;
    // The size of this one leaves out its own beginning, if it has one.
    else if (ape && text(ape, 0, 8, 'latin1') === 'APETAGEX') to -= Math.max(32, ape.getUint32(12, true)) + (ape.getUint32(20, true) >>> 31 ? 32 : 0);
    else if (words && text(words, 6, 9, 'latin1') === 'LYRICS200') to -= 15 + (parseInt(text(words, 0, 6, 'latin1'), 10) || 0);
    else break;
  }
  return file.slice(Math.min(from, to), Math.max(from, to), KINDS.mp3.mime);
}

/** The same box again, for a copy without the notes, or for a part of it. */
export const SAME: Partial<Record<KindName, (large: boolean, place?: Place) => OutputFormat>> = { ...FORMATS, '3gp': FORMATS.mp4, m4a: FORMATS.mp4, aac: () => new AdtsOutputFormat() };

/** The same picture and the same sound, bit by bit, in a new box that says nothing. Null when it takes another program to do that. */
export async function clean(file: Blob, kind: KindName, report: (share: number) => void): Promise<Blob | null> {
  if (kind === 'mp3') return peeled(file);
  const format = SAME[kind];
  if (!format) return null;
  const input = openFilm(file);
  const out = await outlet(file.size);
  try {
    const it = await Conversion.init({ input, output: new Output({ format: format(out.large), target: out.target }), tracks: 'all', copy: { mode: 'forced', shiftTolerance: Infinity }, tags: () => ({ creationTime: null }), showWarnings: false });
    if (!it.isValid || it.discardedTracks.some(({ track }) => track.isVideoTrack() || track.isAudioTrack())) {
      out.drop();
      return null;
    }
    it.onProgress = (p) => report(p);
    await it.execute();
    return await out.blob(KINDS[kind].mime);
  } catch (e) {
    out.drop();
    throw e;
  } finally {
    input.dispose();
  }
}

/** How many bits every sample of a sound without loss has. */
async function bitsOf(track: InputAudioTrack): Promise<number> {
  const codec = await track.getCodec();
  const wide = /^pcm-[usf](\d+)/.exec(codec ?? '');
  if (wide) return Number(wide[1]);
  if (codec !== 'flac') return 16;
  const said = (await track.getDecoderConfig())?.description;
  if (!said) return 16;
  const b = ArrayBuffer.isView(said) ? new Uint8Array(said.buffer, said.byteOffset, said.byteLength) : new Uint8Array(said as ArrayBuffer);
  // "fLaC", four bytes about the block, and then ten more before the number, which is five bits long.
  const at = b[0] === 0x66 ? 8 : 0;
  return (((b[at + 12]! & 1) << 4) | (b[at + 13]! >> 4)) + 1;
}

/** Everything that decides about a conversion. With a `Target` that throws everything away it only finds out what would happen. */
async function prepare(input: Input, goal: Exclude<Goal, 'gif'>, how: How, most: number | undefined, target: Target, large: boolean): Promise<{ it: Conversion; copied: Set<InputTrack> }> {
  const onlySound = SOUNDS.includes(goal);
  const start = async (to: Target, copied: Set<InputTrack> | null) => {
    const video = async (t: InputVideoTrack): Promise<ConversionVideoOptions> => {
      if (onlySound) return { discard: true };
      if (!copied || copied.has(t)) return {};
      const [width, height] = shrink(await t.getDisplayWidth(), await t.getDisplayHeight(), how === 'smaller' ? most : undefined);
      return { codec: VIDEO[goal], width, height, fit: 'fill', quality: new Quality(how === 'smaller' ? 'medium' : 'very-high'), forceTranscode: true };
    };
    const audio = async (t: InputAudioTrack): Promise<ConversionAudioOptions> => {
      if (!copied || copied.has(t)) return {};
      const deep = (await bitsOf(t)) > 16;
      if (goal === 'wav') return { codec: deep ? 'pcm-s24' : 'pcm-s16', forceTranscode: true };
      if (goal === 'flac') return { codec: 'flac', sampleFormat: deep ? 's32' : 's16', forceTranscode: true };
      return { codec: AUDIO[goal], quality: new Quality(how === 'smaller' ? 'medium' : 'very-high'), forceTranscode: true };
    };
    return Conversion.init({
      input, output: new Output({ format: FORMATS[goal](large), target: to }), video, audio,
      copy: copied ? { shiftTolerance: Infinity } : { mode: 'forced', shiftTolerance: Infinity },
      // Everything it knows about itself, the day it was made included.
      tags: async (t) => ({ ...t, creationTime: (await input.getMetadataTags()).creationTime ?? null }),
      showWarnings: false,
    });
  };
  const copied = new Set<InputTrack>();
  if (how !== 'smaller') {
    const { utilizedTracks } = await start(new NullTarget(), null);
    for (const t of utilizedTracks) if (copies((await t.getCodec()) ?? '', goal, how)) copied.add(t);
  }
  if ((await input.getAudioTracks()).some((t) => !copied.has(t))) await helpers(AUDIO[goal]);
  return { it: await start(target, copied), copied };
}

/** What would happen on the way. */
export async function planFor(file: Blob, goal: Goal, how: How, most?: number): Promise<Plan> {
  const input = openFilm(file);
  try {
    const [video, sound] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
    const onlySound = SOUNDS.includes(goal);
    if (onlySound && !sound) return { possible: false, never: true, loses: ['There is no sound in it.'] };
    if (!onlySound && !video) return { possible: false, never: true, loses: ['There is no picture in it.'] };
    if (goal === 'gif') return (await video!.canDecode()) ? { possible: true, loses: [GIF] } : { possible: false, loses: [`Your browser cannot read ${codecName(await video!.getCodec())}.`] };
    const { it, copied } = await prepare(input, goal, how, most, new NullTarget(), false);
    const name = KINDS[goal].name;
    const loses: string[] = [];
    let note: string | undefined;
    for (const t of new Set(it.utilizedTracks)) {
      const codec = codecName(await t.getCodec());
      if (copied.has(t)) {
        if ((goal === 'mp4' || goal === 'mov') && !/^(avc|hevc|aac|mp3|prores|pcm.*)$/.test((await t.getCodec()) ?? '')) note = rarely(await t.getCodec(), goal);
        continue;
      }
      const why = how === 'smaller' ? 'gets saved again, a little less exactly.' : `has to be saved again, because ${how === 'anywhere' && !onlySound && FORMATS[goal](false).getSupportedCodecs().includes((await t.getCodec())!) ? `not everything can play ${codec}` : `${name} cannot hold ${codec}`}.`;
      if (t.isVideoTrack()) {
        loses.push(`The picture ${why}`);
        if (await t.hasHighDynamicRange()) loses.push('Its bright colours (HDR) turn into ordinary ones.');
      } else if (t.isAudioTrack()) {
        if (goal !== 'wav' && goal !== 'flac') loses.push(`The sound ${why}`);
        else if (!/^(pcm|flac)/.test((await t.getCodec()) ?? '')) note = `What ${codec} has left out before does not come back, though.`;
      }
    }
    for (const { track, reason } of it.discardedTracks) {
      if (reason === 'discarded_by_user') loses.push('Only the sound stays.');
      else if (track.isAudioTrack() && it.utilizedTracks.some((t) => t.isAudioTrack())) loses.push('Only the first sound track stays.');
      else if (!track.isVideoTrack() && !track.isAudioTrack()) loses.push('The subtitles stay behind.');
      else if (reason === 'undecodable_source_codec' || reason === 'unknown_source_codec') loses.push(`Your browser cannot read the ${track.isVideoTrack() ? 'picture' : 'sound'} (${codecName(await track.getCodec())}).`);
      else if (reason === 'no_encodable_target_codec') loses.push(`Your browser cannot write the ${track.isVideoTrack() ? 'picture' : 'sound'} for ${name}.`);
    }
    // What a telephone writes about itself only fits into the same kind of box.
    if (Object.keys((await input.getMetadataTags()).raw ?? {}).some((k) => /location|\u00a9xyz|\.(make|model)$/i.test(k)) && (await input.getFormat()).mimeType !== FORMATS[goal](false).mimeType) loses.push('Where it was filmed, and with what, stays behind.');
    // A film without its picture is no film.
    const lost = it.discardedTracks.some((d) => d.reason !== 'discarded_by_user' && d.reason !== 'max_track_count_of_type_reached' && d.reason !== 'max_track_count_reached' && (d.track.isVideoTrack() || d.track.isAudioTrack()));
    return { possible: it.isValid && !lost, loses: [...new Set(loses)], note };
  } finally {
    input.dispose();
  }
}

/** Where a finished film goes. Large ones go to a corner of the disk that belongs to this page, not into the memory. */
export async function outlet(size: number): Promise<{ target: Target; large: boolean; blob(mime: string): Promise<Blob>; drop(): void }> {
  if (size > 120e6 && navigator.storage?.getDirectory) {
    try {
      const all = await (await navigator.storage.getDirectory()).getDirectoryHandle('films', { create: true });
      // Whatever was left there on another day can go.
      const old = Date.now() - 86_400_000;
      for await (const name of (all as unknown as { keys(): AsyncIterable<string> }).keys()) if (Number(name.split('-')[0]) < old) await all.removeEntry(name).catch(() => {});
      const name = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const file = await all.getFileHandle(name, { create: true });
      const handle = await (file as unknown as { createSyncAccessHandle(): Promise<{ write(d: Uint8Array, o: { at: number }): number; flush(): void; close(): void }> }).createSyncAccessHandle();
      const target = new StreamTarget(new WritableStream<StreamTargetChunk>({ write: ({ data, position }) => void handle.write(data, { at: position }) }), { chunked: true });
      return {
        target, large: true,
        async blob(mime) {
          handle.flush();
          handle.close();
          return (await file.getFile()).slice(0, undefined, mime);
        },
        drop() {
          handle.close();
          void all.removeEntry(name).catch(() => {});
        },
      };
    } catch {
      // Private windows have no such corner.
    }
  }
  const target = new BufferTarget();
  return { target, large: false, blob: async (mime) => new Blob([target.buffer!], { type: mime }), drop() {} };
}

export async function make(file: Blob, goal: Goal, how: How, most: number | undefined, report: (share: number) => void): Promise<Blob> {
  if (goal === 'gif') return makeGif(file, most ?? 480, report);
  const input = openFilm(file);
  const out = await outlet(file.size);
  try {
    const { it } = await prepare(input, goal, how, most, out.target, out.large);
    if (!it.isValid) throw new Plainly('This browser cannot do that. Another format may work, or another browser.');
    it.onProgress = (p) => report(p);
    await it.execute();
    return await out.blob(goal === 'm4a' ? 'audio/mp4' : KINDS[goal].mime);
  } catch (e) {
    out.drop();
    throw e;
  } finally {
    input.dispose();
  }
}

/** A film out of pictures that move. */
export async function fromFrames({ width, height, frames }: Moving, goal: 'mp4' | 'webm', report: (share: number) => void): Promise<Blob> {
  // Films have even sizes. One row of pixels may have to go.
  const [w, h] = [Math.max(2, width & ~1), Math.max(2, height & ~1)];
  const canvas = new OffscreenCanvas(w, h);
  const g = canvas.getContext('2d')!;
  const target = new BufferTarget();
  const output = new Output({ format: FORMATS[goal](false), target });
  const source = new CanvasSource(canvas, { codec: VIDEO[goal]!, quality: new Quality('very-high') });
  output.addVideoTrack(source);
  await output.start();
  let [at, i] = [0, 0];
  for (const { data, seconds } of frames) {
    g.putImageData(new ImageData(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), width, height), 0, 0);
    await source.add(at, seconds);
    at += seconds;
    report(++i / frames.length);
  }
  await output.finalize();
  return new Blob([target.buffer!], { type: KINDS[goal].mime });
}

/** One of the first pictures of a film, no larger than it has to be. */
export async function poster(file: Blob): Promise<ImageBitmap | null> {
  const input = openFilm(file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return null;
    const [width, height] = shrink(await track.getDisplayWidth(), await track.getDisplayHeight(), 640);
    const from = await track.getFirstTimestamp();
    const it = await new CanvasSink(track, { width, height, fit: 'fill' }).getCanvas(from + Math.min(1, (await track.computeDuration()) / 10));
    return it && (it.canvas as OffscreenCanvas).transferToImageBitmap();
  } catch {
    return null;
  } finally {
    input.dispose();
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);

/** Twelve pictures a second, each with the 256 colours that suit it best. */
async function makeGif(file: Blob, most: number, report: (share: number) => void): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const input = openFilm(file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Plainly('There is no picture in it.');
    if (!(await track.canDecode())) throw new Plainly(`Your browser cannot read ${codecName(await track.getCodec())}.`);
    const [width, height] = shrink(await track.getDisplayWidth(), await track.getDisplayHeight(), most);
    const [from, to] = [await track.getFirstTimestamp(), await track.computeDuration()];
    const n = Math.max(1, Math.round((to - from) * 12));
    const sink = new CanvasSink(track, { width, height, fit: 'fill', poolSize: 1 });
    const gif = GIFEncoder();
    let i = 0;
    // Every colour of a few thousand pixels says enough about the rest.
    const few = new Uint32Array(Math.min(24_000, width * height));
    const skip = (width * height) / few.length;
    // A GIF counts in hundredths of a second, and twelve pictures do not fit into that. So some stay a little longer.
    const due = (k: number) => Math.round((k * 100) / 12);
    for await (const it of sink.canvasesAtTimestamps(Array.from({ length: n }, (_, k) => from + k / 12))) {
      if (it) {
        const { data } = (it.canvas as OffscreenCanvas).getContext('2d')!.getImageData(0, 0, width, height);
        const all = new Uint32Array(data.buffer);
        for (let k = 0; k < few.length; k++) few[k] = all[Math.floor(k * skip)]!;
        const colours = quantize(new Uint8Array(few.buffer), 256);
        // A fine pattern hides the steps between so few colours.
        for (let y = 0, k = 0; y < height; y++) for (let x = 0; x < width; x++, k += 4) {
          const push = BAYER[(y & 3) * 4 + (x & 3)]! * 9;
          data[k]! += push;
          data[k + 1]! += push;
          data[k + 2]! += push;
        }
        gif.writeFrame(applyPalette(data, colours), width, height, { palette: colours, delay: (due(i + 1) - due(i)) * 10 });
      }
      report(++i / n);
    }
    gif.finish();
    return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: 'image/gif' });
  } finally {
    input.dispose();
  }
}
