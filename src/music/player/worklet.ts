import type { Side } from './groove.ts';
import { Needle } from './needle.ts';
import { Works, type Order, type State } from './works.ts';

/** The sound thread. Nothing that happens on the page can make the record stumble here. */

/** What the page can say to it. */
export type Word =
  | Order
  /** Goes on where the page has got to without it. */
  | { do: 'take over'; state: State; side: Side | null }
  /** This is going to be on the platter in a moment. */
  | { do: 'put'; side: Side | null; seed: number }
  | { do: 'feed'; track: number; block: number; rate: number; sound: Int16Array[] }
  | { do: 'forget'; track: number; block: number }
  | { do: 'dust'; dust: boolean }
  /** How often somebody wants to know what is going on, in seconds. */
  | { do: 'tell'; every: number };

/** What it says back: how everything is, when that was, and how loud the music has been on both sides since the last time. */
export interface Answer {
  state: State;
  time: number;
  loud: [number, number];
  /** How many words it has heard from the page until then. */
  words: number;
}

/* What there is in this thread and nowhere else. */
declare const sampleRate: number;
declare const currentTime: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, it: new () => AudioWorkletProcessor): void;

class Player extends AudioWorkletProcessor {
  private works = new Works();
  private needle = new Needle(sampleRate);
  private every = 0.016;
  /** Seconds since it has last said something, and what there was to hear since then. */
  private since = 0;
  private heard = [0, 0];
  private words = 0;

  constructor() {
    super();
    this.works.ready = (at) => this.needle.has(at);
    this.port.onmessage = ({ data }: MessageEvent<Word>) => this.hear(data);
  }

  private hear(word: Word): void {
    const { works, needle } = this;
    this.words++;
    switch (word.do) {
      case 'take over':
        works.side = word.side;
        Object.assign(works.state, word.state);
        break;
      case 'put':
        needle.put(word.side, word.seed);
        break;
      case 'feed':
        needle.feed(word.track, word.block, word.rate, word.sound);
        break;
      case 'forget':
        needle.forget(word.track, word.block);
        break;
      case 'dust':
        needle.dusty = word.dust;
        break;
      case 'tell':
        this.every = word.every;
        break;
      default:
        works.do(word);
    }
    // Whoever asked for something wants to see it happen.
    if (word.do !== 'feed' && word.do !== 'forget') this.since = Infinity;
  }

  process(_: Float32Array[][], [[left, right]]: [Float32Array[]]): boolean {
    if (!left || !right) return true;
    const { works, heard } = this;
    const long = left.length / sampleRate;
    const { at } = works.state;
    const before = works.rate;
    works.step(long);
    this.needle.play(left, right, at, before, works.rate, works.state.down);
    for (let i = 0; i < left.length; i++) {
      heard[0]! += left[i]! ** 2;
      heard[1]! += right[i]! ** 2;
    }
    if ((this.since += long) < this.every) return true;
    const many = Math.min(this.since, this.every) * sampleRate;
    this.port.postMessage({ state: works.state, time: currentTime + long, loud: [Math.sqrt(heard[0]! / many), Math.sqrt(heard[1]! / many)], words: this.words } satisfies Answer);
    this.since = heard[0] = heard[1] = 0;
    return true;
  }
}

registerProcessor('player', Player);
