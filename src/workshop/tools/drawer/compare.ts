import { calm, h, key, tick } from '../../../casa/dom';
import { keep } from '../../../casa/keep';
import { many } from '../../../lib/numbers';
import { and } from '../../../lib/written';
import type { Compared, Piece, Row } from '../../kit/compare';
import { helper, line, paper, type Part } from './paper';

export function compare(): Part {
  const my = keep('drawer-compare', { loose: false });
  const work = helper();
  const ask = calm(250, () => void go());
  const [a, b] = [paper('Before', ask, { rows: 8 }), paper('After', ask, { rows: 8 })];
  const loose = tick('Spaces do not count', my.loose, (on) => {
    my.loose = on;
    void go();
  });
  const swap = key('Swap them', async () => {
    const [x, y] = [a.it, b.it];
    await Promise.all([a.put(y), b.put(x)]);
  }, true);
  const says = line();
  const out = h('div', { class: 'compared', tabIndex: 0, role: 'region', 'aria-label': 'What is different', hidden: true });

  /** What is only on one side is crossed out there, or underlined, so nobody has to tell red from green. */
  const words = (pieces: Piece[], sort: 'gone' | 'new') => pieces.map(([text, only]) => (only ? h(sort === 'gone' ? 'del' : 'ins', null, text) : text));
  const row = (r: Row): HTMLElement => {
    if (r.sort === 'skip') return h('tr', { class: 'skip' }, h('td', { colSpan: 4 }, `${many(r.many, 'line')} the same`));
    const [n, m] = [r.sort === 'new' ? '' : r.a, r.sort === 'gone' ? '' : r.b];
    const sign = r.sort === 'same' ? '' : h('span', null, h('span', { 'aria-hidden': 'true' }, r.sort === 'gone' ? '−' : '+'), h('span', { class: 'aside' }, r.sort === 'gone' ? 'before: ' : 'after: '));
    return h('tr', { class: r.sort }, h('td', { class: 'n' }, n), h('td', { class: 'n' }, m), h('td', { class: 'sign' }, sign), h('td', { class: 'text' }, r.sort === 'same' ? r.text : words(r.pieces, r.sort)));
  };
  const sum = ({ changed, gone, added, notes }: Compared): string => {
    const all = [changed && `${many(changed, 'line')} changed`, gone && `${many(gone, 'line')} gone`, added && `${many(added, 'new line')}`].filter((it): it is string => !!it);
    if (!all.length) return notes[0] ?? 'They are the same, to the last letter.';
    const text = `${and(all)}.`;
    return text[0]!.toUpperCase() + text.slice(1);
  };

  async function go(): Promise<void> {
    if (a.empty || b.empty) {
      work.drop();
      says.say(a.empty !== b.empty && h('p', null, `Now the other one.`));
      out.hidden = true;
      return;
    }
    try {
      const got = await work.ask('compare', a.it, b.it, my.loose);
      if (!got) return;
      const same = !got.changed && !got.gone && !got.added;
      says.say(h('p', null, sum(got)));
      out.hidden = same;
      out.replaceChildren(h('table', null,
        h('caption', { class: 'aside' }, 'Lines that are only in one of them, and a few around them'),
        h('thead', { class: 'aside' }, h('tr', null, ['Line before', 'Line after', 'Side', 'Text'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, got.rows.map(row)),
      ), ...(got.more ? [h('p', { class: 'source' }, `And ${many(got.more, 'more line')}, which would be too much to show.`)] : []));
    } catch (e) {
      out.hidden = true;
      says.wrong(e);
    }
  }

  return {
    el: h('div', { class: 'stack' }, h('div', { class: 'pair' }, a.el, b.el), h('div', { class: 'row' }, loose.el, swap), work.el, says.el, out),
    take(files) {
      // Two at once are before and after. A single one goes where there is still room.
      if (files.length > 1) return void Promise.all([a.put(files[0]!), b.put(files[1]!)]);
      if (files[0]) void (a.empty ? a : b).put(files[0]);
    },
  };
}
