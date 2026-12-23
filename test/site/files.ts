import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny';
import sharp from 'sharp';

/** Files for the tools. Most are made right here out of numbers, so nobody has to be asked whether they may be used. */
export interface Given {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** The three that are too much work to make here: a film, one in an old format, and a photo the way iPhones save it. The README next to them says how they were made. */
export const kept = (name: 'film.mp4' | 'old.avi' | 'phone.heic'): Given => ({ name, mimeType: '', buffer: readFileSync(fileURLToPath(new URL(`../files/${name}`, import.meta.url))) });

export const text = (name: string, words: string): Given => ({ name, mimeType: 'text/plain', buffer: Buffer.from(words) });

/** A picture that looks different everywhere, with soft and with hard parts. */
export function painted(width: number, height: number, clear = false): sharp.Sharp {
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
export const picture = async (name: string, made: sharp.Sharp): Promise<Given> => {
  const end = name.split('.').pop()!;
  const kind = (end === 'jpg' ? 'jpeg' : end) as 'jpeg' | 'png' | 'webp' | 'gif' | 'tiff';
  const buffer = await made.toFormat(kind, kind === 'jpeg' ? { quality: 90 } : kind === 'webp' ? { lossless: true } : {}).toBuffer();
  return { name, mimeType: `image/${kind}`, buffer };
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

/** One note, or several after each other, as a WAV. */
export function tone(name: string, { hz = [440], seconds = 1, rate = 44_100, loud = 0.5 }: { hz?: number[]; seconds?: number; rate?: number; loud?: number } = {}): Given {
  const many = Math.round(rate * seconds);
  const data = Buffer.alloc(44 + many * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + many * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(many * 2, 40);
  let turn = 0;
  for (let i = 0; i < many; i++) {
    turn += (2 * Math.PI * hz[Math.floor((i / many) * hz.length)]!) / rate;
    data.writeInt16LE(Math.round(Math.sin(turn) * loud * 32_767), 44 + i * 2);
  }
  return { name, mimeType: 'audio/wav', buffer: data };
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
