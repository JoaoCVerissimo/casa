import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrast } from './contrast';

/**
 * All rooms are on every page, so what one of them says about `.turn` or `.head` would count for the others as
 * well. That has moved a button in the pop-up book once, because of something in the gym. So every rule in a room's
 * style sheet has to begin with the name of that room. What several rooms share is in `src/casa/sheet.css`.
 */
const src = fileURLToPath(new URL('../src/', import.meta.url));
/** What only exists in there. Any other room `x` goes by `[data-x]` and `[data-room='x']`. */
const OWN: Record<string, string[]> = {
  pocket: ['[data-key]'],
  shelf: ['.shelf', '.reader'],
  book: ['.book'],
  tv: ['.tv'],
  cv: ["[data-study='cv']"],
  workshop: ['[data-tool'],
  // The labels that say what is on follow people around the house.
  music: ['[data-music', '.playing'],
  // It only comes along when somebody goes to the piano.
  piano: ["[data-music='piano'"],
  reading: ['[data-reading', "[data-room='reading']", '.aloud'],
  // Those that teach how to play. They only come along when somebody goes to the shelf.
  books: ['[data-games'],
};

const sheets = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.css'));

/** The selectors of every rule that is not inside of another one, and the names of all animations. */
function outside(css: string): { rules: string[]; frames: string[] } {
  const text = css.replace(/\/\*.*?\*\//gs, '');
  const [rules, frames]: [string[], string[]] = [[], []];
  const within: boolean[] = [];
  let before = '';
  for (const c of text) {
    if (c === '{') {
      const what = before.trim().replace(/\s+/g, ' ');
      const frame = /^@keyframes (\S+)/.exec(what);
      if (frame) frames.push(frame[1]!);
      else if (!what.startsWith('@') && within.every(Boolean)) rules.push(what);
      // A question about the size of the window is not a rule yet.
      within.push(what.startsWith('@') && !frame);
      before = '';
    } else if (c === '}') {
      within.pop();
      before = '';
    } else before = c === ';' ? '' : before + c;
  }
  return { rules, frames };
}

describe('the looks of a room', () => {
  for (const sheet of sheets.filter((f) => !f.startsWith('casa/'))) {
    const room = sheet.split('/').at(-2)!;
    it(`stay in the ${room}`, () => {
      const names = OWN[room] ?? [`[data-${room}`, `[data-room='${room}']`];
      // `:is(a, b)` has a comma in it as well, but that one does not end anything.
      const all = outside(readFileSync(src + sheet, 'utf8')).rules.flatMap((rule) => rule.split(/,(?![^()]*\))/).map((s) => s.trim()));
      expect(all.length).toBeGreaterThan(0);
      expect(all.filter((s) => !names.some((name) => s.includes(name)))).toEqual([]);
    });
  }

  /**
   * What the house says about a name counts in every room. The bar that shows how far a tool is once ended up in the
   * corner of the window, because the house had a `.bar` as well.
   */
  it('do not give a name of the house to something else', () => {
    const named = (css: string) => new Set([...css.replace(/\/\*.*?\*\//gs, '').matchAll(/([^{};]+)\{/g)].flatMap(([, rule]) => [...rule!.matchAll(/\.([a-z][\w-]*)/gi)].map((m) => m[1]!)));
    const house = named(readFileSync(`${src}casa/style.css`, 'utf8'));
    // These mean the same everywhere, or the house only means its own: `.casa.open`, `.spot.over`.
    for (const name of ['live', 'place', 'here', 'scroll', 'open', 'over', 'corner']) house.delete(name);
    const twice = sheets.filter((f) => !f.startsWith('casa/')).flatMap((f) => [...named(readFileSync(src + f, 'utf8'))].filter((name) => house.has(name)).map((name) => `${f}: .${name}`));
    expect(twice).toEqual([]);
  });

  it('do not leave it to an iPhone how a slide or a date looks', () => {
    // It gives every slide a shadow, even one that nobody is supposed to see. A field for a date is as wide as it likes.
    const slides = sheets.flatMap((f) => [...readFileSync(src + f, 'utf8').matchAll(/::-webkit-slider-thumb \{([^}]*)\}/g)].map(([, rule]) => ({ f, rule: rule! }))).filter(({ rule }) => rule.includes('appearance: none'));
    expect(slides.length).toBeGreaterThan(3);
    expect(slides.filter(({ rule }) => !rule.includes('box-shadow:')).map(({ f }) => f)).toEqual([]);
    expect(readFileSync(`${src}casa/sheet.css`, 'utf8')).toMatch(/input\[type='date'\] \{\s+appearance: none;/);
  });

  it('dress every slide, because the one that comes with an iPhone is white and made of plastic', () => {
    /** These have one of their own, or nobody gets to see them. */
    const own = ['casa/chart.ts', 'games/sheets/pool.ts', 'reading/way.ts', 'workshop/tools/cut.ts'];
    const bare = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts') && !own.includes(f))
      .filter((f) => [...readFileSync(src + f, 'utf8').matchAll(/type: 'range'[^}]*/g)].some(([it]) => !/class: '(plain )?level\b/.test(it)));
    expect(bare).toEqual([]);
  });

  it('say it twice when nobody should select something, because Safari only listens to the second one', () => {
    const missing = sheets.flatMap((f) => [...readFileSync(src + f, 'utf8').matchAll(/(?<!-)user-select: (\w+);\s*([^;]*);/g)].filter(([, how, next]) => next !== `-webkit-user-select: ${how}`).map(([rule]) => `${f}: ${rule}`));
    expect(missing).toEqual([]);
  });

  it('do not make everybody wait who does not go there', () => {
    const scripts = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.ts'));
    // Astro would link it on every page. What comes along later wants `dress` from `casa/dom.ts`.
    expect(scripts.filter((f) => /^import .*\.css'/m.test(readFileSync(src + f, 'utf8')))).toEqual([]);
  });

  // No browser test can tell: axe does not look at examples.
  it('have a grey for the example in an empty field that can be read', () => {
    const css = readFileSync(`${src}casa/sheet.css`, 'utf8');
    const greys = [...css.matchAll(/::placeholder \{\s*color: (#\w{6})/g)].map(([, colour]) => colour!);
    const [, ground] = /textarea,\s*select \{[^}]*?background: (#\w{6})/.exec(css)!;
    expect(greys.length).toBeGreaterThan(0);
    for (const grey of greys) expect(contrast(grey, ground!), `${grey} on ${ground}`).toBeGreaterThan(4.5);
  });

  it('do not share the name of an animation', () => {
    const all = sheets.flatMap((f) => outside(readFileSync(src + f, 'utf8')).frames);
    expect(all.filter((name, i) => all.indexOf(name) !== i)).toEqual([]);
  });
});
