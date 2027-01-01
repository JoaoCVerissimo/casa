import { calm, choice, h, lettersFor } from '../../casa/dom';
import { keep } from '../../casa/keep';
import { teller } from '../tell/teller';
import { controls } from '../tell/controls';
import { find, type Found } from '../text/find';
import { blockAt } from '../text/chapters';
import { PACE } from '../text/sentences';
import { lasts } from './names';
import { open } from './open';
import { reader } from './reader';

/** What can lie next to the open book: its contents, a search, larger letters, and whoever reads aloud. */
export interface Card {
  id: string;
  /** What the button says. */
  name: string;
  /** For the ear, and for small windows. */
  title: string;
  /** Made the first time somebody wants it. */
  make(close: () => void): { el: HTMLElement; shown?(): void };
}

const contents: Card = {
  id: 'contents',
  name: 'Contents',
  title: 'Contents',
  make(close) {
    const list = h('ol', { class: 'list' });
    let written: unknown = null;
    const here = () => {
      const { volume } = reader;
      if (!volume) return;
      const now = blockAt(volume.at, volume.sound ? teller.letter : reader.from);
      list.querySelectorAll('a').forEach((a) => {
        const on = Number(a.dataset.chapter) === now;
        if (on) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    };
    const write = () => {
      const { volume, names } = reader;
      if (!volume || volume === written) return here();
      written = volume;
      list.replaceChildren(...names.flatMap(({ name, begins, part }, i) => [
        ...(part ? [h('li', { class: 'part' }, part)] : []),
        h('li', { class: names[i]!.part || volume.chapters[i]!.part ? 'inner' : '' },
          h('a', { href: '#', 'data-chapter': String(i), onclick: (e: Event) => {
            e.preventDefault();
            close();
            // Whoever is being read to wants to hear that chapter, not only see it.
            reader.jump(volume.at[i]!, teller.on || volume.sound);
          } }, h('span', null, name, begins ? h('em', null, ` ${begins}`) : null), h('small', null, volume.chapters[i]!.notes ? 'notes' : lasts((volume.at[i + 1]! - volume.at[i]!) / PACE)))),
      ]));
      here();
    };
    return {
      el: h('div', null, h('p', { class: 'source' }, 'The times are for reading it aloud.'), list),
      shown() {
        write();
        list.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
      },
    };
  },
};

/** Nobody reads more results than that. */
const MOST = 200;
const search: Card = {
  id: 'search',
  name: 'Search',
  title: 'Search this book',
  make(close) {
    const list = h('ol', { class: 'list hits' });
    const said = h('p', { class: 'source', role: 'status' });
    const input = h('input', { type: 'text', 'aria-label': 'Words to look for', placeholder: 'Words to look for', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
    let turn = 0;
    let looked: unknown = null;
    const hit = ({ chapter, from, to, before, hit: words, after }: Found, volume = reader.volume!) => {
      const start = volume.at[chapter]!;
      return h('li', null, h('a', { href: '#', onclick: (e: Event) => {
        e.preventDefault();
        if (innerWidth < 1100) close();
        reader.jump(start + from);
        reader.point([start + from, start + to]);
      } }, h('span', null, before, h('mark', null, words), after), h('small', null, reader.names[chapter]!.name)));
    };
    const look = async () => {
      const mine = ++turn;
      const { volume } = reader;
      looked = volume;
      list.replaceChildren();
      said.textContent = '';
      reader.point(null);
      const text = input.value.trim();
      if (!volume || text.length < 2) return;
      let many = 0;
      let since = performance.now();
      for (const found of find(volume.chapters, text)) {
        if (found && many++ < MOST) list.append(hit(found));
        if (many > 999) break;
        if (performance.now() - since < 12) continue;
        await new Promise((next) => setTimeout(next));
        if (mine !== turn) return;
        since = performance.now();
      }
      said.textContent = !many ? 'It is not in this book.' : many === 1 ? 'Once.' : many > 999 ? `More than a thousand times. These are the first ${MOST}.` : many > MOST ? `${many} times. These are the first ${MOST}.` : `${many} times.`;
    };
    input.addEventListener('input', calm(160, () => void look()));
    return {
      el: h('div', { class: 'stack' }, input, said, list),
      shown() {
        if (looked !== reader.volume) {
          input.value = '';
          void look();
        }
        input.focus();
        input.select();
      },
    };
  },
};

const FACES = { garamond: "'EB Garamond Variable', Garamond, serif", besley: "'Besley Variable', Rockwell, serif", plain: 'system-ui, sans-serif' } as const;
type FaceId = keyof typeof FACES;
const kept = keep('letters', { zoom: 1, face: 'garamond' as FaceId, even: true }, 'reading');
const SIZES = [['0.85', 'Small'], ['1', 'Normal'], ['1.2', 'Large'], ['1.45', 'Larger'], ['1.8', 'Huge']] as const;

/** Sets the letters the way somebody wants them. */
export function letters(): void {
  open.zoom = kept.zoom;
  const { style } = reader.el;
  style.setProperty('--face', FACES[kept.face] ?? FACES.garamond);
  // The other two are larger to begin with.
  style.setProperty('--less', kept.face === 'garamond' ? '1' : '0.84');
  style.setProperty('--align', kept.even ? 'justify' : 'start');
}
const type: Card = {
  id: 'letters',
  name: 'Aa',
  title: 'The letters',
  make() {
    const change = () => {
      letters();
      void lettersFor(`20px ${FACES[kept.face]}`).then(() => reader.fit());
    };
    return {
      el: h('div', { class: 'stack' },
        choice('How large', SIZES, SIZES.find(([v]) => Number(v) === kept.zoom)?.[0] ?? '1', (v) => {
          kept.zoom = Number(v);
          change();
        }, true).el,
        choice<FaceId>('Which ones', [['garamond', 'Old'], ['besley', 'Sturdy'], ['plain', 'Plain']], kept.face, (v) => {
          kept.face = v;
          change();
        }, true).el,
        choice('Lines', [['even', 'All the same length'], ['loose', 'As they come']], kept.even ? 'even' : 'loose', (v) => {
          kept.even = v === 'even';
          change();
        }, true).el),
    };
  },
};

const listening: Card = { id: 'listening', name: 'Voice', title: 'The voice', make: () => ({ el: controls() }) };

/** The first ones are about the book, the last one is about listening to it. */
export const cards = [contents, search, type, listening] as const;
