import { EncodedPacketSink } from 'mediabunny';
import { openFilm } from './films';

/** A sum to notice mistakes with, over some bytes. FLAC has a short one for the beginning of a frame and a long one for all of it. */
function sum(data: Uint8Array, wide: 8 | 16, by: number): number {
  const [top, all] = [1 << (wide - 1), (1 << wide) - 1];
  let it = 0;
  for (const byte of data) {
    it ^= byte << (wide - 8);
    for (let i = 0; i < 8; i++) it = (it & top ? (it << 1) ^ by : it << 1) & all;
  }
  return it;
}

/** A number the way FLAC writes it down: like a letter in UTF-8, only that it can be longer. */
export function lettered(n: number): number[] {
  if (n < 0x80) return [n];
  const rest: number[] = [];
  let first = 0x3f;
  for (; n > first; n = Math.floor(n / 64), first >>= 1) rest.unshift(0x80 | (n % 64));
  return [(~(first * 2 + 1) & 0xff) | n, ...rest];
}

/** Gives a frame another number. What there is to hear stays the way it is. */
export function renumbered(frame: Uint8Array, n: number): Uint8Array<ArrayBuffer> {
  const old = Math.max(1, Math.clz32(~(frame[4]! << 24)));
  const [size, rate] = [frame[2]! >> 4, frame[2]! & 15];
  // How long and how fast it is may follow, if it is something unusual.
  const more = (size === 6 ? 1 : size === 7 ? 2 : 0) + (rate === 12 ? 1 : rate === 13 || rate === 14 ? 2 : 0);
  const head = Uint8Array.from([...frame.subarray(0, 4), ...lettered(n), ...frame.subarray(4 + old, 4 + old + more)]);
  const body = frame.subarray(5 + old + more, -2);
  const made = new Uint8Array(head.length + body.length + 3);
  made.set(head);
  made[head.length] = sum(head, 8, 0x07);
  made.set(body, head.length + 1);
  new DataView(made.buffer).setUint16(made.length - 2, sum(made.subarray(0, -2), 16, 0x8005));
  return made;
}

/**
 * Every piece of a FLAC says how many there are before it. In one that was cut out of something longer that is wrong,
 * and whoever wants to hear the middle of it ends up somewhere else. So this counts them again.
 */
export async function counted(file: Blob): Promise<Blob> {
  const input = openFilm(file);
  try {
    const track = await input.getPrimaryAudioTrack();
    const sink = new EncodedPacketSink(track!);
    const rate = await track!.getSampleRate();
    const frames: Uint8Array<ArrayBuffer>[] = [];
    let [bytes, heard] = [0, 0];
    for await (const { data, duration } of sink.packets()) {
      bytes += data.length;
      // Some count in frames, and some in samples.
      frames.push(renumbered(data, data[1]! & 1 ? heard : frames.length));
      heard += Math.round(duration * rate);
    }
    const head = new Uint8Array(await file.slice(0, file.size - bytes).arrayBuffer());
    // Their sizes are a little different now, and the beginning may leave out what it knows about that.
    head.fill(0, 12, 18);
    return new Blob([head, ...frames], { type: file.type });
  } finally {
    input.dispose();
  }
}
