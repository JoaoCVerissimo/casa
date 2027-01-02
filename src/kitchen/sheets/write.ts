/** Writing a recipe down: a few fields, and two large ones for the ingredients and the steps. Next to them stands what the house makes of it. */
import { calm, field, h, key } from '../../casa/dom';
import type { Recipe } from '../recipes/recipe';
import { heading } from '../sums/gather';
import { read } from '../sums/read';
import { waits } from '../sums/times';
import { aisleOf, AISLES } from '../sums/words';

export const EMPTY: Recipe = { id: '', title: '', serves: 4, makes: 'people', minutes: 0, lines: [], steps: [], note: '', source: '', words: [], changed: 0 };

export class Write {
  readonly el: HTMLFormElement;
  private title = h('input', { type: 'text', maxLength: 200, autocomplete: 'off', required: true });
  private serves = h('input', { type: 'text', inputMode: 'decimal', maxLength: 5, autocomplete: 'off' });
  private makes = h('input', { type: 'text', maxLength: 40, autocomplete: 'off', placeholder: 'people' });
  private minutes = h('input', { type: 'text', inputMode: 'text', maxLength: 20, autocomplete: 'off', placeholder: '45' });
  private lines = h('textarea', { rows: 8, spellcheck: false, placeholder: '200 g flour\n2 colheres de sopa de azeite\nsalt to taste' });
  private steps = h('textarea', { rows: 9, placeholder: 'One step in every line.\nSimmer for 20 minutes.' });
  private note = h('textarea', { rows: 3 });
  private source = h('input', { type: 'text', maxLength: 500, autocomplete: 'off', placeholder: 'My grandmother, or an address' });
  private words = h('input', { type: 'text', maxLength: 300, autocomplete: 'off', placeholder: 'soup, winter' });
  private made = h('ul', { 'data-made': '', 'aria-label': 'What I make of it' });
  private problem = h('p', { class: 'problem', role: 'alert' });
  private was: Recipe = EMPTY;

  constructor(private keepIt: (it: Recipe) => void, never: () => void) {
    this.el = h('form', { 'data-write': '', noValidate: true, autocomplete: 'off' },
      field('What it is called', this.title),
      h('div', { class: 'three' }, field('For how many', this.serves), field('Of what', this.makes), field('Minutes', this.minutes)),
      field('Ingredients, one in every line', this.lines, 'The amount first, in English or in Portuguese. What I can’t read stays the way you write it.'),
      this.made,
      field('Steps, one in every line', this.steps),
      field('Notes', this.note),
      h('div', { class: 'row yours' }, field('Where it is from', this.source), field('Words to find it by', this.words)),
      this.problem,
      h('div', { class: 'row chips' }, h('button', { type: 'submit', class: 'key' }, 'Keep it'), key('Never mind', never, true)));
    this.lines.addEventListener('input', calm(160, () => this.look()));
    this.el.addEventListener('submit', (e) => {
      e.preventDefault();
      this.send();
    });
  }

  /** Puts something in it: a recipe to change, one that has just come in, or nothing. */
  fill(it: Recipe): void {
    this.was = it;
    this.title.value = it.title;
    this.serves.value = String(it.serves);
    this.makes.value = it.makes === 'people' ? '' : it.makes;
    this.minutes.value = it.minutes ? String(it.minutes) : '';
    this.lines.value = it.lines.join('\n');
    this.steps.value = it.steps.join('\n');
    this.note.value = it.note;
    this.source.value = it.source;
    this.words.value = it.words.join(', ');
    this.problem.textContent = '';
    this.title.classList.remove('wrong');
    this.look();
  }

  /** What the house has understood, so that nobody finds out at the stove. */
  private look(): void {
    const all = this.lines.value.split('\n').map((l) => l.trim()).filter(Boolean);
    this.made.hidden = !all.length;
    this.made.replaceChildren(...all.map((text) => {
      const it = read(text);
      if (heading(text)) return h('li', null, h('span', null, text), h('small', null, 'a heading'));
      if (it.from === null) return h('li', null, h('span', null, it.raw), h('small', null, 'as it is, for any number of people'));
      const much = `${it.to === null ? '' : `${+it.from.toFixed(3)} to `}${+(it.to ?? it.from).toFixed(3)}`;
      const unit = it.unit?.en[(it.to ?? it.from) > 1 ? 1 : 0] ?? '';
      return h('li', null, h('b', null, [much, unit].filter(Boolean).join(' ')), h('span', null, `${it.before}${it.what}`), h('small', null, AISLES[aisleOf(it.what)].toLowerCase()));
    }));
  }

  private send(): void {
    const split = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
    const title = this.title.value.trim();
    this.title.classList.toggle('wrong', !title);
    if (!title) {
      this.problem.textContent = 'It needs a name, or nobody will ever find it again.';
      this.title.focus();
      return;
    }
    const time = this.minutes.value.trim();
    // `1 h 30` is as good as 90.
    const minutes = /^\d+$/.test(time) ? Number(time) : Math.round(waits(time).reduce((sum, w) => sum + w.from, 0) / 60);
    this.keepIt({
      ...this.was, title, minutes,
      serves: Number(this.serves.value.replace(',', '.')) || 4,
      makes: this.makes.value.trim() || 'people',
      lines: split(this.lines.value),
      steps: split(this.steps.value).map((s) => s.replace(/^\d{1,2}[.)]\s+/, '')),
      note: this.note.value,
      source: this.source.value,
      words: this.words.value.split(',').map((w) => w.trim()).filter(Boolean),
    });
  }
}
