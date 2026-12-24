import type { AudioSampleSink, Input } from 'mediabunny';
import type { Side } from './groove.ts';
import { BLOCK } from './needle.ts';

/**
 * Fetches the music of one side, a piece at a time: what the needle is about to come to, and a little of
 * where it has just been, in case somebody turns the record back. An hour of music takes no more room than a minute.
 */

/** Seconds that should be there before the needle, and after it, and how long nobody throws them away. */
const [AHEAD, BEHIND, KEEP] = [40, 4, 24];
/** How long to wait before asking again for something that did not arrive, in seconds. After the last one it is given up. */
const AGAIN = [0.5, 1, 2, 4];
/** Only when there is less than that left, a lost connection is a problem. Until then there is a pause between two tries. */
const [CLOSE, PAUSE] = [1.5, 2];

/** Where to find the sound of one piece: somewhere on the site, or a file somebody has picked. */
export type Sound = string | Blob;

interface Reel {
  rate: number;
  /** Gives all the pieces from `block` on, one after the other, until nobody wants any more. If that was the end of the file, it says which one was the last. */
  read(block: number, take: (block: number, sound: Int16Array[]) => boolean): Promise<number | undefined>;
  close(): void;
}

const whole = (x: number) => Math.max(-32768, Math.min(32767, Math.round(x * 32767)));

/** Decodes a piece at a time. Every new browser can do that. */
async function piecewise(sound: Sound): Promise<Reel | null> {
  if (typeof AudioDecoder === 'undefined') return null;
  const m = await import('mediabunny');
  const input: Input = new m.Input({ source: typeof sound === 'string' ? new m.UrlSource(sound, { getRetryDelay: (tries) => AGAIN[tries - 1] ?? null }) : new m.BlobSource(sound), formats: m.ALL_FORMATS });
  const track = await input.getPrimaryAudioTrack().catch(() => null);
  if (!track || !(await track.canDecode())) {
    input.dispose();
    return null;
  }
  const sink: AudioSampleSink = new m.AudioSampleSink(track);
  // Some browsers promise more than they can do, like Safari with a FLAC. So everybody has to show it once.
  const shown = await track.getFirstTimestamp().then((t) => sink.getSample(t)).then((some) => (some?.close(), !!some), () => false);
  if (!shown) {
    input.dispose();
    return null;
  }
  const [rate, all] = await Promise.all([track.getSampleRate(), track.getNumberOfChannels()]);
  const ears = Math.min(2, all);
  return {
    rate,
    close: () => input.dispose(),
    async read(block, take) {
      const fresh = () => Array.from({ length: ears }, () => new Int16Array(BLOCK));
      let now = fresh();
      let plane = new Float32Array(0);
      // An mp3 borrows from what came right before, so it begins a little earlier, and leaves that out again.
      for await (const some of sink.samples(Math.max(0, (block * BLOCK) / rate - 0.15))) {
        const many = some.numberOfFrames;
        if (plane.length < many) plane = new Float32Array(many);
        // Where it belongs. What no longer fits is the beginning of the next piece.
        const at = Math.round(some.timestamp * rate) - block * BLOCK;
        const full = at + many >= BLOCK;
        const next = full ? fresh() : now;
        for (let ear = 0; ear < ears; ear++) {
          some.copyTo(plane.subarray(0, many), { planeIndex: ear, format: 'f32-planar' });
          for (let i = Math.max(0, -at); i < many; i++) {
            const to = at + i;
            if (to < BLOCK) now[ear]![to] = whole(plane[i]!);
            else next[ear]![to - BLOCK] = whole(plane[i]!);
          }
        }
        some.close();
        if (full && !take(block++, now)) return undefined;
        now = next;
      }
      take(block, now);
      return block;
    },
  };
}

/** Decodes all of it at once, for browsers that know no other way. */
async function atOnce(sound: Sound): Promise<Reel> {
  const data = await (typeof sound === 'string' ? (await fetch(sound)).arrayBuffer() : sound.arrayBuffer());
  const all = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(data);
  const ears = Array.from({ length: Math.min(2, all.numberOfChannels) }, (_, i) => all.getChannelData(i));
  return {
    rate: all.sampleRate,
    close: () => undefined,
    async read(block, take) {
      for (; block * BLOCK < all.length; block++) {
        const from = block * BLOCK;
        if (!take(block, ears.map((ear) => Int16Array.from({ length: BLOCK }, (_, i) => whole(ear[from + i] ?? 0))))) return undefined;
        await new Promise((done) => setTimeout(done));
      }
      return Math.max(0, block - 1);
    },
  };
}

