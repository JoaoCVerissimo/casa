import { carry, type Desk, type Hand } from '../desk';
import { Awake } from '../../casa/awake';
import { choice, field, fill, h, key, tick } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { twice } from '../../casa/twice';
import { bytes } from '../../lib/numbers';
import { Plainly, told } from '../../lib/plainly';
import { bar } from '../kit/bar';
import { save } from '../kit/files';
import { clock } from '../kit/moments';
import { bitsFor, boxOf, formatFor, missing, nameFor, refused, Watch, type What } from '../kit/recording';
import { films } from '../kit/workers';
import type { RecorderNews } from '../things/recorder';

/** What is going on. Nothing is switched on while it is `idle`. */
type State = 'idle' | 'asking' | 'counting' | 'recording' | 'paused' | 'finishing';

const DEVICE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/^Apple/.test(navigator.vendor) && navigator.maxTouchPoints > 1) ? 'iphone' : /Android|Mobile/.test(navigator.userAgent) ? 'phone' : 'computer';
/** Phones say that they can record the screen as well. But then an iPhone never asks anybody, and Android always says no. */
const HAS = { devices: !!navigator.mediaDevices?.getUserMedia, screen: DEVICE === 'computer' && !!navigator.mediaDevices?.getDisplayMedia, recorder: 'MediaRecorder' in window };
/** Below that, there is nothing to hear. Even a quiet room is louder. */
const SILENCE = 0.002;

