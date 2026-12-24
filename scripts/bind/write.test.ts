import { expect, it } from 'vitest';
import { type Block, blocksOf, LOOK, textOf } from '../../src/reading/text/blocks';
import { chaptered, headings } from '../../src/reading/text/chapters';
import { epub } from '../../src/reading/text/epub';
import { markup } from '../../src/reading/text/markup';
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
