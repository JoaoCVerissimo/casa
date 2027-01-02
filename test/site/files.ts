import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALL_FORMATS, BufferSource, EncodedPacketSink, Input } from 'mediabunny';
import sharp, { type Sharp } from 'sharp';

/** Files for the tools. Most are made right here out of numbers, so nobody has to be asked whether they may be used. */
export interface Given {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** The three that are too much work to make here: a film, one in an old format, and a photo the way iPhones save it. The README next to them says how they were made. */
export const kept = (name: 'film.mp4' | 'phone.mov' | 'old.avi' | 'old.wmv' | 'phone.heic' | 'chapters.m4b' | 'six.mp4' | 'six.wmv' | 'alpha.pdf' | 'beta.pdf' | 'locked.pdf' | 'tulips.pdf'): Given => ({ name, mimeType: '', buffer: readFileSync(fileURLToPath(new URL(`../files/${name}`, import.meta.url))) });

export const text = (name: string, words: string): Given => ({ name, mimeType: 'text/plain', buffer: Buffer.from(words) });

/** A picture that looks different everywhere, with soft and with hard parts. */
export function painted(width: number, height: number, clear = false): Sharp {
  const channels = clear ? 4 : 3;
  const all = Buffer.alloc(width * height * channels);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sun = Math.hypot(x - width * 0.7, y - height * 0.3) < height * 0.2;
      all[i++] = sun ? 250 : 60 + (x / width) * 140;
      all[i++] = sun ? 200 - y / 4 : 90 + (y / height) * 120;
      all[i++] = sun ? 70 : 128 + Math.round(60 * Math.sin(x / 9) * Math.cos(y / 7));
      // See-through on the left.
      if (clear) all[i++] = x < width / 4 ? 0 : 255;
    }
  return sharp(all, { raw: { width, height, channels } });
}
export const picture = async (name: string, made: Sharp): Promise<Given> => {
  const end = name.split('.').pop()!;
  const kind = (end === 'jpg' ? 'jpeg' : end) as 'jpeg' | 'png' | 'webp' | 'gif' | 'tiff';
  const buffer = await made.toFormat(kind, kind === 'jpeg' ? { quality: 90 } : kind === 'webp' ? { lossless: true } : {}).toBuffer();
  return { name, mimeType: `image/${kind}`, buffer };
};

/** A scan with 16 bits for every colour, in which nearly every number is there only once. */
export function deep(width: number, height: number): Sharp {
  return sharp(Uint16Array.from({ length: width * height * 3 }, (_, i) => (i * 40_503) & 0xffff), { raw: { width, height, channels: 3 } }).toColourspace('rgb16');
}
/** How many different numbers there are in a picture, if it may have 16 bits. */
export const shades = async (file: Buffer): Promise<number> => {
  const b = new Uint8Array(await sharp(file).toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer());
  return new Set(new Uint16Array(b.buffer)).size;
};

/** The numbers a picture is made of. */
export const pixels = (file: Buffer): Promise<Buffer> => sharp(file).removeAlpha().raw().toBuffer();
export const looks = async (file: Buffer) => {
  const { width, height, format, pages = 1, hasAlpha, exif, xmp } = await sharp(file, { animated: true }).metadata();
  return { width, height: height / pages, format: String(format), pages, hasAlpha, exif: !!exif, xmp: !!xmp };
};
/** How far apart two pictures are, at the worst place and on average. */
export async function apart(a: Buffer, b: Buffer): Promise<{ worst: number; mean: number }> {
  const [p, q] = await Promise.all([pixels(a), pixels(b)]);
  if (p.length !== q.length) throw new Error(`They are not as large as each other: ${p.length} and ${q.length}`);
  let [worst, sum] = [0, 0];
  for (let i = 0; i < p.length; i++) {
    const d = Math.abs(p[i]! - q[i]!);
    if (d > worst) worst = d;
    sum += d;
  }
  return { worst, mean: sum / p.length };
}

