import { Text, type Answers } from './kit';

/**
 * A made-up YouTube. It does what the real one does, as far as the house can tell: how long everything takes, what it
 * says and in which order was measured with the real one. Nothing in here ever asks for that.
 */

/** A film nobody has ever made. */
export interface Reel {
  title: string;
  by: string;
  seconds: number;
  /** It goes on and on. */
  live?: boolean;
  /** The number of what is wrong with it. */
  wrong?: number;
}

/** What a test can do that somebody else would do with a mouse, in YouTube's own player. */
export interface Tube {
  press(): void;
  stop(): void;
  to(second: number): void;
  next(): void;
  /** Picks another film, one of those that YouTube shows next to it. */
  pick(id: string): void;
  /** What is on, or nothing if there is no player on the page. */
  readonly now: { id: string; at: number; state: number; rate: number; volume: number } | null;
  /** Everything it was asked to do, in the order it was asked. */
  asked: string[];
}

/** This runs in the page. */
function player(reels: Record<string, Reel>, lists: Record<string, string[]>, shy: boolean): void {
  type Hear = Record<string, ((e: { data: number }) => void) | undefined>;
  const [NEW, OVER, GOES, STANDS, WAITS, READY] = [-1, 0, 1, 2, 3, 5];
  let it: Player | null = null;
  const asked: string[] = [];

  class Player {
    state = NEW;
    id: string;
    list: string[] | null;
    rate = 1;
    volume = 100;
    /** Nobody has pressed anything in here yet. */
    shy = shy;
    private listed: string;
    private from: number;
    private since = 0;
    private played = false;
    private timers = new Set<number>();

    constructor(private frame: HTMLIFrameElement, { events }: { events: Hear }) {
      const url = new URL(frame.src);
      this.hear = events;
      this.listed = url.searchParams.get('list') ?? '';
      this.list = lists[this.listed] ?? null;
      const id = url.pathname.split('/').at(-1)!;
      this.id = id === 'videoseries' ? (this.list?.[0] ?? '') : id;
      this.from = Number(url.searchParams.get('start') ?? 0);
      it = this;
      this.later(80, () => {
        this.state = READY;
        events.onReady?.({ data: 0 });
        const wrong = this.reel ? this.reel.wrong : 2;
        if (wrong) events.onError?.({ data: wrong });
      });
    }
    private hear: Hear;
    private get reel(): Reel | undefined {
      return reels[this.id];
    }
    private later(ms: number, then: () => void): void {
      const t = window.setTimeout(() => {
        this.timers.delete(t);
        then();
      }, ms);
      this.timers.add(t);
    }
    private still(): void {
      for (const t of this.timers) clearTimeout(t);
      this.timers.clear();
    }
    private be(state: number): void {
      if (state === this.state) return;
      this.from = this.at;
      this.since = performance.now();
      this.state = state;
      this.hear.onStateChange?.({ data: state });
    }
    private get at(): number {
      const at = this.state === GOES ? this.from + ((performance.now() - this.since) / 1000) * this.rate : this.from;
      return this.reel?.live ? at : Math.min(this.reel?.seconds ?? 0, at);
    }

    /** It takes a moment until there is something to see. */
    private start(ms = 150): void {
      this.still();
      this.be(WAITS);
      this.later(ms, () => {
        this.played = true;
        this.be(GOES);
        this.end();
      });
    }
    private end(): void {
      if (this.reel?.live) return;
      this.later(((this.reel!.seconds - this.at) / this.rate) * 1000, () => {
        // On a list, only the last one says that it has come to its end. Any other just is another one all of a sudden.
        const next = this.list?.[this.list.indexOf(this.id) + 1];
        if (next) return this.change(next, 0);
        this.be(OVER);
        this.from = this.reel!.seconds;
      });
    }
    private change(id: string, at: number): void {
      this.still();
      this.id = id;
      this.from = at;
      this.played = false;
      this.state = NEW;
      this.hear.onStateChange?.({ data: NEW });
      this.start(250);
    }

    playVideo(): void {
      asked.push('play');
      if (this.state === GOES) return;
      if (this.shy) {
        this.hear.onAutoplayBlocked?.({ data: 0 });
        return;
      }
      if (this.state === OVER) this.from = 0;
      this.start();
    }
    pauseVideo(): void {
      asked.push('pause');
      if (this.state !== GOES && this.state !== WAITS) return;
      this.still();
      this.be(STANDS);
    }
    seekTo(at: number): void {
      asked.push(`to ${at.toFixed(0)}`);
      const { state } = this;
      this.still();
      this.from = at;
      this.since = performance.now();
      if (state === GOES || state === WAITS || state === OVER) this.start(200);
    }
    nextVideo(): void {
      const next = this.list?.[this.list.indexOf(this.id) + 1];
      if (next) this.change(next, 0);
    }
    loadVideoById({ videoId, startSeconds }: { videoId: string; startSeconds: number }): void {
      asked.push(`${videoId} ${startSeconds.toFixed(0)}`);
      // Whoever asks for one film does not want the others any more.
      this.list = null;
      this.listed = '';
      this.change(videoId, startSeconds);
    }
    setVolume(to: number): void {
      this.volume = to;
    }
    setPlaybackRate(to: number): void {
      this.from = this.at;
      this.since = performance.now();
      this.rate = Math.round(to * 20) / 20;
      if (this.state !== GOES) return;
      this.still();
      this.end();
    }
    getCurrentTime = () => this.at;
    getDuration = () => {
      const { seconds = 0, live } = this.reel ?? {};
      // Before it plays, it is only roughly as long as it is, and right after another one it is no length at all.
      if (!this.played) return this.state === READY && !live ? Math.ceil(seconds) : 0;
      return live ? 25_000_000 : seconds;
    };
    getPlayerState = () => this.state;
    getVideoUrl = () => `https://www.youtube.com/watch?${this.listed ? `list=${this.listed}&` : ''}v=${this.id}`;
    getPlaylist = () => this.list;
    getPlaylistIndex = () => this.list?.indexOf(this.id) ?? -1;
    getVideoData = () => ({ title: this.reel?.title ?? '', author: this.played ? this.reel!.by : '', isLive: this.played && !!this.reel!.live });
    destroy(): void {
      this.still();
      this.frame.remove();
      if (it === this) it = null;
    }
  }

  Object.assign(window, {
    YT: { Player },
    tube: {
      asked,
      press: () => {
        it!.shy = false;
        it!.playVideo();
        asked.pop();
      },
      stop: () => {
        it!.pauseVideo();
        asked.pop();
      },
      to: (second: number) => {
        it!.seekTo(second);
        asked.pop();
      },
      next: () => it!.nextVideo(),
      pick: (id: string) => {
        it!.loadVideoById({ videoId: id, startSeconds: 0 });
        asked.pop();
      },
      get now() {
        return it && { id: it.id, at: it.getCurrentTime(), state: it.state, rate: it.rate, volume: it.volume };
      },
    } satisfies Tube,
  });
  (window as unknown as { onYouTubeIframeAPIReady?: () => void }).onYouTubeIframeAPIReady?.();
}

export interface Playing {
  answers: Answers;
  /** Every address of YouTube's that was asked for. */
  sent: URL[];
}

/** Everything of YouTube's that a page may ask for. If it is shy, it wants somebody to press Play in the film itself. */
export function youtube(reels: Record<string, Reel>, lists: Record<string, string[]> = {}, shy = false): Playing {
  const sent: URL[] = [];
  return {
    sent,
    answers: {
      'www.youtube.com': (url) => {
        sent.push(url);
        return url.pathname === '/iframe_api' ? new Text('text/javascript', `(${player.toString()})(${JSON.stringify(reels)}, ${JSON.stringify(lists)}, ${shy})`) : undefined;
      },
      'www.youtube-nocookie.com': (url) => {
        sent.push(url);
        return new Text('text/html', '<!doctype html><title>A film</title><body style="margin:0;background:#245">');
      },
    },
  };
}
