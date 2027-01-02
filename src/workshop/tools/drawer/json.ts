import { calm, choice, h, key } from '../../../casa/dom';
import { keep } from '../../../casa/keep';
import type { Fault } from '../../kit/json';
import { answer, helper, line, paper, type Part } from './paper';

const HOWS = { two: '  ', four: '    ', tab: '\t', tight: null } as const;
type How = keyof typeof HOWS;

export function json(): Part {
  const my = keep('drawer-json', { how: 'two' as How });
  const work = helper();
  const from = paper('JSON', calm(200, () => void go()), { hint: '{"name": "casa", "rooms": 10}' });
  const how = choice<How>('Lay it out', [['two', 'Two spaces'], ['four', 'Four spaces'], ['tab', 'Tabs'], ['tight', 'As small as it gets']], my.how, (v) => {
    my.how = v;
    void go();
  }, true);
  const says = line();
  const out = answer('The same, laid out');

  const wrong = ({ says: what, line: n, column, near, before, at }: Fault) =>
    says.say(
      h('p', { class: 'problem' }, h('strong', null, `Line ${n}, letter ${column}. `), what),
      // The same place to look at. Whoever listens has just heard where it is.
      near && h('pre', { class: 'near', 'aria-hidden': 'true' }, near.slice(0, before), h('mark', null, near.slice(before, before + (near.codePointAt(before)! > 0xffff ? 2 : 1)) || ' '), near.slice(before + (near.codePointAt(before)! > 0xffff ? 2 : 1))),
      typeof from.it === 'string' && h('div', { class: 'row' }, key('Go there', () => {
        // A browser only scrolls to where somebody begins to write.
        from.area.blur();
        from.area.setSelectionRange(at, at);
        from.area.focus();
        from.area.setSelectionRange(at, Math.min(from.area.value.length, at + 1));
      }, true)),
    );

  async function go(): Promise<void> {
    if (from.empty || (typeof from.it === 'string' && !from.it.trim())) {
      work.drop();
      says.say();
      return out.clear();
    }
    try {
      const got = await work.ask('lay', from.it, HOWS[my.how]);
      if (!got) return;
      if ('fault' in got) {
        out.clear();
        return wrong(got.fault);
      }
      says.say(h('p', null, 'Nothing is wrong with it.'), got.notes.map((note) => h('p', null, note)));
      out.show(got.text, typeof from.it === 'string' ? 'laid out.json' : from.it.name);
    } catch (e) {
      out.clear();
      says.wrong(e);
    }
  }

  return {
    el: h('div', { class: 'stack' }, from.el, how.el, work.el, says.el, out.el, h('p', { class: 'source' }, 'Numbers, names and their order stay exactly as they are. Only the spaces between them change.')),
    take: ([file]) => file && void from.put(file),
  };
}
