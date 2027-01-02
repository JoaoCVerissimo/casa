/**
 * Listens to the piano that somebody has at home, with the microphone. What it hears stays in a quarter of a second
 * of memory, gets looked at, and is gone. Nothing is recorded, and nothing is sent anywhere.
 */
import { hub } from './hub';
import { Hearing } from './sound/pitch.ts';

/** How much of the sound it looks at, in seconds. */
const LONG = 0.25;

/** Asks for the microphone, and gives back how to let go of it again. */
export async function listen(level: (loud: number) => void): Promise<() => void> {
  // An iPhone wants to know what the sound is for. If a record has said it is only for playing, there is no microphone.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  const before = session?.type;
  const give = () => {
    if (session && before) session.type = before;
  };
  if (session) session.type = 'play-and-record';
  // What makes a telephone call better makes a piano worse.
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).catch((why: unknown) => {
    give();
    throw why;
  });
  const context = new AudioContext();
  void context.resume();
  const look = new AnalyserNode(context, { fftSize: 16_384 });
  context.createMediaStreamSource(stream).connect(look);
  const all = new Float32Array(look.fftSize);
  const hearing = new Hearing(context.sampleRate);
  const many = Math.min(all.length, Math.round(context.sampleRate * LONG));
  let up = 0;
  let key = -1;
  const clock = window.setInterval(() => {
    look.getFloatTimeDomainData(all);
    const x = all.subarray(all.length - many);
    let most = 0;
    for (let i = x.length - 1024; i < x.length; i++) most = Math.max(most, Math.abs(x[i]!));
    level(most);
    const now = context.currentTime;
    const it = hearing.hear(x, now);
    if (!it) return;
    if (key >= 0) hub.release(key);
    clearTimeout(up);
    key = it.key;
    hub.press(key, 0.6, 'ear', performance.now() - (now - it.at) * 1000);
    // It hears when a note begins. When it ends does not matter to anybody here.
    up = window.setTimeout(() => hub.release(key), 350);
  }, 16);
  return () => {
    clearInterval(clock);
    clearTimeout(up);
    if (key >= 0) hub.release(key);
    for (const track of stream.getTracks()) track.stop();
    void context.close();
    give();
  };
}
