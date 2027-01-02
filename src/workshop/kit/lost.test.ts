import { describe, expect, it } from 'vitest';
import type { Facts } from './facts';
import { oldPlan, readLog, shrink } from './film';
import { KINDS } from './kind';
import { impossible, longest, lost, type PictureGoal, type Wanted } from './lost';

const photo: Facts = { width: 4032, height: 3024, bits: 8, clear: false, frames: 1, seconds: null, lossy: true, end: null, cut: false, comments: [], how: [] };
const want = (to: PictureGoal, it: Partial<Wanted> = {}): Wanted => ({ to, exact: true, ...it });

describe('what gets lost in a picture', () => {
  it('is nothing, where a format can hold everything', () => {
    for (const to of ['png', 'webp', 'avif', 'jxl'] as const) expect(lost(KINDS.jpeg, photo, true, want(to)), to).toEqual([]);
    expect(lost(KINDS.png, { ...photo, clear: true }, false, want('tiff'))).toEqual([]);
    expect(lost(KINDS.png, photo, false, want('bmp'))).toEqual([]);
    expect(lost(KINDS.gif, { ...photo, frames: 30, clear: true }, false, want('webp'))).toEqual([]);
  });
  it('gets said, where it cannot', () => {
    const says = (from: keyof typeof KINDS, it: Partial<Facts>, noted: boolean, w: Wanted) => lost(KINDS[from], { ...photo, ...it }, noted, w).join(' ');
    expect(says('png', { clear: true }, false, want('jpeg'))).toMatch(/JPEG always.*see-through turns white/);
    expect(says('png', { bits: 16 }, false, want('webp'))).toMatch(/^16 bits/);
    expect(says('jpeg', {}, true, want('tiff'))).toMatch(/camera/);
    expect(says('webp', { frames: 12 }, false, want('png'))).toMatch(/first of its 12/);
    expect(says('ico', { frames: 4, width: 256, height: 256 }, false, want('png'))).toMatch(/largest/);
    expect(says('png', {}, false, want('ico'))).toMatch(/256 pixels long/);
    expect(says('png', { width: 64, height: 64 }, false, want('ico'))).toBe('');
    expect(says('jpeg', {}, false, want('png', { most: 2000 }))).toBe('It shrinks to 2,000 pixels on its longest side.');
    expect(says('jpeg', {}, false, want('png', { most: 9000 }))).toBe('');
    expect(says('gif', { frames: 30, clear: true }, false, want('mp4'))).toMatch(/film.*white/);
    expect(says('raw', { bits: 14 }, true, want('png'))).toMatch(/^What the camera saw/);
    expect(says('raw', { bits: 14 }, true, want('png'))).not.toMatch(/14 bits/);
  });
  it('begins with the end of the picture, if that is not there', () => {
    expect(lost(KINDS.jpeg, { ...photo, cut: true }, false, want('png'))).toEqual(['The end of this picture is missing. It may not have finished downloading.']);
  });
  it('is the place, if somebody wants that', () => {
    expect(lost(KINDS.jpeg, photo, true, want('png', { nowhere: true }))).toEqual(['Where it was taken stays behind.']);
    // All of the notes stay behind in a TIFF, and nobody has to hear that twice.
    expect(lost(KINDS.jpeg, photo, true, want('tiff', { nowhere: true }))).toEqual(['What the camera has written about it stays behind.']);
  });
  it('is every picture but the first, where only one comes out', () => {
    const moving = { ...photo, frames: 3 };
    expect(lost(KINDS.gif, moving, false, want('webp'))).toEqual([]);
    expect(lost(KINDS.gif, moving, false, want('webp', { still: true }))).toEqual(['Only the first of its 3 pictures stays.']);
    expect(lost(KINDS.gif, photo, false, want('webp', { still: true }))).toEqual([]);
  });
  it('knows what does not fit', () => {
    expect(impossible({ ...photo, width: 20000 }, want('webp'))).toMatch(/16,383/);
    expect(impossible({ ...photo, width: 20000 }, want('webp', { most: 4000 }))).toBeNull();
    expect(longest(photo, want('ico'))).toBe(256);
    expect(lost(KINDS.svg, { ...photo, width: 300, height: 200 }, false, want('png', { most: 1024 }))[0]).toMatch(/1,024/);
  });
});

const AVI = `Input #0, avi, from '/in/film':
  Metadata:
    software        : Lavf61
  Duration: 00:01:06.50, start: 0.000000, bitrate: 1301 kb/s
  Stream #0:0: Video: mpeg4 (Simple Profile) (XVID / 0x44495658), yuv420p, 1280x720 [SAR 1:1 DAR 16:9], 1167 kb/s, 30 fps, 30 tbr, 30 tbn
  Stream #0:1: Audio: mp3 (U[0][0][0] / 0x0055), 44100 Hz, mono, fltp, 128 kb/s
At least one output file must be specified`;

describe('old films', () => {
  const facts = readLog(AVI)!;
  it('say what is in them', () => {
    expect(facts).toMatchObject({ seconds: 66.5, width: 1280, height: 720, old: true });
    expect(facts.tracks.map((t) => t.codec)).toEqual(['mpeg4', 'mp3']);
    expect(facts.tracks[0]!.text).toBe('MPEG-4 (DivX, Xvid), 1280 × 720, 30 pictures a second');
    expect(readLog('/in/film: Invalid data found when processing input')).toBeNull();
  });
  it('move into another box as they are, if they fit', () => {
    for (const to of ['mp4', 'mov', 'mkv'] as const) {
      const plan = oldPlan(facts, to, 'exact');
      expect(plan.loses, to).toEqual([]);
      expect(plan.args.filter((a) => a === 'copy'), to).toHaveLength(2);
    }
    expect(oldPlan(facts, 'mp3', 'exact')).toMatchObject({ possible: true, loses: ['Only the sound stays.'] });
  });
  it('get saved again if they do not, or if everybody should be able to play them', () => {
    const easy = oldPlan(facts, 'mp4', 'anywhere');
    expect(easy.args).toContain('libx264');
    expect(easy.loses).toEqual(['The picture has to be saved again, because not everything can play MPEG-4 (DivX, Xvid).']);
    expect(oldPlan(facts, 'wav', 'exact').args).toContain('pcm_s16le');
    // A recording from a studio has more bits, and none of them should get lost.
    const studio = readLog("Input #0, flac, from '/in/film':\n  Duration: 00:00:03.00, start: 0.000000, bitrate: 1500 kb/s\n  Stream #0:0: Audio: flac, 96000 Hz, stereo, s32 (24 bit)\n")!;
    expect(oldPlan(studio, 'wav', 'exact')).toMatchObject({ loses: [], args: expect.arrayContaining(['pcm_s24le']) as string[] });
    expect(oldPlan({ ...facts, tracks: facts.tracks.slice(0, 1) }, 'mp3', 'exact')).toMatchObject({ possible: false, never: true });
  });
  it('have even sizes', () => {
    expect(shrink(1921, 1081)).toEqual([1922, 1082]);
    expect(shrink(1920, 1080, 480)).toEqual([480, 270]);
    expect(shrink(1080, 1920, 1000)).toEqual([562, 1000]);
  });
});
