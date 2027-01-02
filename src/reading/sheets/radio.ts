import type { Desk, Hand } from '../../casa/desk';
import { field, h } from '../../casa/dom';
import { called, lasts, namesOf } from '../book/names';
import { cover, ready } from '../covers/print';
import { BACK, FAR_BACK, FAR_ON, icon, ON, PAUSE, PLAY } from '../icons';
import { dial, SCALE } from '../radio/dial';
import { tuning } from '../radio/tuning';
import { table } from '../table';
import { consent, controls } from '../tell/controls';
import { teller } from '../tell/teller';
import { blockAt, lettersOf } from '../text/chapters';
import type { Volume } from '../volume';
import { way } from '../way';

/** How much of what comes next can be seen, in letters. */
const MORE = 420;

/** The radio: what it reads, how far it is, and everything one can turn on it. The one in the room does the same. */
export function mount({ body }: Desk): Hand {
  const base = document.querySelector<HTMLElement>('.casa')?.dataset.base ?? '/';
  let here = false;

  const face = h('div', { class: 'face', 'aria-hidden': 'true' });
  const title = h('h3');
  const by = h('p', { class: 'by' });
  const along = h('a', { href: `${base}reading/book/` }, 'Read along');
  const on = h('div', { class: 'on' }, face, h('div', null, title, by, h('p', { class: 'ways' }, along, h('a', { href: `${base}reading/books/` }, 'Another book'))));

  // The same print as on the radio itself, and the way through the book lies on top of its scale.
  const glass = h('canvas', { 'aria-hidden': 'true' });
  const scale = way((letter) => teller.point(letter), (way) => teller.step(way), (letter) => tuning.to(letter));
  scale.el.style.setProperty('--from', String(SCALE.from));
  scale.el.prepend(glass);
  const print = () => {
    const { volume } = teller;
    if (!volume || !glass.offsetWidth) return;
    const all = volume.at.at(-1)!;
    const sharp = Math.min(3, devicePixelRatio || 1);
    [glass.width, glass.height] = [glass.offsetWidth, glass.offsetHeight].map((n) => Math.round(n * sharp)) as [number, number];
    dial(glass, volume.title, namesOf(volume).map(({ name }, i) => ({ name, at: volume.at[i]! / all })), glass.offsetWidth < 420 ? 1.55 : 1);
  };
  new ResizeObserver(() => void ready().then(print)).observe(scale.el);
  const chapter = h('span');
  const left = h('span', { class: 'left' });
  const button = (sign: string, words: string, press: () => void, large = false) => h('button', { type: 'button', class: large ? 'key large' : 'key quiet', 'aria-label': words, title: words, onclick: press }, icon(sign));
  const play = h('button', { type: 'button', class: 'key large', onclick: () => teller.toggle() });
  const steps = [
    button(FAR_BACK, 'The chapter before', () => teller.turn(-1)),
    button(BACK, 'The line before', () => teller.step(-1)),
    button(ON, 'The next line', () => teller.step(1)),
    button(FAR_ON, 'The next chapter', () => teller.turn(1)),
  ];
  const says = h('p', { class: 'says problem', role: 'status' });
  // Whoever has their screen read to them hears it twice already.
  const said = h('p', { class: 'said', 'aria-hidden': 'true' });
  const chapters = h('select', { onchange: () => teller.volume && teller.go(teller.volume.at[Number(chapters.value)]!) });
  const which = field('Chapter', chapters, null);

  body.append(
    on,
    h('div', null, scale.el, h('p', { class: 'where' }, chapter, left)),
    h('div', { class: 'row main' }, steps[0]!, steps[1]!, play, steps[2]!, steps[3]!),
    says,
    consent(() => play.focus()),
    said,
    which,
    controls(false),
  );

  /* What it reads right now ------------------------------------------------------------------- */

  /** All the letters of one chapter. Putting them together takes a moment, so nobody does it for every word. */
  let known: { volume: Volume; chapter: number; text: string } | null = null;
  const lettersIn = (volume: Volume, chapter: number): string => {
    if (known?.volume !== volume || known.chapter !== chapter) known = { volume, chapter, text: lettersOf(volume.chapters[chapter]!) };
    return known.text;
  };
  const speak = () => {
    const { volume, line, word } = teller;
    // Nobody knows which line it is in a recording that has not been listened to yet.
    said.hidden = !volume || volume.sound || volume.scanned || (teller.person && !line && !volume.heard!.parts.some((p) => p.says));
    if (said.hidden || !volume) return;
    // Before it begins, this is where it would.
    const now = teller.ahead;
    said.classList.toggle('rests', !line);
    if (!now) return said.replaceChildren();
    const c = blockAt(volume.at, now[0]);
    const text = lettersIn(volume, c);
    const cut = (from: number, to: number) => text.slice(from - volume.at[c]!, to - volume.at[c]!).replace(/[\u00ad\u2060]/g, '');
    const mark = word && word[0] >= now[0] && word[1] <= now[1] ? h('mark', null, cut(word[0], word[1])) : null;
    said.replaceChildren(h('b', null, mark ? [cut(now[0], word![0]), mark, cut(word![1], now[1])] : cut(now[0], now[1])), cut(now[1], now[1] + MORE));
    // Some lines are longer than there is room for.
    const down = mark ? mark.offsetTop - said.offsetTop : 0;
    said.scrollTop = down > said.clientHeight * 0.6 ? down - said.clientHeight * 0.3 : 0;
  };

  const measure = () => {
    const { volume } = teller;
    if (!volume) return;
    const letter = tuning.letter ?? teller.letter;
    scale.show(volume, letter);
    const c = blockAt(volume.at, letter);
    chapter.textContent = called(namesOf(volume)[c]!);
    if (document.activeElement !== chapters) chapters.value = String(c);
    if (volume.scanned) return void (left.textContent = '');
    const [here, all] = [teller.until(volume.at[c + 1]!, letter), teller.until(volume.at.at(-1)!, letter)];
    left.textContent = c === volume.chapters.length - 1 || all - here < 60 ? `${lasts(all)} left` : `${lasts(here)} left, ${lasts(all)} in all`;
  };

  let written: Volume | null = null;
  const write = () => {
    const { volume, problem, waiting, mute } = teller;
    const lost = !volume;
    body.classList.toggle('empty', lost);
    says.textContent = table.problem || problem || mute;
    if (!volume) return;
    if (written !== volume) {
      written = volume;
      title.textContent = volume.title;
      by.textContent = volume.author;
      along.hidden = volume.sound;
      chapters.replaceChildren(...namesOf(volume).map(({ name, begins, part }, i) => h('option', { value: String(i) }, `${part ? `${part}: ` : ''}${name}${begins ? `${/[.:]$/.test(name) ? '' : '.'} ${begins}` : ''}`)));
      which.hidden = volume.chapters.length < 2;
      const { look } = table;
      body.style.setProperty('--cloth', look?.cloth ?? '#6e2f2a');
      void ready().then(() => {
        print();
        if (look && written === volume) face.replaceChildren(cover(look, 104));
      });
    }
    play.replaceChildren(icon(teller.on ? PAUSE : PLAY), teller.on ? (waiting ? 'One moment' : 'Pause') : 'Listen');
    play.disabled = !!mute && !teller.on;
    for (const it of steps) it.disabled = !!mute;
    speak();
    measure();
  };
  teller.listen((news) => {
    if (!here) return;
    if (news === 'state') write();
    else if (news === 'word') speak();
    else {
      if (news === 'line') speak();
      measure();
    }
  });
  tuning.listen(measure);
  table.listen(() => here && write());

  return {
    here(is) {
      here = is;
      if (!is) return;
      write();
      void table.lay().then(() => here && write());
    },
  };
}
