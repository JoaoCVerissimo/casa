import { Plainly } from '../../lib/plainly';

/** What there is to know about recording that does not need a camera: which format to take, and what to say when it does not work. */

export type What = 'screen' | 'camera' | 'voice';

/** An MP4 plays nearly everywhere. But if its picture changes size on the way, some browsers give up. A WebM does not mind. */
const MP4 = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,opus'];
const WEBM = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const SOUND = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];

/** The best format this browser can write. `steady` is when the picture keeps its size. An empty one leaves it to the browser. */
export function formatFor(what: What, steady: boolean, can: (type: string) => boolean): string {
  const all = what === 'voice' ? SOUND : steady ? [...MP4, 'video/mp4', ...WEBM] : [...WEBM, ...MP4, 'video/mp4'];
  return all.find(can) ?? '';
}

/** How many bits a second a picture of this size should get. What browsers take by themselves makes small letters hard to read. */
export const bitsFor = (width: number, height: number): number => Math.round(Math.min(20e6, Math.max(2.5e6, width * height * 3.5)));

/** Which kind of file it is, and how its name ends. It only says what it really is, and not which codecs are in it. */
export function boxOf(type: string, what: What): { kind: 'mp4' | 'webm' | 'm4a' | 'ogg'; end: string; mime: string } {
  const mime = type.split(';')[0]!.trim().toLowerCase();
  const sound = what === 'voice';
  if (mime.endsWith('/mp4')) return sound ? { kind: 'm4a', end: 'm4a', mime: 'audio/mp4' } : { kind: 'mp4', end: 'mp4', mime: 'video/mp4' };
  if (mime.endsWith('/ogg')) return { kind: 'ogg', end: 'ogg', mime: 'audio/ogg' };
  return { kind: 'webm', end: 'webm', mime: sound ? 'audio/webm' : 'video/webm' };
}

/** Screen 2027-01-02 at 00.45, which can be a name on every computer, and stands in the right order. */
export function nameFor(what: What, at: Date): string {
  const two = (v: number) => String(v).padStart(2, '0');
  return `${{ screen: 'Screen', camera: 'Camera', voice: 'Voice' }[what]} ${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} at ${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())}`;
}

/** Counts how long something has been going on, without the breaks. */
export class Watch {
  private done = 0;
  private since: number | null = null;
  go(now: number): void {
    this.since ??= now;
  }
  rest(now: number): void {
    this.done = this.at(now);
    this.since = null;
  }
  /** In milliseconds. */
  at(now: number): number {
    return this.done + (this.since === null ? 0 : now - this.since);
  }
}

const NAMES = { screen: 'screen', camera: 'camera', voice: 'microphone' } as const;

/** What to say when a device does not come. Browsers have a name for each reason, and it is the same everywhere. */
export function refused(e: unknown, what: What): Plainly | null {
  const name = e instanceof Error || e instanceof DOMException ? e.name : '';
  const it = NAMES[what];
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new Plainly(what === 'screen'
      ? 'Nothing was recorded, because nobody picked a screen, or this computer does not let the browser see it. If you did pick one: in the settings of your computer, under privacy, there is a list of programs that may record the screen.'
      : `Nothing was recorded. The ${it} stays off, because you said no, or because your browser does not ask any more. If you have changed your mind: next to the address of this page is where it can be allowed.`);
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return new Plainly(`Nothing was recorded, because I cannot find a ${it} here. If there is one, is it plugged in?`);
  if (name === 'NotReadableError' || name === 'AbortError') return new Plainly(`Nothing was recorded. There is a ${it}, but it does not answer. Maybe another program is using it.`);
  return null;
}

/** Why a browser cannot record this at all, or null if it can. */
export function missing(what: What, has: { devices: boolean; screen: boolean; recorder: boolean }, device: 'iphone' | 'phone' | 'computer'): string | null {
  if (what === 'screen' && !has.screen && device === 'iphone') return 'No web page can record the screen of an iPhone or an iPad. But the device can do it by itself: there is a button for it in the Control Centre, called Screen Recording. What it records ends up in your photos.';
  if (what === 'screen' && !has.screen && device === 'phone') return 'On a phone, no web page can record the screen. Most of them can do it by themselves: look for a screen recorder in the quick settings, which you pull down from the top.';
  if (!has.recorder || !has.devices) return 'This browser cannot record anything. A newer one can.';
  if (what === 'screen' && !has.screen) return 'This browser cannot record the screen. Another one on a computer can.';
  return null;
}
