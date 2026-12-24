import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chaptersIn } from './chaptered';
import { tagged } from './tagged';

const bytes = (name: string) => new Uint8Array(readFileSync(fileURLToPath(new URL(`../../test/files/${name}`, import.meta.url))));
const chapters = async (name: string, data = bytes(name)) => {
  const { file, tags, seconds } = await tagged(new File([data], name));
  return chaptersIn(file, tags, seconds);
};
/** Gives one of the boxes in a file another name, so that nobody finds it any more. */
const without = (data: Uint8Array<ArrayBuffer>, box: string) => {
  const at = Buffer.from(data).indexOf(box, 0, 'latin1');
  expect(at).toBeGreaterThan(0);
  data.set(Buffer.from('free'), at);
  return data;
};

const THREE = [
  { title: 'Opening', at: 0 },
  { title: 'Capítulo um – “Início”', at: 1.25 },
  { title: 'The End', at: 4.25 },
];

describe('the chapters in a sound file', () => {
  it.each(['chapters.m4b', 'chapters.mp3', 'chapters.opus'])('are found in %s', async (name) => {
    expect(await chapters(name)).toEqual(THREE);
  });

  it('are found in an m4b whichever way they have been written down', async () => {
    expect(await chapters('chapters.m4b', without(bytes('chapters.m4b'), 'chpl'))).toEqual(THREE);
    expect(await chapters('chapters.m4b', without(bytes('chapters.m4b'), 'tref'))).toEqual(THREE);
    expect(await chapters('chapters.m4b', without(without(bytes('chapters.m4b'), 'tref'), 'chpl'))).toEqual([]);
  });

  it('are nobody’s business if there are none', async () => {
    expect(await chapters('film.mp4')).toEqual([]);
  });

  it('do not trip over a file that breaks off', async () => {
    const whole = bytes('chapters.m4b');
    for (let end = 0; end < whole.length; end += 97) expect(Array.isArray(await chaptersIn(new Blob([whole.slice(0, end)]), {}, 6))).toBe(true);
    const sound = bytes('chapters.mp3');
    for (let end = 0; end < 600; end += 7) expect(Array.isArray(await chaptersIn(new Blob([sound.slice(0, end)]), {}, 6))).toBe(true);
  });

  const said = (lines: Record<string, string>, seconds = 7200) => chaptersIn(new Blob(['nothing to see here']), { raw: lines }, seconds);

  it('get a name if nobody has given them one, and come in the right order', async () => {
    expect(await said({ CHAPTER002: '01:00:00.500', CHAPTER002NAME: ' ', CHAPTER001: '00:00:00.000', CHAPTER001NAME: 'One\n more', CHAPTER003: '01:30:00' })).toEqual([
      { title: 'One more', at: 0 },
      { title: 'Chapter 2', at: 3600.5 },
      { title: 'Chapter 3', at: 5400 },
    ]);
  });

  it('leave nothing out that comes before the first one', async () => {
    expect(await said({ CHAPTER01: '00:01:00', CHAPTER01NAME: 'One', CHAPTER02: '00:02:00', CHAPTER02NAME: 'Two' })).toEqual([
      { title: 'The beginning', at: 0 },
      { title: 'One', at: 60 },
      { title: 'Two', at: 120 },
    ]);
  });

  it('have to be more than one, and inside of the file', async () => {
    expect(await said({ CHAPTER01: '00:00:00', CHAPTER01NAME: 'All of it' })).toEqual([]);
    expect(await said({ CHAPTER01: '00:00:00', CHAPTER01NAME: 'All of it', CHAPTER02: '02:00:00', CHAPTER02NAME: 'Too late' })).toEqual([]);
  });
});