export function mount({ body, tell }: Desk<RecorderNews>): Hand {
  const my = keep('recorder', { what: (HAS.screen ? 'screen' : 'camera') as What, voice: true, sound: true, count: true, side: 'user' as 'user' | 'environment' });
  let state: State = 'idle';
  /** Changes with every recording, so that whatever comes too late knows that nobody wants it any more. */
  let turn = 0;
  /** Whoever stopped it did so in here, and the key they used is gone. */
  let lost = false;
  /** Everything that has to be switched off afterwards. */
  let streams: MediaStream[] = [];
  let sounds: AudioContext | null = null;
  let ear: AnalyserNode | null = null;
  let recorder: MediaRecorder | null = null;
  let watch = new Watch();
  let tick_ = 0;
  const awake = new Awake();
  /** Recordings that nobody has saved yet. */
  const loose = new Set<object>();

  /* What to record ------------------------------------------------------------------------------ */

  const what = choice<What>('What to record', [['screen', 'The screen'], ['camera', 'The camera'], ['voice', 'Only my voice']], my.what, (v) => {
    my.what = v;
    fill(says);
    show();
  });
  const voice = tick('My voice as well', my.voice, (on) => {
    my.voice = on;
    show();
  });
  const sound = tick('With sound', my.sound, (on) => {
    my.sound = on;
    show();
  });
  const count = tick('Count to three first', my.count, (on) => (my.count = on));
  const side = choice<'user' | 'environment'>('Which camera', [['user', 'Towards me'], ['environment', 'Away from me']], my.side, (v) => (my.side = v), true);
  /** Browsers only say what the devices are called once somebody has allowed one of them. */
  const devices = (['videoinput', 'audioinput'] as const).map((kind) => {
    const select = h('select');
    return { kind, select, el: field(kind === 'videoinput' ? 'Camera' : 'Microphone', select), many: false };
  });
  const [cameras, microphones] = devices as [(typeof devices)[0], (typeof devices)[0]];
  async function named(): Promise<void> {
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    for (const it of devices) {
      const some = all.filter((d) => d.kind === it.kind && d.label);
      const was = it.select.value;
      it.many = some.length > 1;
      fill(it.select, some.map((d) => h('option', { value: d.deviceId, selected: d.deviceId === was }, d.label)));
    }
    show();
  }

  /* What there is to see while it goes on ------------------------------------------------------- */

  const screen = h('video', { playsInline: true, muted: true, autoplay: true, 'aria-label': 'What is being recorded' });
  const number = h('strong', { class: 'counting', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'projected' }, screen, number);
  const level = h('i');
  const meter = h('div', { class: 'loudness', 'aria-hidden': 'true' }, level);
  const since = h('span', { class: 'since' });
  const word = h('span');
  const sign = h('p', { class: 'on-air' }, h('i', { class: 'lamp', 'aria-hidden': 'true' }), word, since);
  const quiet = h('p', { class: 'problem', 'aria-live': 'polite' });
  const go = key('Record', () => void begin());
  go.classList.add('large');
  const rest = key('Pause', () => (state === 'paused' ? goOn() : pause()));
  const stop = key('Stop', () => end());
  const cannot = h('p', { 'aria-live': 'polite' });
  const says = h('div', { class: 'stack', 'aria-live': 'polite' });
  const progress = bar();
  const takes = h('ol', { class: 'found takes', 'aria-label': 'What you have recorded' });
  const settings = h('div', { class: 'stack' }, h('div', { class: 'row ticks' }, voice.el, sound.el, count.el), side.el, h('div', { class: 'row' }, cameras.el, microphones.el));

  const live = () => state === 'recording' || state === 'paused';
  function show(): void {
    const why = missing(my.what, HAS, DEVICE);
    const idle = state === 'idle';
    what.el.disabled = !idle;
    settings.hidden = !idle || !!why;
    voice.el.hidden = my.what !== 'screen';
    sound.el.hidden = my.what !== 'camera';
    side.el.hidden = my.what !== 'camera' || DEVICE === 'computer';
    cameras.el.hidden = my.what !== 'camera' || DEVICE !== 'computer' || !cameras.many;
    // Nobody has to pick a microphone that stays off.
    microphones.el.hidden = !microphones.many || !{ screen: my.voice, camera: my.sound, voice: true }[my.what];
    fill(cannot, why);
    cannot.hidden = !why;
    go.hidden = !idle || !!why;
    stage.hidden = my.what === 'voice' || !(live() || state === 'counting');
    meter.hidden = !live() || !ear;
    sign.hidden = idle || state === 'finishing';
    sign.classList.toggle('on', state === 'recording');
    fill(word, state === 'recording' ? 'Recording' : state === 'paused' ? 'Paused' : state === 'counting' ? 'Begins in a moment' : 'Your browser asks you whether I may');
    since.hidden = !live();
    fill(rest, state === 'paused' ? 'Go on' : 'Pause');
    rest.hidden = !live();
    stop.hidden = idle || state === 'finishing';
    fill(stop, live() ? 'Stop' : 'Never mind');
    // Whoever records the screen is somewhere else meanwhile. Then the tab is all they see of this page.
    const title = document.title.replace(/^(●|❙❙) /, '');
    document.title = state === 'recording' ? `● ${title}` : state === 'paused' ? `❙❙ ${title}` : title;
  }
  function become(next: State): void {
    const was = state;
    state = next;
    show();
    if (live() || (was !== 'idle' && next === 'idle')) tell({ on: next === 'recording' ? 'recording' : next === 'paused' ? 'paused' : 'off' });
  }

  /* Beginning ----------------------------------------------------------------------------------- */

  async function ask(mine: number): Promise<{ picture: MediaStreamTrack | null; sounds: MediaStreamTrack[] }> {
    /** Nobody may be there any more by the time somebody has said yes. */
    const got = async (kind: What, coming: Promise<MediaStream>): Promise<MediaStream> => {
      const stream = await coming.catch((e: unknown) => {
        throw refused(e, kind) ?? e;
      });
      if (mine !== turn) {
        for (const t of stream.getTracks()) t.stop();
        throw new Plainly('');
      }
      streams.push(stream);
      return stream;
    };
    const chosen = ({ el, select }: (typeof devices)[0]): MediaTrackConstraints => (el.hidden || !select.value ? {} : { deviceId: { ideal: select.value } });
    const media = navigator.mediaDevices;
    if (my.what === 'screen') {
      // The screen first: browsers only let somebody ask for that right after a key was pressed.
      const shown = await got('screen', media.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: true }));
      const said = my.voice ? await got('voice', media.getUserMedia({ audio: chosen(microphones) })) : null;
      return { picture: shown.getVideoTracks()[0]!, sounds: [...shown.getAudioTracks(), ...(said?.getAudioTracks() ?? [])] };
    }
    if (my.what === 'voice') return { picture: null, sounds: (await got('voice', media.getUserMedia({ audio: chosen(microphones) }))).getAudioTracks() };
    const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    const stream = await got('camera', media.getUserMedia({ video: { ...size, ...(DEVICE === 'computer' ? chosen(cameras) : { facingMode: my.side }) }, audio: my.sound && chosen(microphones) }));
    return { picture: stream.getVideoTracks()[0]!, sounds: stream.getAudioTracks() };
  }

  /** Several sounds become one, because a recorder only takes the first. And it listens whether there is any. */
  function mixed(tracks: MediaStreamTrack[]): MediaStreamTrack | null {
    if (!tracks.length) return null;
    sounds = new AudioContext();
    void sounds.resume().catch(() => {});
    ear = new AnalyserNode(sounds, { fftSize: 1024 });
    const out = sounds.createMediaStreamDestination();
    for (const track of tracks) {
      const from = sounds.createMediaStreamSource(new MediaStream([track]));
      from.connect(ear);
      from.connect(out);
    }
    // Without a detour there is nothing that could get lost on it.
    return tracks.length === 1 ? tracks[0]! : out.stream.getAudioTracks()[0]!;
  }

  async function begin(): Promise<void> {
    if (state !== 'idle') return;
    const mine = ++turn;
    const kind = my.what;
    fill(says);
    fill(quiet);
    become('asking');
    stop.focus();
    try {
      const { picture, sounds: heard } = await ask(mine);
      void named();
      const track = mixed(heard);
      if (picture) {
        screen.srcObject = new MediaStream([picture]);
        // Some browsers wait for a word, although it says that it may begin.
        void screen.play().catch(() => {});
      }
      // Whoever stops sharing with the browser's own button is done here as well. The same goes for a camera that gets unplugged.
      for (const t of picture ? [picture] : heard) t.addEventListener('ended', () => mine === turn && end());
      if (my.count) {
        become('counting');
        for (let n = 3; n && mine === turn; n--) {
          fill(number, n);
          await new Promise((next) => setTimeout(next, 1000));
        }
        fill(number);
        if (mine !== turn) return;
      }
      // Several sounds need somebody who mixes them, and on a slow computer it takes Firefox two seconds until it can. There is nothing to record before that.
      if (heard.length > 1) await Promise.race([sounds?.resume().catch(() => {}), new Promise((next) => setTimeout(next, 5000))]);
      if (mine !== turn) return;
      const { width = 1280, height = 720, displaySurface } = picture?.getSettings() ?? {};
      // A window can be made larger, and a phone can be turned around. A whole screen stays as it is.
      const steady = kind === 'screen' ? displaySurface === 'monitor' : DEVICE === 'computer';
      const type = formatFor(kind, steady, (t) => MediaRecorder.isTypeSupported(t));
      const stream = new MediaStream([picture, track].filter((t) => t !== null));
      record(new MediaRecorder(stream, { ...(type && { mimeType: type }), ...(picture && { videoBitsPerSecond: bitsFor(width, height) }), audioBitsPerSecond: 160_000 }), kind, mine);
      awake.on = true;
    } catch (e) {
      // Somebody has pressed “Never mind”, or left.
      if (mine !== turn) return;
      release();
      become('idle');
      fill(says, h('p', { class: 'problem' }, told(e)));
      go.focus();
    }
  }

  function record(it: MediaRecorder, kind: What, mine: number): void {
    recorder = it;
    watch = new Watch();
    const parts: Blob[] = [];
    const at = new Date();
    let broken = false;
    it.ondataavailable = ({ data }) => void (data.size && parts.push(data));
    it.onerror = () => {
      broken = true;
      end();
    };
    it.onstop = () => void finish(new Blob(parts, { type: it.mimeType || parts[0]?.type }), kind, at, watch.at(performance.now()) / 1000, broken);
    // A piece every second. So whatever goes wrong, only the last one is lost, and a browser can put the others onto the disk.
    it.start(1000);
    watch.go(performance.now());
    become('recording');
    addEventListener('beforeunload', wait);
    let silent = performance.now();
    const wave = new Float32Array(1024);
    clearInterval(tick_);
    const look = () => {
      if (mine !== turn) return;
      const now = performance.now();
      fill(since, clock(Math.floor(watch.at(now) / 1000)).replace(/\.0$/, ''));
      if (!ear) return;
      ear.getFloatTimeDomainData(wave);
      const loud = wave.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
      // Ears count in steps, and not in numbers: 60 of them from silence to as loud as it gets.
      level.style.width = `${Math.round(Math.max(0, 1 + (20 * Math.log10(loud || 1e-6)) / 60) * 100)}%`;
      if (loud > SILENCE || state !== 'recording' || kind === 'screen') silent = now;
      const nothing = now - silent > 4000;
      if (nothing !== !!quiet.textContent) fill(quiet, nothing && 'I do not hear anything. Is the microphone switched on?');
    };
    look();
    tick_ = window.setInterval(look, 120);
  }

  /* While it goes on ---------------------------------------------------------------------------- */

  function pause(): void {
    if (state !== 'recording' || recorder?.state !== 'recording') return;
    recorder.pause();
    watch.rest(performance.now());
    become('paused');
  }
  function goOn(): void {
    if (state !== 'paused' || recorder?.state !== 'paused') return;
    recorder.resume();
    watch.go(performance.now());
    become('recording');
  }

  /** Switches everything off, at once. */
  function release(): void {
    clearInterval(tick_);
    for (const stream of streams) for (const t of stream.getTracks()) t.stop();
    streams = [];
    screen.srcObject = null;
    void sounds?.close().catch(() => {});
    awake.on = false;
    sounds = ear = recorder = null;
    fill(quiet);
    fill(number);
  }

  function end(): void {
    if (state === 'idle' || state === 'finishing') return;
    const [was, it] = [state, recorder];
    turn++;
    if (!it || (was !== 'recording' && was !== 'paused')) {
      release();
      return become('idle');
    }
    if (was === 'recording') watch.rest(performance.now());
    // The key that was just pressed is about to go, and whoever uses a keyboard with it. They get another one in a moment.
    lost = body.contains(document.activeElement);
    become('finishing');
    // When its tracks have ended, it may have stopped by itself. Then it has said so, or is about to.
    if (it.state !== 'inactive') it.stop();
    release();
  }

  /* Afterwards ---------------------------------------------------------------------------------- */

  /**
   * What comes out of a recorder is written as it goes, so at the beginning it can't say how long it is going to be. Many
   * players then show no length, and nobody can wind it forward. So the same picture and the same sound go into a new box.
   */
  async function finish(raw: Blob, kind: What, at: Date, took: number, broken: boolean): Promise<void> {
    progress.go('Almost done…');
    const box = boxOf(raw.type, kind);
    let blob = new Blob([raw], { type: box.mime });
    let seconds = 0;
    try {
      if (!raw.size) throw new Plainly('Nothing was recorded. It was over before there was a first picture or sound.');
      const made = await films.do('clean', [blob, box.kind], progress.at).catch(() => null);
      const facts = made && (await films.do('lookAt', [made]).catch(() => null));
      if (made && facts?.seconds) [blob, seconds] = [new Blob([made], { type: box.mime }), facts.seconds];
      add(blob, `${nameFor(kind, at)}.${box.end}`, kind, seconds || took, !seconds);
      if (broken) fill(says, h('p', { class: 'problem' }, 'The browser has stopped by itself, before you did. This is everything up to then.'));
    } catch (e) {
      fill(says, h('p', { class: 'problem' }, told(e)));
    }
    progress.stop();
    become('idle');
    wait.update();
  }

  function add(blob: Blob, name: string, kind: What, seconds: number, raw: boolean): void {
    const file = new File([blob], name, { type: blob.type });
    const url = URL.createObjectURL(file);
    const play = kind === 'voice' ? h('audio', { controls: true, src: url, 'aria-label': name }) : h('video', { controls: true, playsInline: true, src: url, 'aria-label': name });
    const kept = h('small', null);
    const shares = matchMedia('(hover: none)').matches && navigator.canShare?.({ files: [file] });
    const done = (text: string) => {
      loose.delete(li);
      wait.update();
      fill(kept, text);
    };
    const first = key('Save', () => {
      save(file, name);
      done('You have saved this one.');
    });
    const li: HTMLLIElement = h('li', null,
      play,
      h('div', { class: 'row' },
        h('p', null, h('strong', null, name), h('small', null, `${clock(Math.round(seconds))}`.replace(/\.0$/, ''), ', ', bytes(file.size)), kept),
        h('div', { class: 'row chips' }, first,
          shares && key('Share', () => void navigator.share({ files: [file] }).then(() => done('You have shared this one.')).catch(() => {}), true),
          twice('Throw away', 'Really? It is not saved', () => loose.has(li), () => {
            play.removeAttribute('src');
            li.remove();
            loose.delete(li);
            wait.update();
            // So that whoever uses the keyboard does not have to begin at the top again.
            go.focus();
            setTimeout(() => URL.revokeObjectURL(url), 120_000);
          })),
      ),
      raw && h('p', null, 'It does not know how long it is, and I could not teach it. It plays from the beginning to the end, but some players cannot wind it forward.'),
      h('p', { class: 'source' }, 'Take it along: ', carry('cut', [file], 'to cut something off'), ', or ', carry('convert', [file], 'into another format'), '.'),
    );
    loose.add(li);
    takes.prepend(li);
    takes.hidden = false;
    // Now there is something to decide, and this is the first thing most people want.
    if (lost && (document.activeElement === document.body || body.contains(document.activeElement))) first.focus();
    lost = false;
  }

  /** Whoever closes the page gets asked whether they mean it, as long as something would be lost. */
  const wait = Object.assign((e: Event) => e.preventDefault(), { update: () => (loose.size || state !== 'idle' ? addEventListener('beforeunload', wait) : removeEventListener('beforeunload', wait)) });
  addEventListener('pagehide', release);

  fill(body, what.el, settings, cannot, h('div', { class: 'stack' }, stage, sign, meter, quiet), h('div', { class: 'row' }, go, rest, stop), says, progress.el, takes,
    h('p', { class: 'source' }, 'Nothing is switched on before you press the key, and everything is switched off as soon as you stop, or leave this sheet. What you record stays in this browser until you save it. Ask the others first, if somebody else can be seen or heard.'));
  show();
  return {
    here(on) {
      if (on) return;
      const was = live();
      end();
      if (was) fill(says, h('p', null, 'I have stopped when you left. This is what there was until then.'));
      for (const it of takes.querySelectorAll<HTMLMediaElement>('video, audio')) it.pause();
    },
  };
}
