import { linked, type Link } from '../lib/youtube';
import { h } from './dom';

/**
 * Films from YouTube. Only YouTube's own player may play them, and only where somebody can see it, with nothing lying
 * on top. And nothing at all comes from there, or goes there, before somebody asks for a film.
 *
 * What the player understands: https://developers.google.com/youtube/iframe_api_reference
 * What a page has to keep to: https://developers.google.com/youtube/terms/required-minimum-functionality
 */

/** Sets no cookies until something plays. */
const HOST = 'https://www.youtube-nocookie.com';
const SCRIPT = 'https://www.youtube.com/iframe_api';
/** What the player calls what it does. */
const [OVER, GOES, STANDS, WAITS] = [0, 1, 2, 3];
/** How long to wait for an answer, and for the player to change its mind, in milliseconds. */
const [PATIENCE, DOUBT] = [15_000, 400];
/** A stream has no end, but whoever wants to show how far it is needs one, in seconds. */
export const ENDLESS = 22 * 60;

/** What somebody may want to know about a film. */
export interface About {
  id: string;
  title: string;
  /** Whose channel it is on. YouTube only says so once it plays. */
  by: string;
  /** How long it is, in seconds. */
  seconds: number;
  /** It goes on and on. */
  live: boolean;
  /** Which one it is, and of how many, if there is a list. */
  of?: [number, number];
}

/** What it says to whoever has put it somewhere. */
export interface Hear {
  /** Somebody has started it in the player itself, and not with anything of ours. */
  started(): void;
  /** Or stopped it. */
  stopped(): void;
  /** Something else is on: what somebody has picked in the player, or the next one on the list, all by itself. */
  other(about: About, alone: boolean): void;
  /** It plays, so now there is more to say about it. */
  known(about: About): void;
  /** Something is in the way, or nothing is any more. If it is broken, it is not going to play. */
  says(words: string, broken?: boolean): void;
  /** It has come to its end. */
  ended?(): void;
}

