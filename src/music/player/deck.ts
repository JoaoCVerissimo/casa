import { keep } from '../../casa/keep';
import { Patience } from '../../casa/patience';
import { talk } from '../../casa/talk';
import { ALBUMS, filmed, FIRST, type Album } from '../records';
import { cut, DISC, nearest, reachOf, REST, secondsAt, type Side } from './groove.ts';
import { Pair, type Screen } from './pair.ts';
import { Tape } from './tape';
import { BEGIN, idle, Works, type Order, type State } from './works.ts';
import type { Answer, Word } from './worklet.ts';
import thread from './worklet.ts?worker&url';

/**
 * The record player, as the rest of the house knows it. There is one, and it goes on playing whoever
 * leaves the room. What is on it, what it does and what it looks like at the moment is all in here.
 *
 * The works run in the thread that makes the sound. The page runs the same works, a few thousandths of a
 * second ahead of the last thing it has heard from there, and by itself as long as there is no sound.
 *
 * If the music is a film, the sound is not ours, so that thread has nothing to do. See `pair.ts`.
 */

/** A record that lies on the player, with one side up. */
export interface Disc {
  album: Album;
  side: number;
}

/** One record goes, and another one comes. Or the same one, the other way up. */
export interface Change {
  from: Disc | null;
  to: Disc | null;
  /** Seconds since it began, and how many it takes. */
  gone: number;
  long: number;
}

/** What happens after the last note of a side: nothing any more, the other side until the whole record is over, or both of them for as long as somebody lets it. */
export type End = 'stop' | 'over' | 'on';

/** How long it takes to turn a record over, to put one back into its sleeve, and to get one out of it. */
export const TAKES = { over: 1.7, back: 1.5, out: 1.7 } as const;

/** How often the sound thread says how everything is, in seconds. */
const OFTEN = { seen: 0.015, hidden: 0.25 } as const;
/** How long the loudspeaker may take to wake up, in seconds. Headphones without a cable need one or two. */
const HOPE = 8;

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const same = (a: Disc | null, b: Disc | null) => a?.album === b?.album && a?.side === b?.side;

/** Every side has its own dust. */
const seedOf = ({ album, side }: Disc): number => [...album.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, side + 1);

export class Deck {
  /** What lies on the platter. While a record is being changed, that is nothing. */
  disc: Disc | null = null;
  side: Side | null = null;
  change: Change | null = null;
  /** How loud the music is right now, on both sides, before anybody has turned it up or down. */
  loud: [number, number] = [0, 0];
  /** The music did not arrive. */
  problem = false;
  /** Who is to blame that there is no sound for us. Everything still turns. */
  deaf: '' | 'browser' | 'loudspeaker' = '';

