import { describe, expect, it } from 'vitest';
import { linked, watch } from './youtube';

const ID = 'dQw4w9WgXcQ';
const LIST = 'PLC77007E23FF423C6';

describe('a link to a film', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `http://youtube.com/watch?v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}&feature=share`,
    `https://music.youtube.com/watch?v=${ID}&si=abc_DEF-123`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc_DEF-123`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
    `https://www.youtube.com/live/${ID}?feature=shared`,
    `https://www.youtube.com/v/${ID}`,
    `youtube.com/watch?v=${ID}`,
    `youtu.be/${ID}`,
    `//www.youtube.com/embed/${ID}`,
    `  https://www.youtube.com/watch?app=desktop&v=${ID}  `,
    `Listen to this! https://youtu.be/${ID} It is great.`,
    `<iframe width="560" height="315" src="https://www.youtube.com/embed/${ID}?si=x" title="YouTube video player" allowfullscreen></iframe>`,
  ])('is found in %s', (text) => {
    expect(linked(text)).toEqual({ id: ID, at: 0, list: '' });
  });

  it.each([['t=90', 90], ['t=90s', 90], ['t=1m30s', 90], ['t=2m', 120], ['t=1h2m3s', 3723], ['start=42', 42], ['t=soon', 0], ['t=', 0]])('begins where it says: %s', (ask, at) => {
    expect(linked(`https://www.youtube.com/watch?v=${ID}&${ask}`)).toEqual({ id: ID, at, list: '' });
    expect(linked(`https://youtu.be/${ID}?${ask}`)?.at).toBe(at);
  });
  it('knows the old way to say when', () => {
    expect(linked(`https://www.youtube.com/watch?v=${ID}#t=1m5s`)?.at).toBe(65);
  });

  it('takes the list along', () => {
    expect(linked(`https://www.youtube.com/watch?v=${ID}&list=RD${ID}&start_radio=1`)).toEqual({ id: ID, at: 0, list: `RD${ID}` });
    expect(linked(`https://www.youtube.com/playlist?list=${LIST}`)).toEqual({ id: '', at: 0, list: LIST });
    expect(linked(`&lt;iframe src="https://www.youtube.com/embed/videoseries?si=x&amp;list=${LIST}"&gt;`)).toEqual({ id: '', at: 0, list: LIST });
    // Nobody else can open what somebody wants to watch later.
    expect(linked(`https://www.youtube.com/watch?v=${ID}&list=WL&index=2`)).toEqual({ id: ID, at: 0, list: '' });
  });

  it.each([
    '',
    'a song about a cat',
    ID,
    'https://www.youtube.com/',
    'https://www.youtube.com/@somebody',
    'https://www.youtube.com/watch',
    'https://www.youtube.com/watch?v=tooshort',
    `https://www.youtube.com/watch?v=${ID}${ID}`,
    'https://www.youtube.com/playlist?list=WL',
    'https://www.youtube.com/results?search_query=cats',
    `https://notyoutube.com/watch?v=${ID}`,
    `https://youtube.com.example.org/watch?v=${ID}`,
    `https://example.org/watch?v=${ID}`,
    'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
    'https://www.youtube.com/%',
  ])('is not in "%s"', (text) => {
    expect(linked(text)).toBeNull();
  });

  it('can be made again', () => {
    for (const text of [`https://www.youtube.com/watch?v=${ID}`, `https://www.youtube.com/watch?v=${ID}&t=90s`, `https://www.youtube.com/playlist?list=${LIST}`]) {
      expect(watch(linked(text)!)).toBe(text);
    }
  });
});
