import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { contrast } from '../../../test/contrast';
import { linked } from '../../lib/youtube';
import type { Written } from './index';

/**
 * Whoever adds a record finds out in here whether something is missing, before anybody hears it. Every
 * folder gets the same questions. CONTRIBUTING.md says how to add one.
 */
const here = fileURLToPath(new URL('.', import.meta.url));
const folders = readdirSync(here, { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name);
const MB = 1024 * 1024;

describe('the records', () => {
  it('has the one that lies on the player at first', async () => {
    const index = readFileSync(`${here}index.ts`, 'utf8');
    expect(folders).toContain(/FIRST = '(.+)'/.exec(index)![1]);
  });
});

describe.each(folders)('%s', (id) => {
  const folder = `${here}${id}/`;
  const files = readdirSync(folder).filter((f) => !f.startsWith('.'));
  const it_ = JSON.parse(readFileSync(`${folder}record.json`, 'utf8')) as Written;
  const tracks = it_.sides.flat();
  const cover = files.find((f) => /^cover\.(jpg|png|webp|avif)$/.test(f));
  /** YouTube plays it, so there is no sound in the folder. */
  const film = !!tracks[0]?.youtube;

  it('says what it is', () => {
    // The folder is also the address.
    expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const key of ['title', 'artist', 'text', 'from'] as const) expect(it_[key], key).toMatch(/\S/);
    expect(it_.title.length).toBeLessThanOrEqual(60);
    expect(it_.year).toMatch(/^\d{4}$/);
    expect(it_.added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(it_.added).toISOString().slice(0, 10)).toBe(it_.added);
    expect([33, 45]).toContain(it_.speed);
    const known = ['title', 'artist', 'year', 'added', 'text', 'speed', 'vinyl', 'label', 'ink', 'sides', 'from', 'rights', 'source'];
    expect(Object.keys(it_).filter((key) => !known.includes(key))).toEqual([]);
  });

  it('says why it may be here', () => {
    // Music belongs to somebody. One sentence is enough, but there has to be one.
    expect(it_.rights.length).toBeGreaterThan(25);
    if (it_.source) expect(it_.source).toMatch(/^https:\/\//);
  });

  it('has a label that can be read', () => {
    for (const key of ['vinyl', 'label', 'ink'] as const) expect(it_[key], key).toMatch(/^#[0-9a-f]{6}$/i);
    expect(contrast(it_.label, it_.ink)).toBeGreaterThan(3.5);
  });

  it.skipIf(film && !cover)('has a square cover that does not take long to load', async () => {
    // Films get one drawn if they have none. Whatever is on the cover of the real record belongs to somebody.
    expect(cover).toBeDefined();
    const { width, height } = await sharp(folder + cover!).metadata();
    expect(width / height).toBeCloseTo(1, 1);
    expect(width).toBeGreaterThanOrEqual(600);
    expect(statSync(folder + cover!).size).toBeLessThan(0.4 * MB);
  });

  it('has one side or two, with music on them', async () => {
    expect([1, 2]).toContain(it_.sides.length);
    for (const side of it_.sides) {
      expect(side.length).toBeGreaterThan(0);
      expect(side.length).toBeLessThanOrEqual(12);
      // A long-playing record can hold about half an hour.
      expect(side.reduce((sum, t) => sum + t.seconds, 0)).toBeLessThan(35 * 60);
    }
    // Nothing is missing, and nothing lies around that nobody can hear.
    expect(files.toSorted()).toEqual([cover, 'record.json', ...tracks.map((t) => t.file)].filter(Boolean).toSorted());
  });

  it.skipIf(!film)('has nothing but films on it, and says what they are called on YouTube', () => {
    for (const { title, seconds, file, youtube } of tracks) {
      expect(file, title).toBeUndefined();
      // The end of the address: youtube.com/watch?v=…
      expect(linked(`https://www.youtube.com/watch?v=${youtube}`)?.id, title).toBe(youtube);
      expect(seconds).toBeGreaterThan(1);
    }
  });

  it.skipIf(film).each(tracks)('plays "$title" for as long as it says', async ({ title, seconds, file }) => {
    expect(title).toMatch(/\S/);
    expect(file).toMatch(/\.(mp3|m4a|ogg|opus|flac|wav)$/);
    expect(statSync(folder + file!).size).toBeLessThan(20 * MB);
    const input = new Input({ source: new BufferSource(readFileSync(folder + file!)), formats: ALL_FORMATS });
    const track = await input.getPrimaryAudioTrack();
    expect(track).not.toBeNull();
    expect(Math.abs((await track!.computeDuration()) - seconds)).toBeLessThan(0.5);
    input.dispose();
  });
});