  private works = new Works();
  private next: { disc: Disc | null; play: boolean; at?: number } | null = null;
  private play_ = false;
  /** Where the next record begins, if not at the beginning. */
  private from: number | undefined;
  private tape: Tape | null = null;
  private listeners = new Set<() => void>();
  private kept = keep('player', { volume: 0.7, dust: true, everywhere: false, end: 'over' as End, album: '', side: 0 }, 'music');
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    const known = (name: string) => ALBUMS.find(({ id }) => id === name);
    const album = known(this.kept.album) ?? known(FIRST) ?? ALBUMS[0];
    if (album) {
      this.lay({ album, side: Math.min(this.kept.side, album.sides.length - 1) });
      this.works.do({ do: 'rpm', rpm: album.speed });
    }
    // As long as there is no sound, nobody has to wait for the music either, except when it is about to come.
    this.works.ready = () => (this.live ? !this.last.state.waiting : !!this.deaf || !!this.films);
    talk.listen(() => this.far(this.room, 0.8));
    document.addEventListener('visibilitychange', () => {
      this.say({ do: 'tell', every: OFTEN[document.hidden ? 'hidden' : 'seen'] });
      if (this.busy) this.run();
    });
  }

  get state(): Readonly<State> {
    return this.works.state;
  }

  /** The record that is on, or that is about to be. */
  get on(): Disc | null {
    return this.next ? this.next.disc : (this.change?.to ?? this.disc);
  }

  /** The piece somebody would name, if they were asked what is on. */
  get track(): number {
    return this.side ? nearest(this.side, this.state.at) : -1;
  }

  /** There is music, or there will be in a moment. */
  get playing(): boolean {
    const s = this.state;
    return s.on && (s.down || s.lower || s.carried) || this.play_ || !!this.next?.play;
  }

  /** Something moves. */
  get busy(): boolean {
    return !idle(this.state) || !!this.change || !!this.next;
  }

  /** Tells somebody whenever there is something new. Not for things that move all the time. */
  listen(hear: () => void): () => void {
    this.listeners.add(hear);
    return () => this.listeners.delete(hear);
  }

  /* What somebody can do ---------------------------------------------------------------------- */

  do(order: Order): void {
    if (order.do !== 'rpm' && order.do !== 'pitch') this.pair?.touched();
    this.act(order);
  }

  private act(order: Order): void {
    // Nobody can touch what is in the air.
    if (this.change && order.do !== 'rpm' && order.do !== 'pitch' && order.do !== 'start' && order.do !== 'stop') return;
    if (order.do !== 'rpm' && order.do !== 'pitch') this.open();
    if (order.do === 'drop' || order.do === 'lower') this.fetch(this.under ?? 0);
    if (order.do === 'start' || order.do === 'hold') this.prepare();
    if (this.live) this.pass(order);
    else this.works.do(order);
    this.run();
  }

  /** Plays from that second on. Without one it goes on where it was, or begins at the beginning. */
  play(at?: number): void {
    if (this.next || this.change) {
      if (this.next) this.next.play = true;
      else this.play_ = true;
      this.open(filmed(this.on?.album));
      return this.run();
    }
    if (this.problem) this.load();
    this.fetch(at ?? this.under ?? 0);
    this.do({ do: 'play', at });
  }

  /** The second of the music that is right under the needle, if there is a record under it at all. */
  private get under(): number | null {
    const { swing, down, at } = this.state;
    if (down) return at;
    return this.side && reachOf(swing) < DISC.edge ? secondsAt(this.side, reachOf(swing)) : null;
  }

  /** The motor stops, and the music goes down with it. The needle stays where it is. */
  stop(): void {
    this.play_ = false;
    if (this.next) this.next.play = false;
    this.do({ do: 'stop' });
    // A film may go on already while its record is still on the way.
    if (filmed(this.on?.album)) this.screen?.pause();
  }

  /** Puts a record on. The one that is on the player goes back into its sleeve first. If it plays, it can begin somewhere in the middle. */
  put(disc: Disc | null, play = false, at?: number): void {
    if (!this.change && !this.next && same(disc, this.disc)) {
      if (play && !this.playing) this.play(at);
      return;
    }
    this.pair?.touched();
    this.swap(disc, play, at);
    // Browsers only make a sound for whoever has just asked for it, and by the time the other record is on that is long ago.
    if (disc && play) this.open(filmed(disc.album));
  }

  private swap(disc: Disc | null, play: boolean, at?: number): void {
    this.next = { disc, play, at };
    this.play_ = false;
    if (!this.change) {
      this.act({ do: 'home' });
      this.act({ do: 'stop' });
    }
    this.kept.album = disc?.album.id ?? '';
    this.kept.side = disc?.side ?? 0;
    this.run();
  }

  /** Turns the record over. If there was music, there is music again afterwards. */
  over(): void {
    const { on } = this;
    if (on && on.album.sides.length > 1) this.put({ album: on.album, side: 1 - on.side }, this.playing);
  }

  get volume(): number {
    return this.kept.volume;
  }
  set volume(to: number) {
    this.kept.volume = clamp(to, 0, 1);
    this.screen?.level(this.kept.volume ** 2);
    this.level();
    this.tell(true);
  }

  /** What happens after the last note of a side. */
  get end(): End {
    return this.kept.end;
  }
  set end(to: End) {
    this.kept.end = to;
    this.tell(true);
  }

  /** Whether there is dust in the groove. */
  get dust(): boolean {
    return this.kept.dust;
  }
  set dust(to: boolean) {
    this.kept.dust = to;
    this.say({ do: 'dust', dust: to });
    this.tell(true);
  }

  /** Whether the music is just as loud in every room, and not only in this one. */
  get everywhere(): boolean {
    return this.kept.everywhere;
  }
  set everywhere(to: boolean) {
    this.kept.everywhere = to;
    this.far(this.room, 0.3);
    this.tell(true);
  }

  /* Films ------------------------------------------------------------------------------------- */

  private screen: Screen | null = null;
  private pair: Pair | null = null;
  /** The names of the films on the side that is on the platter, if that is what its music is. */
  private films: string[] | null = null;

  /** From now on there is something to show films on. */
  project(screen: Screen): void {
    this.screen = screen;
    this.pair = new Pair(screen, (order) => this.act(order));
    screen.level(this.kept.volume ** 2);
    this.run();
  }

  /** Somebody has started the film itself, and not the record. */
  started(): void {
    if (this.next || this.change) {
      if (!filmed(this.on?.album)) return;
      this.pair!.lead();
      if (this.next) this.next.play = true;
      else this.play_ = true;
    } else if (this.films) this.pair!.started(this.state, this.side!, this.films);
    this.run();
  }

  /** Or stopped it. */
  stopped(): void {
    this.play_ = false;
    if (this.next) this.next.play = false;
    this.pair?.stopped();
  }

  /** Another film plays by itself. It gets a record of its own, and the needle hurries after it. */
  follow(disc: Disc): void {
    this.pair!.lead();
    this.swap(disc, true);
  }

  /** There is more to say about the record that is on than anybody knew when it was put there. */
  correct(from: Album, to: Album): void {
    if (this.next?.disc?.album === from) this.next.disc = { ...this.next.disc, album: to };
    for (const end of ['from', 'to'] as const) {
      const disc = this.change?.[end];
      if (disc?.album === from) this.change![end] = { ...disc, album: to };
    }
    if (this.disc?.album === from) {
      this.disc = { ...this.disc, album: to };
      // The film may be longer than it seemed. Then the groove is longer as well, and the needle somewhere else.
      this.side = this.sideOf(this.disc);
      this.works.side = this.side;
    }
    this.run();
    this.tell(true);
  }

  /* The record -------------------------------------------------------------------------------- */

  /** From now on this is what is on the platter. */
  private lay(disc: Disc | null): void {
    this.disc = disc;
    this.side = this.sideOf(disc);
    this.films = disc && filmed(disc.album) ? disc.album.sides[disc.side]!.map(({ film }) => film!) : null;
    this.pair?.fresh();
    this.works.do({ do: 'side', side: this.side });
    if (this.live) this.pass({ do: 'side', side: this.side });
  }

  private sideOf(disc: Disc | null): Side | null {
    return disc && cut(disc.album.sides[disc.side]!.map(({ seconds }) => seconds), disc.album.speed);
  }

  /** Gets the music of a record ready. */
  private load(disc = this.disc): void {
    this.tape?.close();
    this.tape = null;
    this.problem = false;
    // Whatever has not been heard yet belonged to the last one.
    this.unsaid = this.unsaid.filter(([word]) => word.do !== 'feed' && word.do !== 'forget' && word.do !== 'put');
    const side = disc && filmed(disc.album) ? null : this.sideOf(disc);
    this.say({ do: 'put', side, seed: disc ? seedOf(disc) : 0 });
    if (!disc || !side) return;
    this.tape = new Tape(
      side,
      disc.album.sides[disc.side]!.map(({ sound }) => sound),
      (track, block, rate, sound) => this.say({ do: 'feed', track, block, rate, sound }, sound.map(({ buffer }) => buffer as ArrayBuffer)),
      (track, block) => this.say({ do: 'forget', track, block }),
      (why) => {
        console.warn(why);
        this.problem = true;
        this.stop();
        this.do({ do: 'lift' });
        this.tell();
      },
    );
  }

  /** The needle is going to be there in a moment. */
  private fetch(at: number, ahead?: number): void {
    if (this.films) return;
    if (!this.tape) this.load();
    this.tape?.follow(at, ahead);
  }

  /** Somebody is standing in front of it. It would be nice if it did not take long then. */
  prepare(): void {
    if (this.disc && !this.tape) this.fetch(0, 3);
  }

  /** The needle has come to the end, and the arm is on its way home. */
  private ended = false;
  /** Whoever has set it that way does not have to get up for the other side. */
  private after(): void {
    const { last } = this.state;
    if (last === this.ended) return;
    this.ended = last;
    if (!last || !this.disc || this.next) return;
    const { album, side } = this.disc;
    const other = (side + 1) % album.sides.length;
    // The next one comes by itself.
    if (album.more) return;
    if (this.end === 'stop' || (this.end === 'over' && other <= side)) return;
    if (other === side) this.play(BEGIN);
    else this.put({ album, side: other }, true);
  }

  /** One record goes, the next one comes. */
  private exchange(dt: number): void {
    const s = this.state;
    if (this.next && !this.change) {
      // First the arm gets out of the way, and the platter almost stops.
      if (s.to !== null || s.swing > REST + 0.02 || s.lift < 1 || s.speed > 0.14) return;
      const [from, { disc: to, play, at }] = [this.disc, this.next];
      this.next = null;
      this.play_ = play;
      this.from = at;
      // From here on somebody else makes the sound.
      if (filmed(to?.album)) this.sleep();
      this.load(to);
      this.tape?.follow(0, 3);
      this.lay(null);
      const over = from && to && from.album === to.album;
      this.change = { from, to, gone: 0, long: this.still ? 0 : over ? TAKES.over : (from ? TAKES.back : 0) + (to ? TAKES.out : 0) };
    }
    if (!this.change) return;
    if ((this.change.gone += dt) < this.change.long) return;
    const { from, to } = this.change;
    this.lay(to);
    this.change = null;
    // Whoever puts on another record looks at the label first. After that, they can have it at any speed they like.
    if (to && to.album !== from?.album) this.do({ do: 'rpm', rpm: to.album.speed });
    if (this.next || !this.play_) return;
    this.play_ = false;
    if (this.films && this.pair?.leads) this.pair.started(this.state, this.side!, this.films);
    else this.play(this.from);
  }

  /* Sound ------------------------------------------------------------------------------------- */

  private air?: AudioContext;
  private node?: AudioWorkletNode;
  /** The knob, and how much of it gets to where somebody is. */
  private knob?: GainNode;
  private wall?: BiquadFilterNode;
  private away?: GainNode;
  private coming?: Promise<unknown>;
  /** What the sound thread should know as soon as it is there. */
  private unsaid: [Word, Transferable[]][] = [];
  /** The sound thread is in charge. */
  private live = false;
  private last: Answer = { state: this.works.state, time: 0, loud: [0, 0], words: 0 };
  /** How many words it has been told, and with which one of them it has taken over. */
  private words = 0;
  private begun = 0;
  /** The orders among them that it has not answered yet. */
  private unheard: [word: number, Order][] = [];
  /** The clock of the page minus the one of the sound, in seconds. */
  private lag = 0;
  private sleeping = 0;
  /** Until somebody gives up on the loudspeaker. */
  private hoping = 0;

  /** Browsers only make a sound once somebody has done something, so this has to happen right then, and not before. A film makes its own. */
  private open(film = !!this.films): void {
    this.stir();
    if (film || this.deaf === 'browser' || this.live || navigator.userActivation?.hasBeenActive === false) return;
    try {
      this.air ??= this.wire();
    } catch (why) {
      return this.silent(why);
    }
    const { air, coming } = this;
    void Promise.all([coming, air.resume()]).then(() => this.takeOver(), (why) => this.silent(why));
    // Where there is none, Firefox neither begins nor says so. Should there be one after all, it still gets its turn.
    this.hoping ||= window.setTimeout(() => {
      this.hoping = 0;
      if (!this.live && !this.films && air.state !== 'running') this.hush('loudspeaker');
    }, HOPE * 1000);
  }

  private wire(): AudioContext {
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    // Whoever puts a record on wants to hear it, even on an iPhone that is set to silent.
    if (session) session.type = 'playback';
    const air = new AudioContext({ latencyHint: 'interactive' });
    this.wall = new BiquadFilterNode(air, { type: 'lowpass', frequency: 20000, Q: 0.4 });
    this.away = new GainNode(air, { gain: 1 });
    this.knob = new GainNode(air, { gain: 0 });
    this.wall.connect(this.knob).connect(this.away).connect(air.destination);
    this.coming = air.audioWorklet.addModule(thread).then(() => {
      this.node = new AudioWorkletNode(air, 'player', { numberOfInputs: 0, outputChannelCount: [2] });
      this.node.port.onmessage = ({ data }: MessageEvent<Answer>) => this.hear(data);
      this.node.connect(this.wall!);
      for (const [word, things] of this.unsaid.splice(0)) this.say(word, things);
      this.say({ do: 'dust', dust: this.dust });
      this.say({ do: 'tell', every: OFTEN[document.hidden ? 'hidden' : 'seen'] });
    });
    air.onstatechange = () => {
      // There is a loudspeaker after all.
      if (this.deaf === 'loudspeaker' && this.playing) this.takeOver();
      // Somebody calls, perhaps, and the phone wants the sound for itself.
      if (this.live && air.state !== 'running') {
        this.takeBack();
        this.works.do({ do: 'stop' });
        this.run();
      }
    };
    this.air = air;
    this.level();
    this.far(this.room, 0);
    return air;
  }

  private silent(why: unknown): void {
    console.warn(why);
    this.hush('browser');
  }

  private hush(deaf: Deck['deaf']): void {
    this.deaf = deaf;
    this.tell();
    if (this.busy) this.run();
  }

  private takeOver(): void {
    const { air, node } = this;
    if (this.live || !air || !node || air.state !== 'running') return;
    clearTimeout(this.hoping);
    this.hoping = 0;
    // By now there may be a film on.
    if (this.films || filmed(this.change?.to?.album)) return void air.suspend();
    this.live = true;
    this.deaf = '';
    this.last = { state: { ...this.state }, time: air.currentTime, loud: [0, 0], words: this.words };
    this.lag = performance.now() / 1000 - air.currentTime;
    this.say({ do: 'take over', state: this.last.state, side: this.works.side });
    this.begun = this.words;
    this.run();
  }

  /** The page is in charge again, and goes on where the sound thread has got to. */
  private takeBack(): void {
    this.look();
    this.live = false;
    this.loud = [0, 0];
    // What somebody has asked for in the last moment has not got through any more.
    for (const [, order] of this.unheard.splice(0)) this.works.do(order);
  }

  private say(word: Word, things: Transferable[] = []): void {
    if (!this.node) return void this.unsaid.push([word, things]);
    this.words++;
    this.node.port.postMessage(word, things);
  }

  private pass(order: Order): void {
    this.say(order);
    this.unheard.push([this.words, order]);
  }

  private hear(answer: Answer): void {
    // On a busy computer, something may still arrive that it has said before it fell asleep.
    if (!this.live || answer.words < this.begun) return;
    this.last = answer;
    this.unheard = this.unheard.filter(([word]) => word > answer.words);
    const { state, time, loud } = answer;
    // Messages arrive when they arrive. What counts is how it is most of the time.
    const lag = performance.now() / 1000 - time;
    this.lag += (lag - this.lag) * (Math.abs(lag - this.lag) > 0.2 ? 1 : 0.06);
    this.loud = loud;
    if (state.down) this.tape?.follow(state.at);
    // It takes a moment until an order has arrived there. By then the page may think that nothing is going to happen.
    if (!idle(state)) this.run();
    else if (!this.frame) {
      this.look();
      this.tell();
    }
    // Nobody looks, so there are no pictures to draw. But the record goes on, and has to be turned over.
    if (document.hidden) this.tick(performance.now());
  }

  /** Nothing to hear for a while. */
  private sleep(): void {
    if (!this.live) return;
    this.takeBack();
    void this.air!.suspend();
  }

  private level(): void {
    if (this.air) this.knob!.gain.setTargetAtTime(this.kept.volume ** 2, this.air.currentTime, 0.02);
  }

  /** Which room somebody is in. */
  private room = 'music';
  /** Somebody goes to another room. The door stays ajar, but music through a door is softer, and darker. */
  far(room: string, long: number): void {
    this.room = room;
    if (!this.air) return;
    const [near, dark] = room === 'music' || this.everywhere ? [1, 20000] : room ? [0.42, 1900] : [0.58, 3600];
    // Somebody reads aloud. Music is fine with that, as long as one can still hear them.
    const loud = near * (talk.on ? 0.35 : 1);
    const now = this.air.currentTime;
    this.away!.gain.setTargetAtTime(loud, now, long / 3 + 0.01);
    this.wall!.frequency.setTargetAtTime(dark, now, long / 3 + 0.01);
  }

  /* Time -------------------------------------------------------------------------------------- */

  private frame = 0;
  private later = 0;
  private before = 0;
  private patience = new Patience(0.1);

  private run(): void {
    if (!this.frame && !document.hidden) this.frame = requestAnimationFrame(this.tick);
    // Nobody looks. The sound thread says when it is time for something, but next to a film it sleeps.
    else if (document.hidden && this.films) this.later ||= window.setTimeout(() => this.tick(performance.now()), OFTEN.hidden * 1000);
  }

  private tick = (t: number): void => {
    const took = this.before ? Math.max(0, t - this.before) / 1000 : 0.016;
    const dt = document.hidden ? clamp(took, 0, OFTEN.hidden * 2) : this.patience.counts(took);
    cancelAnimationFrame(this.frame);
    clearTimeout(this.later);
    this.frame = this.later = 0;
    this.before = t;
    if (this.live) this.look();
    else for (let left = dt; left > 0; left -= 0.004) this.works.step(Math.min(left, 0.004));
    if (this.films) this.pair?.step(this.state, this.side!, this.films, t / 1000);
    this.after();
    this.exchange(dt);
    this.tell();
    if (this.busy) {
      this.stir();
      return this.run();
    }
    this.before = 0;
    this.loud = [0, 0];
    // Maybe somebody has just asked for something, and the sound thread has not said so yet. So nobody goes to sleep right away.
    this.sleeping ||= window.setTimeout(() => {
      this.sleeping = 0;
      if (this.live && this.last.words < this.words) this.run();
      else if (!this.busy) this.sleep();
    }, 2500);
  };

  /** Not now. */
  private stir(): void {
    clearTimeout(this.sleeping);
    this.sleeping = 0;
  }

  /** Works out how everything is by now, from the last thing the sound thread has said. */
  private look(): void {
    const { state, time } = this.last;
    Object.assign(this.works.state, state);
    for (let left = clamp(performance.now() / 1000 - this.lag - time, 0, 0.1); left > 0; left -= 0.004) this.works.step(Math.min(left, 0.004));
  }

  private told = '';
  private tell(anyway = false): void {
    const s = this.state;
    const now = [s.on, s.rpm, s.pitch, s.down, s.lower, s.waiting, s.to, s.carried, s.held, this.track, this.disc?.album.id, this.disc?.side, !!this.change, !!this.next, this.play_, this.problem, this.deaf].join();
    if (now === this.told && !anyway) return;
    this.told = now;
    for (const hear of this.listeners) hear();
  }
}

export const deck = new Deck();
