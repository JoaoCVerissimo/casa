import { neighbours } from '../data/neighbours';
import { chance, letters, lock, unlock, type Keys } from '../mine/secret';
import { keysTo } from './code';
import { ask, No, whyOf } from './post';
import type { End } from './wire';

/**
 * A tube between two devices, for files. They go straight from one browser to the other, and nobody in between keeps
 * them, or could read them. The office only passes on two letters at the beginning, in which each of them says where it
 * can be found. Those are locked with the code as well, so whoever answers really has it.
 *
 * Whoever comes with the code begins, because only then are both of them there: a browser's way in from outside closes
 * again after half a minute if nobody comes.
 */

const FINDERS: RTCIceServer[] = neighbours.flatMap((n) => n.finds ?? []).map((urls) => ({ urls }));
/** Every browser takes pieces of this size, in bytes. */
const PIECE = 64 * 1024;
/** How much of a file to read at the same time. More than that, and a phone runs out of memory. */
const READ = 4 << 20;
/**
 * What may be on its way before the other one has said that it is there. Left alone, a browser sends more and more at
 * the beginning, until hundreds of packets get lost at once, and then hardly dares to send anything for half a minute.
 * From a Mac to Windows, in the same wireless network, 8 MB took more than twelve seconds. Like this, it is one.
 */
const AHEAD = 512 * 1024;
/** Received pieces get put together every so often. Then a browser can move them out of its memory. */
const HEAP = 32 << 20;
/** How long to look for a way to each other, in milliseconds. */
const LOOKS = 25_000;

export type Stage =
  /** Nobody has come with the code yet. */
  | 'waits'
  /** Both are there, and look for a way to each other. */
  | 'meets'
  | 'open'
  /** It was open, and one of them has gone. */
  | 'over'
  /** There is no way from one to the other. */
  | 'never'
  /** Nobody has come, or somebody else has. */
  | 'gone'
  | 'silent';

export interface Parcel {
  name: string;
  size: number;
  /** It comes from this side. */
  mine: boolean;
  /** How much of it has arrived. */
  got: number;
  /** All of it, once it is here. */
  blob?: Blob;
  done: boolean;
}
type Word = { file: { name: string; size: number; type: string } } | { upto: number } | { got: true };

const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));

export class Tube {
  stage: Stage;
  readonly parcels: Parcel[] = [];
  private ears = new Set<() => void>();
  private link: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private keys!: Keys;
  private shut = false;
  private queue: { file: File; parcel: Parcel }[] = [];
  private sending = false;
  /** Somebody waits until the other one says that all of it is there. */
  private thanks: (() => void) | null = null;
  private coming: { parcel: Parcel; type: string; heap: BlobPart[]; held: number; said: number } | null = null;
  /** What is on its way to the other one, and what waits until more of it has got there. */
  private going: { parcel: Parcel; more: (() => void) | null } | null = null;

  constructor(private code: string, private end: End) {
    this.stage = end === 'host' ? 'waits' : 'meets';
    addEventListener('pagehide', () => this.close());
  }

  hear(ear: () => void): void {
    this.ears.add(ear);
  }
  private tell(): void {
    for (const ear of this.ears) ear();
  }
  private turn(stage: Stage): void {
    if (this.stage === stage || this.shut) return;
    this.stage = stage;
    this.tell();
  }

  /** Whoever has made the code, and may use it. */
  async ring(proof: string): Promise<void> {
    this.keys = await keysTo(this.code);
    await ask({ do: 'ring', proof, id: this.keys.shown });
    void this.wait();
  }
  /** Waits for somebody with the code. */
  private async wait(): Promise<void> {
    const began = performance.now();
    let last = '';
    let met = 0;
    let tries = 0;
    while (!this.shut && this.stage !== 'open' && this.stage !== 'over') {
      try {
        const letter = await this.read('guest');
        tries = 0;
        if (letter && letter.n !== last) {
          last = letter.n;
          met = performance.now();
          this.turn('meets');
          const link = this.begin();
          link.ondatachannel = ({ channel }) => this.take(channel);
          await link.setRemoteDescription({ type: 'offer', sdp: letter.sdp });
          await link.setLocalDescription(await link.createAnswer());
          await this.write(link, letter.n);
        }
      } catch (e) {
        const why = whyOf(e);
        if (why === 'gone' && this.stage === 'waits') return this.turn('gone');
        if (++tries > 5) return this.turn('silent');
      }
      // It did not work out. Whoever has the code can try once more.
      if (this.stage === 'meets' && performance.now() - met > LOOKS) this.turn('waits');
      await pause(this.stage === 'meets' ? 1000 : performance.now() - began < 120_000 ? 1500 : 4000);
    }
  }

  /** Whoever comes with the code. */
  async come(): Promise<void> {
    try {
      this.keys = await keysTo(this.code);
      const link = this.begin();
      this.take(link.createDataChannel('files'));
      await link.setLocalDescription(await link.createOffer());
      const n = letters(chance(9));
      await this.write(link, n);
      const until = performance.now() + LOOKS;
      while (!this.shut && this.stage === 'meets' && performance.now() < until) {
        const letter = link.remoteDescription ? null : await this.read('host');
        if (letter?.n === n) await link.setRemoteDescription({ type: 'answer', sdp: letter.sdp });
        await pause(800);
      }
      if (this.stage === 'meets') this.turn('never');
    } catch (e) {
      const why = whyOf(e);
      this.turn(why === 'gone' || why === 'slow' ? 'gone' : e instanceof No ? 'silent' : 'never');
    }
  }