/** As much of the player as anybody needs in here. What has a question mark is there, but not in the description. */
interface Player {
  playVideo(): void;
  pauseVideo(): void;
  nextVideo(): void;
  seekTo(seconds: number, ahead: boolean): void;
  loadVideoById(film: { videoId: string; startSeconds: number }): void;
  setVolume(percent: number): void;
  setPlaybackRate(rate: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVideoUrl(): string;
  getPlaylist(): string[] | null | undefined;
  getPlaylistIndex(): number;
  getVideoData?(): { title?: string; author?: string; isLive?: boolean } | undefined;
  destroy(): void;
}
type Event = { data: number };
interface Api {
  Player: new (frame: HTMLIFrameElement, ways: { events: Record<string, (e: Event) => void> }) => Player;
}
declare global {
  interface Window {
    YT?: Partial<Api>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const SILENT = 'YouTube does not answer. Are you online? Some browsers also keep it out, if somebody has told them to.';
/** What the numbers mean. */
const SAYS: Record<number, string> = {
  2: 'There is no film behind that link.',
  5: 'This browser cannot play it.',
  100: 'That film is gone, or it is private.',
  101: 'That film is gone, or whoever made it only wants it to be played on YouTube itself.',
  153: 'YouTube wants to know which page it is on, and this browser does not say.',
};
SAYS[150] = SAYS[101]!;
const PRESS = 'Now press Play in the film itself. The first time, this browser only listens to you, and not to me.';
const STILL = 'If nothing happens, press Play in the film itself.';

let coming: Promise<Api> | undefined;
/** Sends for the script that talks to the player. There is only one, however many films there are. */
function fetched(): Promise<Api> {
  if (window.YT?.Player) return Promise.resolve(window.YT as Api);
  return (coming ??= new Promise<Api>((done, fail) => {
    const script = h('script', { src: SCRIPT, async: true });
    const sorry = () => {
      coming = undefined;
      script.remove();
      fail(new Error(SILENT));
    };
    const late = setTimeout(sorry, PATIENCE);
    script.onerror = () => {
      clearTimeout(late);
      sorry();
    };
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(late);
      done(window.YT as Api);
    };
    document.head.append(script);
  }));
}

/** One place where films can be seen. */
export class Film {
  /** It has to be on the page before a film gets opened. Afterwards nobody may take it somewhere else, or it begins again. */
  readonly el = h('div', { class: 'film' });
  /** The film has come to its end. */
  over = false;
  /** The name of the one that is in here, or that is about to be. */
  id = '';

  private player: Player | null = null;
  /** The player can be talked to. */
  private ready = false;
  /** Goes up whenever somebody asks for something else, so that nobody waits for what has been taken away. */
  private turn = 0;
  /** Whether it should be playing. If it does something else, somebody has done that in the player. */
  private wish = false;
  /** Where it should be. The player takes a moment to get there. And when that was, in milliseconds. */
  private goal: number | null = 0;
  private asked = 0;
  private live = false;
  /** Where a stream was when somebody came in. */
  private zero = 0;
  /** How long the film is, and how far it was when somebody looked last, in seconds. And when that was, in milliseconds. */
  private long = 0;
  private seen: [at: number, when: number] = [0, 0];
  /** It has not played yet. */
  private fresh = true;
  private volume = 1;
  private pace = 1;
  private doubts = 0;
  private waits = 0;
  private said = '';

  constructor(private hear: Hear) {}

  /** Gets a film ready, and says what it is. If that does not work, the error says why, in words for everybody. */
  async open({ id, at, list }: Link): Promise<About> {
    this.close();
    const { turn } = this;
    [this.id, this.goal] = [id, at];
    const ask = new URLSearchParams({ enablejsapi: '1', playsinline: '1', rel: '0', origin: location.origin });
    // It only knows whole seconds. The rest of the way is up to `go`.
    if (at >= 1) ask.set('start', String(Math.floor(at)));
    if (list) {
      ask.set('listType', 'playlist');
      ask.set('list', list);
    }
    const frame = h('iframe', {
      src: `${HOST}/embed/${id || 'videoseries'}?${ask}`,
      title: 'A film on YouTube',
      allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
      // YouTube only plays for pages that say who they are.
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
    this.el.replaceChildren(frame);
    const { Player } = await fetched();
    const mine = () => turn === this.turn;
    if (!mine()) throw new Error('Something else is on by now.');
    return new Promise<About>((done, fail) => {
      let wrong = false;
      const late = setTimeout(() => fail(new Error(SILENT)), PATIENCE);
      const player = new Player(frame, {
        events: {
          // If there is something wrong with the film, that comes right after this.
          onReady: () => setTimeout(() => {
            if (!mine() || wrong) return;
            clearTimeout(late);
            this.ready = true;
            player.setVolume(this.volume);
            if (this.pace !== 1) player.setPlaybackRate(this.pace);
            this.id = linked(player.getVideoUrl())?.id || this.id;
            done(this.about());
            // Whoever was quicker than the film gets what they wanted now.
            this.changed(player.getPlayerState());
            this.go();
          }, 100),
          onError: ({ data }) => {
            clearTimeout(late);
            if (!mine()) return;
            const words = SAYS[data] ?? `YouTube has a problem with it, and calls it number ${data}.`;
            if (this.ready) return this.say(words, true);
            wrong = true;
            fail(new Error(words));
          },
          onStateChange: ({ data }) => mine() && this.changed(data),
          onAutoplayBlocked: () => mine() && this.say(PRESS),
        },
      });
      this.player = player;
    });
  }

  /** Plays that film from that second on, whether it is in here already or not. */
  play(id: string, at: number): void {
    this.show();
    if (!this.ready && (id !== this.id || !this.el.firstChild)) this.open({ id, at, list: '' }).catch((why: Error) => this.id === id && this.say(why.message, true));
    this.wish = true;
    this.over = false;
    this.goal = at;
    this.asked = performance.now();
    // If it is still on its way, it hears about all of that as soon as it is here.
    if (!this.ready) return;
    if (id === this.id) return this.go();
    this.id = id;
    this.fresh = true;
    this.player!.loadVideoById({ videoId: id, startSeconds: at });
  }

  private go(): void {
    const { player, goal } = this;
    if (!this.ready || !this.wish || !player) return;
    if (goal !== null && !this.live && Math.abs(player.getCurrentTime() - goal) > 0.3) player.seekTo(goal, true);
    player.playVideo();
    // Not every browser says that it does not want to.
    clearTimeout(this.waits);
    this.waits = window.setTimeout(() => {
      if (this.ready && this.wish && ![OVER, GOES, WAITS].includes(player.getPlayerState())) this.say(STILL);
    }, 5000);
  }

  /** Nobody may start a film where nobody can see it. */
  private show(): void {
    const { top, bottom, height } = this.el.getBoundingClientRect();
    if (Math.min(bottom, innerHeight) - Math.max(top, 0) < height * 0.7) this.el.scrollIntoView({ block: 'nearest' });
  }

  pause(): void {
    this.wish = false;
    if (this.ready) this.player!.pauseVideo();
  }

  /** On to the next one on the list. */
  next(): void {
    if (this.ready) this.player!.nextVideo();
  }

  /** How loud, from 0 to 1. */
  level(to: number): void {
    this.volume = Math.round(to * 100);
    if (this.ready) this.player!.setVolume(this.volume);
  }

  /** How fast. 1 is the way it was made. */
  rate(to: number): void {
    if (this.pace === to) return;
    this.pace = to;
    if (this.ready) this.player!.setPlaybackRate(to);
  }

  /** How far it is, in seconds. */
  get at(): number {
    const at = this.reached();
    this.seen = [at, performance.now()];
    return at;
  }

  private reached(): number {
    // Usually it says so once it is there. But it may have been there all along.
    if (this.goal !== null && this.ready && performance.now() - this.asked > 3000 && this.player!.getPlayerState() === GOES) this.goal = null;
    if (this.goal !== null || !this.ready) return this.goal ?? 0;
    const at = this.player!.getCurrentTime();
    return this.live ? (((at - this.zero) % ENDLESS) + ENDLESS) % ENDLESS : at;
  }

  /** Takes the film away, and everything of YouTube's with it. */
  close(): void {
    this.turn++;
    clearTimeout(this.doubts);
    clearTimeout(this.waits);
    this.player?.destroy();
    this.player = null;
    this.ready = this.wish = this.live = this.over = false;
    this.fresh = true;
    this.goal = 0;
    this.id = this.said = '';
    this.el.replaceChildren();
  }

  private say(words: string, broken = false): void {
    if (words === this.said && !broken) return;
    this.said = words;
    this.hear.says(words, broken);
  }

  private about(): About {
    const player = this.player!;
    const { title = '', author = '', isLive = false } = player.getVideoData?.() ?? {};
    const long = player.getDuration() || 0;
    const list = player.getPlaylist();
    this.live = isLive || !long;
    this.long = this.live ? ENDLESS : long;
    return {
      id: this.id,
      title,
      by: author,
      seconds: this.long,
      live: this.live,
      ...(list && list.length > 1 && { of: [player.getPlaylistIndex() + 1, list.length] }),
    };
  }

  /** The player says that it does something else now. */
  private changed(state: number): void {
    const player = this.player!;
    if (!this.ready) return;
    const id = linked(player.getVideoUrl())?.id ?? this.id;
    const other = id !== this.id;
    if (other && state !== GOES && !this.fresh && !this.over) {
      // On a list, nobody says that a film has come to its end. All of a sudden, there just is another one.
      const [at, when] = this.seen;
      this.over = this.wish && !this.live && at + ((performance.now() - when) / 1000) * this.pace > this.long - 1;
      // Until that plays, whoever asks still gets to hear about the one before.
      this.goal = at;
    }
    if (state === GOES) {
      const now = player.getCurrentTime();
      const alone = this.over;
      this.id = id;
      if (other) this.goal = null;
      const about = this.about();
      if (this.live && (other || this.fresh || this.goal !== null)) this.zero = now - (this.goal ?? 0);
      const { goal } = this;
      // Right after a jump it can still be where it was.
      if (goal !== null && !this.live && Math.abs(now - goal) > 2) setTimeout(() => this.goal === goal && (this.goal = null), 1500);
      else this.goal = null;
      this.over = false;
      this.say('');
      if (other) {
        this.wish = true;
        this.fresh = false;
        this.hear.other(about, alone);
        return;
      }
      if (this.fresh) this.hear.known(about);
      this.fresh = false;
    }
    if (state === OVER) {
      this.over = true;
      this.goal = null;
      this.hear.ended?.();
    }
    if (state === (this.wish ? STANDS : GOES)) this.doubt();
  }

  /** It does what nobody in here has asked for. If that is still so in a moment, somebody has pressed something in the player. */
  private doubt(): void {
    clearTimeout(this.doubts);
    this.doubts = window.setTimeout(() => {
      if (!this.ready || this.player!.getPlayerState() !== (this.wish ? STANDS : GOES)) return;
      this.wish = !this.wish;
      if (this.wish) this.hear.started();
      else this.hear.stopped();
    }, DOUBT);
  }
}
