import { calm, choice, h, key, tick } from '../../../casa/dom';
import { keep } from '../../../casa/keep';
import { bytes } from '../../../lib/numbers';
import { save } from '../../kit/files';
import { answer, helper, line, paper, type Part } from './paper';

type Way = 'to64' | 'from64' | 'toUrl' | 'fromUrl';

export function codes(): Part {
  const my = keep('drawer-codes', { way: 'to64' as Way, safe: false, whole: 'part' as 'part' | 'whole', plus: false });
  const work = helper();
  const ask = calm(200, () => void go());
  const from = paper('From', ask, { rows: 7 });
  const way = choice<Way>('What to do', [['to64', 'Into Base64'], ['from64', 'Out of Base64'], ['toUrl', 'Into an address'], ['fromUrl', 'Out of an address']], my.way, (v) => {
    my.way = v;
    show();
    void go();
  }, true);
  const safe = tick('For addresses and names of files, with - and _', my.safe, (on) => ((my.safe = on), void go()));
  const data = tick('As an address that has the file in it (data:)', false, () => void go());
  const whole = choice<'part' | 'whole'>('What it is', [['part', 'Only a part, like a name or a question'], ['whole', 'A whole address']], my.whole, (v) => ((my.whole = v), void go()), true);
  const plus = tick('A plus is a space, as in forms', my.plus, (on) => ((my.plus = on), void go()));
  const says = line();
  const out = answer('What came out');

  function show(): void {
    safe.el.hidden = data.el.hidden = my.way !== 'to64';
    whole.el.hidden = my.way !== 'toUrl';
    plus.el.hidden = my.way !== 'fromUrl';
  }
  show();

  async function go(): Promise<void> {
    const { it } = from;
    if (from.empty) {
      work.drop();
      says.say();
      return out.clear();
    }
    try {
      if (my.way === 'to64') {
        // In an address of this kind, the ordinary letters are the right ones.
        safe.box.disabled = data.box.checked;
        const blob = await work.ask('encode', typeof it === 'string' ? new Blob([it]) : it, my.safe && !data.box.checked);
        if (!blob) return;
        const type = typeof it === 'string' ? 'text/plain;charset=utf-8' : it.type || 'application/octet-stream';
        says.say();
        return out.show(`${data.box.checked ? `data:${type};base64,` : ''}${await blob.text()}`, `${typeof it === 'string' ? 'text' : it.name}.base64.txt`);
      }
      if (my.way === 'from64') {
        const got = await work.ask('decode', it);
        if (!got) return;
        const { text, kind, file } = got;
        const name = `from base64.${kind?.end ?? (text === null ? 'bin' : 'txt')}`;
        const keep = key('Save the file', () => save(kind ? new Blob([file], { type: kind.mime }) : file, name), true);
        if (text === null) {
          out.clear();
          return says.say(h('p', null, kind ? `This is not a text, but a file: ${kind.name}, ${bytes(file.size)}.` : `This is not a text. It is ${bytes(file.size)} of something I do not know.`), h('div', { class: 'row' }, keep));
        }
        says.say(kind && [h('p', null, `This is a file as well: ${kind.name}, ${bytes(file.size)}.`), h('div', { class: 'row' }, keep)]);
        return out.show(text, name);
      }
      const text = await (my.way === 'toUrl' ? work.ask('encodeUrl', it, my.whole) : work.ask('decodeUrl', it, my.plus));
      if (text === null) return;
      says.say();
      out.show(text, 'address.txt');
    } catch (e) {
      out.clear();
      says.wrong(e);
    }
  }

  return {
    el: h('div', { class: 'stack' }, way.el, from.el, whole.el, safe.el, data.el, plus.el, work.el, says.el, out.el, h('p', { class: 'source' }, 'Every letter counts as UTF-8. Base64 is no lock: anybody can read it.')),
    take: ([file]) => file && void from.put(file),
  };
}
