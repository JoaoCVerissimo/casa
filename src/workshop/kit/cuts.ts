import {
  AudioSampleSink, BufferTarget, canEncodeVideo, CanvasSink, Conversion, EncodedPacketSink, NullTarget, Output, Quality,
  type Input, type Target, type VideoCodec,
} from 'mediabunny';
import { chaptersIn } from '../../lib/chaptered';
import { shrink } from './film';
import { counted } from './flac';
import { openFilm, outlet, SAME, VIDEO, zero, type Place } from './films';
import { KINDS, type KindName } from './kind';
import { boxed } from './labels';

/**
 * A part of a film or a sound, without saving any of it again: the same bits, only fewer of them.
 *
 * Most pictures in a film only say what is different from the one before. Every few seconds there is a whole one, and
 * without saving anything again a film can only begin there. Sounds have no such thing: their pieces are a few
 * hundredths of a second long, and nearly all of them can stand on their own.
 *
 * All moments in here count from the beginning of the film, whatever its own clock says.
 */

/** What is known about a cut before anybody makes it. */
export interface Terms {
  /** What stays behind, wherever it gets cut. */
  loses: string[];
  /** Whether this browser could save the picture again, for a film that has to begin at one very moment. */
  again: boolean;
}

/** The codec to save a picture with again: the same one if there is somebody who can write it. */
async function writes(input: Input, kind: KindName): Promise<VideoCodec | null> {
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) return null;
  const size = { width: await track.getDisplayWidth(), height: await track.getDisplayHeight() };
  const all = [await track.getCodec(), VIDEO[kind as keyof typeof VIDEO] ?? 'avc'] as const;
  for (const codec of all) if (codec && SAME[kind]!(false).getSupportedCodecs().includes(codec) && (await canEncodeVideo(codec, size))) return codec;
  return null;
}

/** Where everything finds room that is written in this one: telephones have long names for it, and older ones a box of their own. */
async function room(input: Input): Promise<Place> {
  const { raw = {}, images } = await input.getMetadataTags();
  const names = Object.keys(raw);
  if (names.some((name) => name.length > 4)) return 'mdta';
  return !images?.length && names.some((name) => name === 'loci' || name === '\u00a9xyz') ? 'udta' : 'auto';
}

const begin = async (input: Input, kind: KindName, { target, large }: { target: Target; large: boolean }, [start, end]: readonly [number, number], again: VideoCodec | null) => {
  const [picture, sound] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()];
  // For the sake of whoever plays it, the library reaches back for up to 0.4 seconds more of the sound. Only some boxes
  // can say that this is not to be heard. In the others, the picture would come in late.
  const tight = SAME[kind]!(false).negativeTimestampSupport !== 'full' && !!(await sound?.getPreRollDuration());
  // Pictures are not stored in the order they are shown in. With nothing to spare, the last few would be missing.
  const spare = tight && picture && !again ? 3 * ((await new EncodedPacketSink(picture).getPacket(end, { metadataOnly: true }))?.duration ?? 0) : 0;
  return Conversion.init({
    input, output: new Output({ format: SAME[kind]!(large, await room(input)), target }), tracks: 'all', trim: { start, end: end + spare },
    video: again ? { codec: again, quality: new Quality('very-high'), forceTranscode: true } : {},
    copy: { mode: again ? undefined : 'forced', shiftTolerance: Infinity, boundaryPolicy: tight ? 'shrink' : 'expand' },
    // It is still the same film, from the same day.
    tags: async (t) => ({ ...t, creationTime: (await input.getMetadataTags()).creationTime ?? null }),
    showWarnings: false,
  });
};

/** What a film no longer says afterwards. Instead of guessing, this cuts off a tenth of a second and has a look. */
async function forgets(file: Blob, input: Input, kind: KindName): Promise<string[]> {
  const { labels, beside } = await boxed(file);
  // A list of chapters is a track of words as well, and somebody else asks about that.
  const loses = beside.some(({ id }) => !/^(text|sbtl|tx3g|wvtt|stpp)$/.test(id)) ? ['What the camera wrote down along the way stays behind.'] : [];
  // Whoever has saved a file last writes that into it. And when it was made is in there twice.
  const left = labels.filter((l) => l.value && !/^(\u00a9too|\u00a9swr|encoder|creation_time)$/.test(l.name));
  if (!left.length) return loses;
  const target = new BufferTarget();
  const first = await zero(input);
  const it = await begin(input, kind, { target, large: false }, [first, first + 0.1], null);
  await it.execute();
  const after = new Set((await boxed(new Blob([target.buffer!]))).labels.map((l) => l.value));
  const gone = left.filter((l) => !after.has(l.value));
  if (gone.some((l) => /location|loci|\u00a9xyz/i.test(l.name))) loses.push('Where it was filmed stays behind.');
  const others = [...new Set(gone.filter((l) => !/location|loci|\u00a9xyz/i.test(l.name)).map((l) => l.name.split('.').pop()!))];
  if (others.length) loses.push(`Some of what is written in it stays behind: ${others.slice(0, 4).join(', ')}${others.length > 4 ? ' and more' : ''}.`);
  return loses;
}

