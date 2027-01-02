import { calm, copier, field, h } from '../../../casa/dom';
import { PRINTS, which, type Print } from '../../kit/prints';
import { helper, line, paper, type Part } from './paper';

export function prints(): Part {
  const work = helper();
  const from = paper('Text', calm(200, () => void go()), { whole: true, rows: 5 });
  let got: Record<Print, string> | null = null;
  const says = line();
  const cells = PRINTS.map(({ name, broken }) => {
    const code = h('code');
    return { name, code, row: h('tr', null, h('th', { scope: 'row' }, name, broken && h('small', null, 'broken')), h('td', null, code), h('td', null, copier(() => code.textContent!))) };
  });
  const table = h('table', { class: 'prints', hidden: true }, h('caption', { class: 'aside' }, 'Its fingerprints'), h('tbody', null, cells.map(({ row }) => row)));
  const should = h('input', { autocomplete: 'off', spellcheck: false, autocapitalize: 'off', oninput: () => check() });
  const verdict = line();

  function check(): void {
    const text = should.value.trim();
    const it = got && text ? which(text, got) : undefined;
    cells.forEach(({ name, row }) => row.classList.toggle('match', it === name));
    if (!got || !text) return verdict.say();
    if (it === undefined) return verdict.say(h('p', { class: 'problem' }, 'That does not look like one of these fingerprints. It may be cut off, or of another kind.'));
    verdict.say(it ? h('p', null, h('strong', null, `They match. `), `This is its ${it}.`) : h('p', { class: 'problem' }, h('strong', null, 'They do not match. '), 'This is something else than what the fingerprint was made of.'));
  }

  async function go(): Promise<void> {
    got = null;
    if (from.empty) {
      work.drop();
      says.say();
      table.hidden = true;
      return check();
    }
    try {
      const it = await work.ask('prints', typeof from.it === 'string' ? new Blob([from.it]) : from.it);
      if (!it) return;
      got = it;
      cells.forEach(({ name, code }) => (code.textContent = it[name]));
      table.hidden = false;
      says.say(typeof from.it === 'string' && from.it.endsWith('\n') && h('p', null, 'There is an empty line at the end, and it counts as well.'));
    } catch (e) {
      table.hidden = true;
      says.wrong(e);
    }
    check();
  }

  return {
    el: h('div', { class: 'stack' }, from.el, work.el, says.el, table, field('What it should be', should, 'Paste the one that is printed next to a download.'), verdict.el,
      h('p', { class: 'source' }, 'The same file always has the same fingerprint, and another one has another. With the two broken ones, people have managed to make two files that have the same. They are still good enough to find out whether a download has got lost on the way, but not whether somebody has swapped it.')),
    take: ([file]) => file && void from.put(file),
  };
}
