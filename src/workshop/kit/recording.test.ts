import { expect, test } from 'vitest';
import { bitsFor, boxOf, formatFor, missing, nameFor, refused, Watch } from './recording';

const all = () => true;
const only = (...some: RegExp[]) => (type: string) => some.some((it) => it.test(type));

test('takes an MP4 if the picture keeps its size, and a WebM if it may not', () => {
  expect(formatFor('camera', true, all)).toMatch(/^video\/mp4;codecs=avc1/);
  expect(formatFor('screen', false, all)).toMatch(/^video\/webm/);
  expect(formatFor('voice', true, all)).toMatch(/^audio\/mp4/);
});

test('takes what there is, if there is not much', () => {
  // Safari was like this for years, and Firefox still is.
  const [safari, firefox] = [only(/mp4/), only(/^video\/webm;codecs=vp8|^video\/webm$|^audio\/(webm|ogg);codecs=opus/)];
  for (const steady of [true, false]) {
    expect(formatFor('screen', steady, safari)).toMatch(/^video\/mp4/);
    expect(formatFor('camera', steady, firefox)).toBe('video/webm;codecs=vp8,opus');
  }
  expect(formatFor('voice', true, firefox)).toBe('audio/webm;codecs=opus');
  expect(formatFor('voice', true, () => false)).toBe('');
});

test('calls a file what it is', () => {
  expect(boxOf('video/mp4;codecs=avc1.640033,mp4a.40.2', 'camera')).toEqual({ kind: 'mp4', end: 'mp4', mime: 'video/mp4' });
  expect(boxOf('audio/mp4', 'voice')).toEqual({ kind: 'm4a', end: 'm4a', mime: 'audio/mp4' });
  expect(boxOf('video/webm; codecs="vp9,opus"', 'screen')).toEqual({ kind: 'webm', end: 'webm', mime: 'video/webm' });
  expect(boxOf('audio/webm;codecs=opus', 'voice')).toMatchObject({ end: 'webm', mime: 'audio/webm' });
  expect(boxOf('audio/ogg;codecs=opus', 'voice')).toMatchObject({ end: 'ogg' });
  expect(nameFor('voice', new Date(2027, 0, 2, 0, 45, 9))).toBe('Voice 2027-01-02 at 00.45.09');
});

test('gives a large picture more bits, but not without end', () => {
  expect(bitsFor(320, 240)).toBe(2.5e6);
  expect(bitsFor(1920, 1080)).toBe(7_257_600);
  expect(bitsFor(5120, 2880)).toBe(20e6);
});

test('the breaks do not count', () => {
  const it = new Watch();
  expect(it.at(50)).toBe(0);
  it.go(100);
  it.go(200);
  expect(it.at(1100)).toBe(1000);
  it.rest(1100);
  expect(it.at(9000)).toBe(1000);
  it.rest(9500);
  it.go(10_000);
  expect(it.at(10_500)).toBe(1500);
});

test('has an answer for everything browsers say when a device does not come', () => {
  const e = (name: string) => Object.assign(new Error('something only a programmer understands'), { name });
  expect(refused(e('NotAllowedError'), 'camera')!.message).toContain('you said no');
  expect(refused(e('NotAllowedError'), 'screen')!.message).toContain('nobody picked a screen');
  expect(refused(e('NotFoundError'), 'voice')!.message).toContain('cannot find a microphone');
  expect(refused(e('NotReadableError'), 'camera')!.message).toContain('another program');
  for (const name of ['NotAllowedError', 'NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError']) for (const what of ['screen', 'camera', 'voice'] as const) expect(refused(e(name), what)!.message).toMatch(/^Nothing was recorded/);
  expect(refused(e('TypeError'), 'camera')).toBeNull();
});

test('says what a browser cannot do, and only then', () => {
  const yes = { devices: true, screen: true, recorder: true };
  for (const what of ['screen', 'camera', 'voice'] as const) expect(missing(what, yes, 'computer')).toBeNull();
  expect(missing('screen', { ...yes, screen: false }, 'iphone')).toContain('Control Centre');
  expect(missing('screen', { ...yes, screen: false }, 'phone')).toContain('quick settings');
  expect(missing('camera', { ...yes, screen: false }, 'iphone')).toBeNull();
  expect(missing('voice', { ...yes, recorder: false }, 'computer')).toContain('cannot record anything');
});
