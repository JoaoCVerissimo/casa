/** What there is to hear while somebody trains, and where to turn it down. */
import { choice, h, tick } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { Sound, type Loud } from '../training/sound';

const kept = keep<{ loud: Loud; voice: boolean }>('sound', { loud: 'soft', voice: false }, 'gym');
export const sound = new Sound();
sound.level = kept.loud;

/** Says something out loud, for whoever lies on the floor and cannot see the screen. */
export function say(text: string): void {
  if (!kept.voice || !('speechSynthesis' in window)) return;
  // Only the voice. The sounds for the next seconds are on their way already.
  speechSynthesis.cancel();
  const it = new SpeechSynthesisUtterance(text);
  it.lang = 'en-GB';
  it.volume = kept.loud === 'loud' ? 1 : 0.7;
  speechSynthesis.speak(it);
}
export function hush(): void {
  sound.hush();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Set while somebody trains, because then there is something to hear already. `now` is what the voice would say about it. */
export const training = { on: false, now: '' };

/** There is only one of these. It goes wherever it is needed. */
export const settings = h('div', { class: 'row noise' },
  choice<Loud>('Sounds', [['off', 'Off'], ['soft', 'Soft'], ['loud', 'Loud']], kept.loud, (loud) => {
    kept.loud = sound.level = loud;
    sound.open();
    if (training.on) return;
    // A small taste of it: two seconds, the last one, and off you go.
    sound.hush();
    (['tick', 'tick', 'soon', 'go'] as const).forEach((cue, i) => sound.play(cue, 0.12 + i * 0.6));
  }, true).el,
  'speechSynthesis' in window && tick('Say what to do', kept.voice, (on) => {
    kept.voice = on;
    // Never an example. Whoever lies on the floor does what they hear.
    if (on) say(training.on ? training.now : 'I will tell you what to do.');
    else hush();
  }).el,
);
