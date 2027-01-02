import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { type Block, blocksOf, LOOK, textOf } from '../text/blocks';
import { chaptered, headings } from '../text/chapters';
import { epub } from '../text/epub';
import { markup } from '../text/markup';
import { written } from './write';

const BOOK = `
<h2>One</h2><p>It <i>was</i> late, &amp; “nobody” <b>knew</b>.<a epub:type="noteref" href="#n1"><sup>1</sup></a></p>
<blockquote><p>Tyger, tyger,<br/>burning bright</p></blockquote>
<h3>A part of it</h3><p>H<sub>2</sub>O and <code>x &lt; y</code></p>
<ul><li><p>one</p></li><li><p>two</p></li></ul><ol start="3"><li><p>three</p></li><li><p>four</p></li></ol>
<table><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></table>
<hr/>
<h2>Two</h2><p style="text-align: center">In the middle</p><pre>  as
    it is</pre><p>See <a href="https://example.org/?a=1&amp;b=2">there</a>, and <a href="#here">here</a>.</p><p id="here">Here.</p>
<h2>Notes</h2><ol><li id="n1"><p>Somebody did.</p></li></ol>`;

it('writes a book down so that it reads the same afterwards', async () => {
  const strip = blocksOf(markup(BOOK), 'x');
  const text = chaptered(strip, headings(strip.blocks));
  const file = written(text, { id: 'x', title: 'A <Book> & more', author: 'Nobody', lang: 'en-GB', source: 'https://example.org', about: ['Only for this test.'] });
  const back = await epub(file);
  expect([back.title, back.author, back.lang]).toEqual(['A <Book> & more', 'Nobody', 'en-GB']);
  // The page with the title, and the one about this copy.
  expect(back.chapters.map((c) => c.title)).toEqual(['', 'About this copy', 'One', 'Two', 'Notes']);
  expect(back.start).toBe(2);
  expect(back.chapters[2]!.marks.map((m) => m.title)).toEqual(['A part of it']);
  expect(back.chapters[4]!.notes).toBe(true);

  // Links have other names now, and lead to the same places.
  const plain = (blocks: Block[]) => blocks.map((b) => ({ ...b, runs: b.runs.map(({ to, ...run }) => ({ ...run, ...(to && { to: to.replace(/(note|in):.*/, '$1') }) })) }));
  expect(back.chapters.slice(2).map((c) => plain(c.blocks))).toEqual(text.chapters.map((c) => plain(c.blocks)));
  const ways = back.chapters.flatMap((c) => c.blocks).flatMap((b) => b.runs).flatMap((r) => (r.to && !r.to.startsWith('http') ? [back.places.get(r.to.replace(/^\w+:/, ''))!] : []));
  expect(ways.map(([c, b]) => textOf(back.chapters[c]!.blocks[b]!))).toEqual(['Somebody did.', 'Here.']);
  expect(back.chapters[2]!.blocks[1]!.runs.at(-1)!.look! & LOOK.mute).toBeTruthy();

  // Whoever makes it again gets the same file, to the last letter.
  expect(Buffer.from(written(text, { id: 'x', title: 'A <Book> & more', author: 'Nobody', lang: 'en-GB', source: 'https://example.org', about: ['Only for this test.'] })).equals(Buffer.from(file))).toBe(true);
});

describe('a book with pictures', () => {
  const red = { type: 'image/png', data: Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 1, 2, 3) };
  const blue = { type: 'image/jpeg', data: Uint8Array.of(0xff, 0xd8, 0xff, 4, 5, 6) };
  /** What is left when a PDF has been read: pictures are called after the place they were in. */
  const words = (html: string) => {
    const strip = blocksOf(markup(html), 'x');
    const blocks = strip.blocks.flatMap((b): Block[] => (textOf(b) === 'PICTURE' ? [{ kind: 'picture', runs: [], src: '12:1,2,3,4' }] : [b]));
    return { ...chaptered({ ...strip, blocks }, headings(blocks)), lang: 'en' };
  };
  const about = { id: 'urn:uuid:1', title: 'Tulips', author: 'Somebody', lang: 'en', made: new Date(Date.UTC(2027, 0, 1)) };
  const files = (zip: Uint8Array) => unzipSync(zip);
  const said = (zip: Uint8Array, name: RegExp) => Object.entries(files(zip)).filter(([file]) => name.test(file)).map(([, data]) => strFromU8(data)).join('\n');

  it('has them where they were, and on its cover', async () => {
    const zip = written(words('<h2>One</h2><p>Before.</p><p>PICTURE</p><p>After.</p>'), about, { pictures: new Map([['12:1,2,3,4', red]]), cover: blue });
    const back = await epub(zip);
    const blocks = back.chapters.flatMap((c) => c.blocks);
    const at = blocks.findIndex((b) => b.kind === 'picture' && textOf(blocks[blocks.indexOf(b) - 1] ?? b) === 'Before.');
    expect(textOf(blocks[at + 1]!)).toBe('After.');
    expect([...new Uint8Array(await (await back.picture!(blocks[at]!.src!))!.arrayBuffer())]).toEqual([...red.data]);
    expect([...new Uint8Array(await (await back.cover!())!.arrayBuffer())]).toEqual([...blue.data]);
    // Old readers look for the cover in another place than new ones.
    const list = said(zip, /\.opf$/);
    expect(list).toMatch(/properties="cover-image"/);
    expect(list).toMatch(/<meta name="cover"/);
    expect(list).toMatch(/2027-01-01/);
    expect(said(zip, /\.ncx$/)).toMatch(/One/);
  });
  it('does not show one that got lost, and says nothing about a copy nobody has written about', async () => {
    const zip = written(words('<h2>One</h2><p>Before.</p><p>PICTURE</p>'), about, { pictures: new Map() });
    expect(said(zip, /\.xhtml$/)).not.toMatch(/<img|About this copy/);
    expect((await epub(zip)).chapters.map((c) => c.title)).toContain('One');
  });
  it('can be read by everybody, whatever somebody else has left in it', () => {
    const text = words('<h2>One</h2><p>HERE</p>');
    text.chapters[0]!.blocks.at(-1)!.runs = [{ text: 'a\u0000b\u0008c\ud800d\uffffe & <f>' }];
    const page = said(written(text, { ...about, title: 'A\u0001 & B', lang: 'e"n <3' }, { pictures: new Map() }), /\.(?:xhtml|opf|ncx)$/);
    expect(page).toContain('abcde &amp; &lt;f&gt;');
    expect(page).toContain('<dc:language>und</dc:language>');
    expect(page).not.toContain('<3');
    expect(page).not.toMatch(/[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/);
  });
  it('is called what it is before anything else, without being packed', () => {
    const zip = written(words('<h2>One</h2><p>Hello.</p>'), about, { pictures: new Map() });
    // That is how a reader knows an e-book: its name is at byte 30, and right after it, what it is.
    expect(strFromU8(zip.subarray(30, 58))).toBe('mimetypeapplication/epub+zip');
  });
});