  private begin(): RTCPeerConnection {
    this.link?.close();
    const link = (this.link = new RTCPeerConnection({ iceServers: FINDERS }));
    link.onconnectionstatechange = () => {
      if (link !== this.link || link.connectionState !== 'failed') return;
      this.turn(this.stage === 'open' ? 'over' : this.end === 'guest' ? 'never' : 'waits');
    };
    return link;
  }
  /** Says where this side can be found, once it knows all the ways to it. */
  private async write(link: RTCPeerConnection, n: string): Promise<void> {
    const until = performance.now() + 2500;
    while (link.iceGatheringState !== 'complete' && performance.now() < until) await pause(50);
    await ask({ do: 'say', id: this.keys.shown, as: this.end, text: await lock(this.keys.key, { sdp: link.localDescription!.sdp, n }, `line ${this.end}`) });
  }
  private async read(from: End): Promise<{ sdp: string; n: string } | null> {
    const got = await ask({ do: 'hear', id: this.keys.shown, from });
    return 'text' in got && got.text ? ((await unlock(this.keys.key, got.text, `line ${from}`)) as { sdp: string; n: string }) : null;
  }

  private take(channel: RTCDataChannel): void {
    this.channel = channel;
    channel.binaryType = 'arraybuffer';
    const open = () => {
      this.turn('open');
      // Nobody else needs the code now.
      if (this.end === 'host') void ask({ do: 'away', id: this.keys.shown }).catch(() => {});
      void this.pump();
    };
    if (channel.readyState === 'open') open();
    else channel.onopen = open;
    channel.onclose = () => channel === this.channel && this.stage === 'open' && this.turn('over');
    channel.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => (typeof data === 'string' ? this.word(JSON.parse(data) as Word) : this.piece(data));
  }

  /* What comes in. */
  private word(word: Word): void {
    if ('got' in word) return this.thanks?.();
    if ('upto' in word) return this.there(Number(word.upto) || 0);
    const { name, size, type } = word.file;
    const parcel: Parcel = { name: String(name).slice(0, 200) || 'file', size: Math.max(0, Number(size) || 0), mine: false, got: 0, done: false };
    this.parcels.push(parcel);
    this.coming = { parcel, type: String(type), heap: [], held: 0, said: 0 };
    this.piece(new ArrayBuffer(0));
  }
  private piece(data: ArrayBuffer): void {
    const it = this.coming;
    if (!it) return;
    it.heap.push(data);
    it.held += data.byteLength;
    it.parcel.got += data.byteLength;
    const all = it.parcel.got >= it.parcel.size;
    if (all || it.held > HEAP) {
      it.heap = [new Blob(it.heap, { type: it.type })];
      it.held = 0;
    }
    if (all) {
      it.parcel.blob = it.heap[0] as Blob;
      it.parcel.done = true;
      this.coming = null;
      this.channel?.send(JSON.stringify({ got: true } satisfies Word));
    } else if (it.parcel.got - it.said >= AHEAD / 4) {
      it.said = it.parcel.got;
      this.channel?.send(JSON.stringify({ upto: it.said } satisfies Word));
    }
    this.tell();
  }

  /* And what goes out. */
  send(files: readonly File[]): void {
    for (const file of files) {
      const parcel: Parcel = { name: file.name, size: file.size, mine: true, got: 0, done: false };
      this.parcels.push(parcel);
      this.queue.push({ file, parcel });
    }
    this.tell();
    void this.pump();
  }
  private async pump(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    try {
      for (let next; this.stage === 'open' && (next = this.queue.shift()); ) await this.post(next.file, next.parcel);
    } catch (e) {
      // The other one has gone in the middle of it, or the file has.
      if (this.stage === 'open') console.error(e);
      this.close('over');
    }
    this.sending = false;
  }
  private async post(file: File, parcel: Parcel): Promise<void> {
    const channel = this.channel!;
    const thanks = new Promise<void>((go) => (this.thanks = go));
    this.going = { parcel, more: null };
    channel.send(JSON.stringify({ file: { name: file.name, size: file.size, type: file.type } } satisfies Word));
    for (let at = 0; at < file.size; at += READ) {
      const part = await file.slice(at, at + READ).arrayBuffer();
      for (let i = 0; i < part.byteLength; i += PIECE) {
        while (at + i - parcel.got >= AHEAD) await this.room(channel);
        channel.send(part.slice(i, i + PIECE));
      }
    }
    await thanks;
    parcel.got = file.size;
    parcel.done = true;
    this.tell();
  }
  /** The other one says how much of it has arrived. */
  private there(upto: number): void {
    if (!this.going) return;
    const { parcel, more } = this.going;
    parcel.got = Math.min(parcel.size, Math.max(parcel.got, upto));
    more?.();
    this.tell();
  }
  /** Waits until more of it has arrived, or all of it is over. */
  private room(channel: RTCDataChannel): Promise<void> {
    return new Promise((go, no) => {
      const gone = () => no(new Error('The other one has gone.'));
      channel.addEventListener('close', gone, { once: true });
      this.going!.more = () => {
        channel.removeEventListener('close', gone);
        go();
      };
    });
  }

  close(stage: Stage = 'over'): void {
    if (this.shut) return;
    if (this.end === 'host' && (this.stage === 'waits' || this.stage === 'meets') && this.keys) void ask({ do: 'away', id: this.keys.shown }).catch(() => {});
    this.turn(stage);
    this.shut = true;
    this.link?.close();
  }
}