/** What to expect from cutting this file. Null when it takes another program to do that. */
export async function terms(file: Blob, kind: KindName, seconds: number): Promise<Terms | null> {
  if (!SAME[kind]) return null;
  const input = openFilm(file);
  try {
    const it = await begin(input, kind, { target: new NullTarget(), large: false }, [await zero(input), (await zero(input)) + seconds], null);
    const lost = it.discardedTracks.map(({ track }) => track);
    if (!it.isValid || lost.some((t) => t.isVideoTrack() || t.isAudioTrack())) return null;
    const tags = await input.getMetadataTags();
    const loses: string[] = [];
    if (lost.length) loses.push('The subtitles stay behind.');
    if (/mp4|quicktime/.test((await input.getFormat()).mimeType)) loses.push(...(await forgets(file, input, kind)));
    if ((await chaptersIn(file, tags, seconds)).length) loses.push('The list of chapters stays behind.');
    return { loses, again: (await writes(input, kind)) !== null };
  } finally {
    input.dispose();
  }
}

/** Where the picture really begins, if it should begin `at` some moment and nothing gets saved again. */
export async function begins(file: Blob, at: number): Promise<number> {
  const input = openFilm(file);
  try {
    const [track, first] = [await input.getPrimaryVideoTrack(), await zero(input)];
    const whole = track && (await new EncodedPacketSink(track).getKeyPacket(first + at, { verifyKeyPackets: true }));
    return whole ? Math.max(0, Math.min(at, whole.timestamp - first)) : at;
  } finally {
    input.dispose();
  }
}

/** The part between two moments. With `again`, only the picture gets saved again, and begins exactly there. */
export async function cut(file: Blob, kind: KindName, part: readonly [from: number, to: number], again: boolean, report: (share: number) => void): Promise<Blob | null> {
  if (!SAME[kind]) return null;
  // The sound has to begin with the picture, not only where somebody has asked for it.
  const from = again ? part[0] : await begins(file, part[0]);
  const input = openFilm(file);
  const out = await outlet(file.size);
  try {
    const first = await zero(input);
    const it = await begin(input, kind, out, [first + from, first + part[1]], again ? await writes(input, kind) : null);
    if (!it.isValid || it.discardedTracks.some(({ track }) => track.isVideoTrack() || track.isAudioTrack())) {
      out.drop();
      return null;
    }
    it.onProgress = report;
    await it.execute();
    const made = await out.blob(KINDS[kind].mime);
    return kind === 'flac' ? await counted(made) : made;
  } catch (e) {
    out.drop();
    throw e;
  } finally {
    input.dispose();
  }
}

/** What a film shows at some moment. `about` takes the next best whole picture instead, which is much quicker. */
export async function still(file: Blob, at: number, most: number, about = false): Promise<ImageBitmap | null> {
  const input = openFilm(file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return null;
    const [width, height] = shrink(await track.getDisplayWidth(), await track.getDisplayHeight(), most);
    const due = (await zero(input)) + at;
    const whole = about ? await new EncodedPacketSink(track).getKeyPacket(due, { metadataOnly: true }) : null;
    const it = await new CanvasSink(track, { width, height, fit: 'fill' }).getCanvas(Math.max(whole?.timestamp ?? due, await track.getFirstTimestamp()));
    return it && (it.canvas as OffscreenCanvas).transferToImageBitmap();
  } catch {
    return null;
  } finally {
    input.dispose();
  }
}

/** How loud a sound is, from its beginning to its end, in so many steps from 0 to 1. Null when this browser cannot hear it. */
export async function wave(file: Blob, many: number): Promise<Float32Array | null> {
  const input = openFilm(file);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || !(await track.canDecode())) return null;
    const [first, last] = [await track.getFirstTimestamp(), await track.computeDuration()];
    // Three short looks at every step are enough, however long it is.
    const looks = many * 3;
    const out = new Float32Array(many);
    let i = 0;
    for await (const it of new AudioSampleSink(track).samplesAtTimestamps(Array.from({ length: looks }, (_, k) => first + ((k + 0.5) / looks) * (last - first)))) {
      const step = Math.floor(i++ / 3);
      if (!it) continue;
      const data = new Float32Array(it.allocationSize({ planeIndex: 0, format: 'f32-planar' }) / 4);
      it.copyTo(data, { planeIndex: 0, format: 'f32-planar' });
      it.close();
      for (const v of data) out[step] = Math.max(out[step]!, Math.abs(v));
    }
    const top = Math.max(...out, 1e-3);
    return out.map((v) => v / top);
  } catch {
    return null;
  } finally {
    input.dispose();
  }
}
