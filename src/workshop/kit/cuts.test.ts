import { readFileSync } from 'node:fs';
import { EncodedPacketSink } from 'mediabunny';
import { expect, it } from 'vitest';
import { begins, cut, terms } from './cuts';
import { openFilm } from './films';
import { boxed } from './labels';

const film = (name: string) => new Blob([readFileSync(new URL(`../../../test/files/${name}`, import.meta.url))]);

it('begins with the last whole picture before the moment somebody wants', async () => {
  const six = film('six.mp4');
  expect(await Promise.all([0, 1.9, 2, 3.7, 5.99].map((at) => begins(six, at)))).toEqual([0, 0, 2, 2, 4]);
});

it('says before it cuts what a film is going to lose, and is right about it', async () => {
  const phone = film('phone.mov');
  expect((await terms(phone, 'mov', 1))!.loses).toEqual([]);
  const values = async (file: Blob) => (await boxed(file)).labels.filter((l) => l.name.startsWith('com.apple')).map((l) => l.value).sort();
  const made = await cut(phone, 'mov', [0, 0.5], false, () => {});
  expect(await values(made!)).toEqual(await values(phone));
  expect((await terms(film('chapters.m4b'), 'm4a', 6))!.loses).toEqual(['The list of chapters stays behind.']);
});

it('leaves films in an old format to somebody else', async () => {
  expect(await terms(film('old.avi'), 'avi', 1)).toBeNull();
  expect(await cut(film('old.avi'), 'avi', [0, 0.5], false, () => {})).toBeNull();
});

it('counts the pieces of a FLAC from the beginning again, and leaves what is in them alone', async () => {
  const pieces = async (file: Blob) => {
    const all: { at: number; n: number; data: string }[] = [];
    const track = await openFilm(file).getPrimaryAudioTrack();
    // The number of a small one is a single byte, right after the first four. Before the end there is a sum.
    for await (const { data, timestamp } of new EncodedPacketSink(track!).packets()) all.push({ at: timestamp, n: data[4]!, data: data.subarray(8, -2).toString() });
    return all;
  };
  const whole = film('rising.flac');
  const [before, after] = [await pieces(whole), await pieces((await cut(whole, 'flac', [1, 2], false, () => {}))!)];
  const first = before.findIndex((p) => p.data === after[0]!.data);
  expect(before[first]!.at).toBeCloseTo(0.96, 2);
  expect(after.map((p) => p.n)).toEqual(after.map((_, i) => i));
  expect(after.map((p) => p.data)).toEqual(before.slice(first, first + after.length).map((p) => p.data));
  expect(after[0]!.at).toBe(0);
});