interface Piece {
  track: number;
  block: number;
  /** Where it is on the side, in seconds. */
  from: number;
  to: number;
}

export class Tape {
  private reels = new Map<number, Promise<Reel>>();
  /** How many samples a second there are in each piece of music, as soon as anybody knows. */
  private rates: (number | undefined)[];
  /** The last piece there is of each. A file can be shorter than somebody said. */
  private lasts: (number | undefined)[] = [];
  private here = new Map<string, Piece>();
  private at = 0;
  private ahead = AHEAD;
  private busy = false;
  private over = false;
  /** Before that, nobody tries again. */
  private later = 0;

  constructor(
    private side: Side,
    private sounds: readonly Sound[],
    /** Where the music goes, and what is no longer needed there. */
    private feed: (track: number, block: number, rate: number, sound: Int16Array[]) => void,
    private forget: (track: number, block: number) => void,
    private sorry: (why: unknown) => void,
  ) {
    this.rates = sounds.map(() => undefined);
  }

  /** The needle is there, or is going to be. */
  follow(at: number, ahead = AHEAD): void {
    this.at = at;
    this.ahead = ahead;
    if (!this.busy && !this.over && performance.now() >= this.later) void this.run();
  }

  close(): void {
    this.over = true;
    for (const reel of this.reels.values()) void reel.then((r) => r.close(), () => undefined);
  }

  private async run(): Promise<void> {
    this.busy = true;
    try {
      for (let next = this.missing(); next && !this.over; next = this.missing()) await this.read(next.track);
    } catch (why) {
      // Whatever has failed once is opened again the next time.
      for (const reel of this.reels.values()) void reel.then((r) => r.close(), () => undefined);
      this.reels.clear();
      this.later = performance.now() + PAUSE * 1000;
      // As long as the needle has something in front of it, there is time for another try.
      const next = this.missing();
      if (!this.over && next && next.to > this.at && next.from < this.at + CLOSE) this.sorry(why);
    } finally {
      this.busy = false;
    }
  }

  private open(track: number): Promise<Reel> {
    let reel = this.reels.get(track);
    if (!reel) {
      const sound = this.sounds[track]!;
      reel = piecewise(sound).then((it) => it ?? atOnce(sound));
      this.reels.set(track, reel);
      // Whoever has lost the connection may try again.
      reel.then((it) => (this.rates[track] = it.rate), () => this.reels.delete(track));
    }
    return reel;
  }

  private pieceOf(track: number, block: number): Piece {
    const { from, to } = this.side.tracks[track]!;
    // Before the file is open, nobody knows how long a piece is. The first one is always the right one to ask for.
    const long = BLOCK / (this.rates[track] ?? 44100);
    return { track, block, from: from + block * long, to: Math.min(to, from + (block + 1) * long) };
  }

  private wants = ({ from, to }: Piece): boolean => to > this.at - BEHIND && from < this.at + this.ahead;

  /** The next piece somebody should get: first what the needle comes to, and then what is behind it. */
  private missing(): Piece | null {
    const { tracks } = this.side;
    let behind: Piece | null = null;
    for (let track = 0; track < tracks.length; track++) {
      const { from, to } = tracks[track]!;
      if (to < this.at - BEHIND || from > this.at + this.ahead) continue;
      for (let block = 0; ; block++) {
        const piece = this.pieceOf(track, block);
        if (piece.from >= to || piece.from > this.at + this.ahead) break;
        if (!this.wants(piece) || this.here.has(`${track} ${block}`)) continue;
        if (piece.to > this.at) return piece;
        behind = piece;
      }
    }
    return behind;
  }

  private async read(track: number): Promise<void> {
    const reel = await this.open(track);
    // Now that it is open, it may turn out to be another piece.
    const piece = this.missing();
    if (piece?.track !== track || this.over) return;
    const take = (k: number, sound: Int16Array[]) => {
      if (this.over) return false;
      this.here.set(`${track} ${k}`, this.pieceOf(track, k));
      this.feed(track, k, reel.rate, sound);
      this.tidy();
      const next = this.missing();
      return next?.track === track && next.block === k + 1;
    };
    // The record says there is more, but the file is over. Then the rest of it is quiet.
    if (piece.block > (this.lasts[track] ?? Infinity)) take(piece.block, [new Int16Array(BLOCK)]);
    else this.lasts[track] = (await reel.read(piece.block, take)) ?? this.lasts[track];
  }

  /** Nobody keeps what is far away from the needle. */
  private tidy(): void {
    for (const [name, { track, block, from, to }] of this.here) {
      if (to > this.at - KEEP && from < this.at + AHEAD + KEEP) continue;
      this.here.delete(name);
      this.forget(track, block);
    }
  }
}
