import type { Cue } from './clock.ts';

/** What the workout sounds like: wood and small bells, made on the spot. Nothing is downloaded. */

export type Loud = 'off' | 'soft' | 'loud';
const LEVEL: Record<Loud, number> = { off: 0, soft: 0.42, loud: 1 };

/** A bar of wood with a tube under it: which note, how loud, when, and how long it rings. */
type Note = [hertz: number, loud: number, after: number, rings: number];
const [G4, C5, D5, E5, G5, A5, C6] = [392, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const NOTES: Record<Exclude<Cue, 'tick' | 'soon'>, Note[]> = {
  // Up means work, and down means rest.
  go: [[G5, 0.5, 0, 0.35], [C6, 0.62, 0.13, 0.7]],
  rest: [[E5, 0.5, 0, 0.4], [G4, 0.55, 0.16, 0.85]],
  side: [[D5, 0.42, 0, 0.3], [D5, 0.42, 0.15, 0.45]],
  next: [[A5, 0.42, 0, 0.5]],
  end: [[C5, 0.45, 0, 0.9], [E5, 0.42, 0.14, 0.9], [G5, 0.42, 0.28, 1], [C6, 0.5, 0.44, 1.8]],
};

export class Sound {
  private air?: AudioContext;
  private out?: GainNode;
  private knock?: AudioBuffer;
  private loud: Loud = 'soft';
  /** What has been planned, but not been heard yet. */
  private coming = new Set<{ at: number; stop(): void }>();

  get level(): Loud {
    return this.loud;
  }
  set level(to: Loud) {
    this.loud = to;
    if (this.air && this.out) this.out.gain.setTargetAtTime(LEVEL[to], this.air.currentTime, 0.02);
  }

  /** Browsers only make noise once somebody has clicked something, so this has to be called right then. */
  open(): void {
    if (!this.air) {
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      // So that an iPhone goes on playing music.
      if (session) session.type = 'ambient';
      try {
        this.air = new AudioContext({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      const { air } = this;
      this.out = new GainNode(air, { gain: LEVEL[this.loud] });
      // Nothing gets louder than it should, even when a few things ring at the same time.
      this.out.connect(new DynamicsCompressorNode(air, { threshold: -9, ratio: 5, attack: 0.002, release: 0.12 })).connect(air.destination);
      // The first moment of something hard that hits something hard.
      this.knock = new AudioBuffer({ length: Math.round(air.sampleRate * 0.03), sampleRate: air.sampleRate });
      const wave = this.knock.getChannelData(0);
      let seed = 7;
      for (let i = 0; i < wave.length; i++) {
        seed = (seed * 16807) % 2147483647;
        wave[i] = ((seed / 2147483647) * 2 - 1) * Math.exp(-i / (air.sampleRate * 0.0032));
      }
    }
    if (this.air.state !== 'running') void this.air.resume().catch(() => undefined);
  }

  /** Until when everything has been planned, on the clock that sounds are played by. */
  get now(): number {
    return this.air?.currentTime ?? 0;
  }
  /** Whether time goes by for it. Phones put it to sleep. */
  get awake(): boolean {
    return this.air?.state === 'running';
  }

  /** Plays something so many seconds from now. */
  play(cue: Cue, after = 0): void {
    const { air } = this;
    if (!air || after < -0.05) return;
    const at = air.currentTime + Math.max(0.005, after);
    if (cue === 'tick') this.tap(at, 2350, 0.05, 0.014);
    else if (cue === 'soon') this.tap(at, 1320, 0.17, 0.034);
    else for (const [hertz, loud, wait, rings] of NOTES[cue]) this.bar(at + wait, hertz, loud, rings);
  }

  /** Somebody stopped, or went somewhere else. */
  hush(): void {
    for (const it of this.coming) it.stop();
    this.coming.clear();
  }

  private later(at: number, ends: number, sources: AudioScheduledSourceNode[]): void {
    const it = {
      at,
      stop: () => {
        for (const s of sources) {
          s.onended = null;
          s.stop();
          s.disconnect();
        }
      },
    };
    this.coming.add(it);
    for (const s of sources) {
      s.start(at);
      s.stop(ends);
    }
    sources[0]!.onended = () => this.coming.delete(it);
  }

  /** A tap on wood. */
  private tap(at: number, hertz: number, loud: number, rings: number): void {
    const air = this.air!;
    const body = new OscillatorNode(air, { frequency: hertz, type: 'sine' });
    const fade = new GainNode(air, { gain: 0 });
    fade.gain.setValueAtTime(loud, at);
    fade.gain.exponentialRampToValueAtTime(1e-4, at + rings * 3.2);
    body.connect(fade).connect(this.out!);
    const hit = new AudioBufferSourceNode(air, { buffer: this.knock! });
    hit.connect(new BiquadFilterNode(air, { type: 'bandpass', frequency: hertz * 1.15, Q: 1.6 })).connect(new GainNode(air, { gain: loud * 1.5 })).connect(this.out!);
    this.later(at, at + rings * 3.4, [body, hit]);
  }

  /** A bar that rings: the note, and what is heard four and ten times higher when it is struck. */
  private bar(at: number, hertz: number, loud: number, rings: number): void {
    const air = this.air!;
    const sources: AudioScheduledSourceNode[] = [];
    for (const [times, share, short] of [[1, 1, 1], [3.94, 0.2, 0.34], [10.2, 0.05, 0.12]] as const) {
      const wave = new OscillatorNode(air, { frequency: hertz * times });
      const fade = new GainNode(air, { gain: 0 });
      fade.gain.setValueAtTime(0, at);
      fade.gain.linearRampToValueAtTime(loud * share, at + 0.003);
      fade.gain.exponentialRampToValueAtTime(1e-4, at + rings * short + 0.02);
      wave.connect(fade).connect(this.out!);
      sources.push(wave);
    }
    this.later(at, at + rings + 0.05, sources);
  }
}
