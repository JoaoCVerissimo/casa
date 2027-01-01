import { describe, expect, it } from 'vitest';
import { LOOK, textOf } from './blocks';
import { headings } from './chapters';
import { type Ink, lettersOn, printed, type Sheet } from './print';

/** One line, the way a PDF has it. Every letter is as wide as the others in here. */
const line = (text: string, x: number, y: number, size = 10, font = 'body'): Ink => ({ text, x, y, wide: text.length * size * 0.5, size, font });
const LEFT = 60;
const WIDE = 50;

/** Sets some paragraphs like a printer does: the first line moved in, words cut at the end of a line, a title on top and a number below. */
function typeset(paragraphs: string[], { head = 'THE BOOK', rows = 20 } = {}): Sheet[] {
  const lines: [text: string, x: number, size: number][] = [];
  for (const p of paragraphs) {
    if (p.startsWith('# ')) {
      lines.push(['', 0, 10], [p.slice(2), LEFT + 60, 18], ['', 0, 10]);
      continue;
    }
    let row = '';
    let first = true;
    const put = () => {
      lines.push([row.trimEnd(), first ? LEFT + 15 : LEFT, 10]);
      first = false;
      row = '';
    };
    for (const word of p.split(' ')) {
      const room = WIDE - (first ? 3 : 0) - row.length;
      if (word.length <= room) row += `${word} `;
      else if (/^\p{L}{8,}$/u.test(word) && room > 5) {
        row += `${word.slice(0, 4)}-`;
        put();
        row = `${word.slice(4)} `;
      } else {
        put();
        row = `${word} `;
      }
    }
    if (row) put();
  }
  const sheets: Sheet[] = [];
  for (let i = 0; i < lines.length; i += rows) {
    const n = sheets.length + 1;
    const ink = lines.slice(i, i + rows).flatMap(([text, x, size], k) => (text ? [line(text, x, 500 - k * 14, size)] : []));
    sheets.push({ wide: 420, high: 600, ink: [line(head, 150, 560, 8), ...ink, line(String(n), 200, 40)] });
  }
  return sheets;
}
const STORY = [
  '# Chapter One',
  'Marley was dead, to begin with. There is no doubt whatever about that. The register of his burial was signed by the clergyman, the clerk, the undertaker, and the chief mourner, and nobody could remember anything else.',
  '“Is it you?” asked Scrooge.',
  '“It is,” said the understanding undertaker, and went away again without another word about it.',
  'Everybody was understanding, and the undertaker went home, and there was nothing more to be said. Whoever has a different opinion may write it down.',
  '# Chapter Two',
  'It was somewhere else, and much later. A clergyman walked through the streets, and remembered nothing whatever of all that had happened in the first chapter.',
  // The way people talk in Portuguese books.
  '— Quem é?',
  '— Sou eu, o Jacob Marley, que morreu há sete anos nesta mesma noite.',
  '— Não acredito.',
  'So he sat down.',
  'And waited for somebody to come along with a better memory, which took a very long time indeed.',
];

describe('a printed page', () => {
  it('is made of paragraphs again, over the end of a page as well', () => {
    for (const rows of [6, 7, 9, 11]) {
      const { blocks } = printed(typeset(STORY, { rows }));
      expect(blocks.map(textOf)).toEqual(STORY.map((p) => p.replace(/^# /, '')));
      expect(headings(blocks).map((m) => m.title)).toEqual(['Chapter One', 'Chapter Two']);
    }
  });

  it('leaves out what stands on every page', () => {
    const { blocks } = printed(typeset(STORY, { rows: 7, head: 'Page of a Book' }));
    expect(blocks.map(textOf).join(' ')).not.toMatch(/Page of a Book|\d/);
  });

  it('puts spaces where there is a gap, and none where somebody only moved a letter', () => {
    const at = (text: string, x: number) => ({ ...line(text, x, 500), wide: text.length * 5 });
    const { blocks } = printed([{ wide: 420, high: 600, ink: [at('To', 60), at('morrow', 70.4), at('it', 103), at('rains.', 116)] }]);
    expect(blocks.map(textOf)).toEqual(['Tomorrow it rains.']);
  });

  it('does not read the numbers of notes aloud, nor the notes', () => {
    const page: Sheet = { wide: 420, high: 600, ink: [
      line('This is something that needs to be explained', LEFT, 500), { ...line('12', LEFT + 220, 504, 6), wide: 6 },
      line('at great length, and it goes on after the end of', LEFT, 486),
      line('12 Here it is explained, in smaller letters.', LEFT, 60, 8),
    ] };
    const next: Sheet = { wide: 420, high: 600, ink: [line('this page, and stops at the top of the next one.', LEFT, 500)] };
    const { blocks } = printed([page, next]);
    expect(blocks.map(textOf)).toEqual(['This is something that needs to be explained12 at great length, and it goes on after the end of this page, and stops at the top of the next one.', '12 Here it is explained, in smaller letters.']);
    expect(blocks[0]!.runs.find((r) => r.text === '12')!.look).toBe(LOOK.raised | LOOK.mute);
    expect(blocks[1]!.runs.every((r) => (r.look! & LOOK.mute) > 0)).toBe(true);
  });

  it('knows where something on a page has ended up', () => {
    const sheets = typeset(STORY, { rows: 11 });
    const strip = printed(sheets);
    const two = strip.blocks.findIndex((b) => textOf(b) === 'Chapter Two');
    const sheet = sheets.findIndex((s) => s.ink.some((i) => i.text === 'Chapter Two'));
    expect(strip.lies(sheet, sheets[sheet]!.ink.find((i) => i.text === 'Chapter Two')!.y + 18)).toBe(two);
    expect(strip.lies(0)).toBe(0);
  });

  it('sees that somebody has only taken pictures of the pages', () => {
    expect(lettersOn([{ wide: 1, high: 1, ink: [] }, { wide: 1, high: 1, ink: [line('7', 0, 0)] }])).toBeLessThan(30);
    expect(lettersOn(typeset(STORY))).toBeGreaterThan(30);
  });

  it('has nothing to say about nothing', () => {
    expect(printed([]).blocks).toEqual([]);
    expect(printed([{ wide: 1, high: 1, ink: [] }]).lies(0)).toBe(0);
  });
});