/** What a piece of music can say about itself: its title, who plays it, what it is from, which one it is there, and from when. */
type Tags = Partial<Record<'INAM' | 'IART' | 'IPRD' | 'ITRK' | 'ICRD', string>>;
interface Tone {
  hz?: number[];
  seconds?: number;
  rate?: number;
  loud?: number;
  tags?: Tags;
}
/** One note, or several after each other, as a WAV. */
export function tone(name: string, { hz = [440], seconds = 1, rate = 44_100, loud = 0.5, tags = {} }: Tone = {}): Given {
  const chunk = (id: string, ...parts: (Buffer | string)[]) => {
    const data = Buffer.concat(parts.map((p) => Buffer.from(p as string)));
    const head = Buffer.alloc(8);
    head.write(id, 0);
    head.writeUInt32LE(data.length, 4);
    // Everything begins at an even place.
    return Buffer.concat([head, data, Buffer.alloc(data.length % 2)]);
  };
  const format = Buffer.alloc(16);
  // Plain numbers, one channel, 16 bits.
  format.writeUInt16LE(1, 0);
  format.writeUInt16LE(1, 2);
  format.writeUInt32LE(rate, 4);
  format.writeUInt32LE(rate * 2, 8);
  format.writeUInt16LE(2, 12);
  format.writeUInt16LE(16, 14);
  const many = Math.round(rate * seconds);
  const wave = Buffer.alloc(many * 2);
  let turn = 0;
  for (let i = 0; i < many; i++) {
    turn += (2 * Math.PI * hz[Math.floor((i / many) * hz.length)]!) / rate;
    wave.writeInt16LE(Math.round(Math.sin(turn) * loud * 32_767), i * 2);
  }
  const says = Object.entries(tags).map(([id, words]) => chunk(id, `${words}\0`));
  const buffer = chunk('RIFF', 'WAVE', chunk('fmt ', format), ...(says.length ? [chunk('LIST', 'INFO', ...says)] : []), chunk('data', wave));
  return { name, mimeType: 'audio/wav', buffer };
}

/** What a film or a sound is made of. */
export async function film(file: Buffer) {
  const input = new Input({ source: new BufferSource(new Uint8Array(file)), formats: ALL_FORMATS });
  const [video, audio, format] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack(), await input.getFormat()];
  return {
    format: format.name,
    seconds: await input.computeDuration(),
    video: video && { codec: await video.getCodec(), width: await video.getDisplayWidth(), height: await video.getDisplayHeight() },
    audio: audio && { codec: await audio.getCodec(), rate: await audio.getSampleRate() },
  };
}

/** Every single piece that the picture or the sound of a film is made of, and when it is due. */
export async function pieces(file: Buffer, sort: 'video' | 'audio'): Promise<{ at: number; data: Buffer }[]> {
  const input = new Input({ source: new BufferSource(new Uint8Array(file)), formats: ALL_FORMATS });
  const track = sort === 'video' ? await input.getPrimaryVideoTrack() : await input.getPrimaryAudioTrack();
  const all: { at: number; data: Buffer }[] = [];
  for await (const it of new EncodedPacketSink(track!).packets()) all.push({ at: it.timestamp, data: Buffer.from(it.data) });
  return all;
}

/** Everything it says on every page of a PDF, one piece after the other. */
export async function said(file: Buffer, password?: string): Promise<string[][]> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await getDocument({ data: new Uint8Array(file), password, verbosity: 0 }).promise;
  const all: string[][] = [];
  for (let n = 1; n <= doc.numPages; n++) all.push((await (await doc.getPage(n)).getTextContent()).items.flatMap((it) => ('str' in it && it.str ? [it.str] : [])));
  await doc.loadingTask.destroy();
  return all;
}
/** What it says at the top of every page. */
export const tops = async (file: Buffer, password?: string): Promise<string[]> => (await said(file, password)).map(([first]) => first ?? '');
