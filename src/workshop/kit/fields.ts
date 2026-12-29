import type { PDFDocumentProxy, PDFPageProxy, PageViewport } from 'pdfjs-dist';
import { h, unique } from '../../casa/dom';

/** What PDF.js says about a field on a form. */
interface Field {
  id: string;
  subtype: string;
  fieldType: 'Tx' | 'Btn' | 'Ch' | 'Sig' | null;
  fieldName: string;
  alternativeText: string;
  fieldValue: string | string[] | null;
  rect: number[];
  hidden: boolean;
  readOnly: boolean;
  required: boolean;
  password: boolean;
  multiLine: boolean;
  comb: boolean;
  maxLen: number;
  textAlignment: number | null;
  checkBox: boolean;
  radioButton: boolean;
  exportValue: string;
  buttonValue: string;
  combo: boolean;
  multiSelect: boolean;
  options: { exportValue: string; displayValue: string }[];
  defaultAppearanceData?: { fontSize: number };
}
/** The same field, wherever it is in the file. */
interface Elsewhere {
  id: string;
  type: string;
  exportValues?: string;
}
type Value = string | string[] | null;

/** Where somebody has to sign. */
export interface Dotted {
  label: string;
  /** From the top left corner of the page, in points. */
  box: Box;
}
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function boxOf(rect: readonly number[], view: PageViewport): Box {
  const [ax, ay] = view.convertToViewportPoint(rect[0]!, rect[1]!) as [number, number];
  const [bx, by] = view.convertToViewportPoint(rect[2]!, rect[3]!) as [number, number];
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx), h: Math.abs(ay - by) };
}
/** Puts something on a page that can become larger. `--one` is how many pixels a point has right now. */
export const at = ({ x, y, w, h: high }: Box): string => `left:calc(${x}*var(--one));top:calc(${y}*var(--one));width:calc(${w}*var(--one));height:calc(${high}*var(--one));`;

/**
 * A form in a PDF, with real fields on top of the ones that are drawn there. What somebody writes goes into the
 * memory of PDF.js, which knows how to write it into the file.
 */
export class Form {
  /** What is in every field, by its name. */
  private readonly values = new Map<string, Value>();
  private everywhere: Promise<Map<string, Elsewhere[]>> | null = null;
  changed = false;

  constructor(readonly doc: PDFDocumentProxy, private readonly tell: () => void) {}

  private all(): Promise<Map<string, Elsewhere[]>> {
    return (this.everywhere ??= this.doc.getFieldObjects().then((all) => (all instanceof Map ? all : new Map(Object.entries(all ?? {}))) as Map<string, Elsewhere[]>));
  }

  /** The same field can be there several times. All of them say the same. */
  private async write(field: Field, value: Value, stored: (id: string, says: string) => unknown): Promise<void> {
    this.values.set(field.fieldName, value);
    this.changed = true;
    const others = (await this.all()).get(field.fieldName) ?? [];
    for (const { id, exportValues } of others) if (id !== field.id) this.doc.annotationStorage.setValue(id, { value: stored(id, exportValues ?? '') });
    this.doc.annotationStorage.setValue(field.id, { value: stored(field.id, field.exportValue || field.buttonValue || '') });
    this.tell();
  }

  /** The fields on this page, and the places where somebody has to sign. */
  async on(page: PDFPageProxy, view: PageViewport): Promise<{ fields: HTMLElement[]; dotted: Dotted[] }> {
    const all = ((await page.getAnnotations({ intent: 'display' })) as Field[]).filter((a) => a.subtype === 'Widget' && !a.hidden && a.fieldType);
    // From the top to the bottom, and from left to right, whatever order the file has them in.
    const placed = all.map((field) => ({ field, box: boxOf(field.rect, view) })).sort((a, b) => (Math.abs(a.box.y - b.box.y) > 6 ? a.box.y - b.box.y : a.box.x - b.box.x));
    const groups = new Map<string, string>();
    const fields: HTMLElement[] = [];
    const dotted: Dotted[] = [];
    for (const { field, box } of placed) {
      const label = field.alternativeText || field.fieldName.split('.').at(-1)!.replace(/\[\d+\]$/, '').replace(/[_-]+/g, ' ').trim() || 'Field';
      if (field.fieldType === 'Sig') {
        // One that somebody has signed already is drawn on the page.
        if (!field.fieldValue && box.w > 4 && box.h > 4) dotted.push({ label, box });
        continue;
      }
      const it = this.control(field, box, groups);
      if (!it) continue;
      it.setAttribute('style', at(box) + (it.getAttribute('style') ?? ''));
      it.setAttribute('aria-label', label);
      it.title = field.alternativeText;
      it.classList.add('blank');
      if (field.required) it.ariaRequired = 'true';
      fields.push(it);
    }
    return { fields, dotted };
  }

  private control(field: Field, box: Box, groups: Map<string, string>): HTMLElement | null {
    const { fieldName: name, readOnly } = field;
    const value = this.values.has(name) ? this.values.get(name)! : field.fieldValue;
    if (field.fieldType === 'Tx') {
      const props = { value: typeof value === 'string' ? value : '', readOnly, autocomplete: 'off' as const, spellcheck: false, ...(field.maxLen > 0 ? { maxLength: field.maxLen } : {}) };
      const it = field.multiLine ? h('textarea', props) : h('input', { type: field.password ? 'password' : 'text', ...props });
      it.addEventListener('input', () => void this.write(field, it.value, () => it.value));
      // When the form does not say how large the letters are, they fill the field.
      const size = field.defaultAppearanceData?.fontSize || (field.multiLine ? Math.min(12, box.h / 1.35) : Math.min(14, box.h / 1.35));
      const spread = field.comb && field.maxLen > 0 ? `font-family:ui-monospace,monospace;padding:0 0 0 calc(${box.w / field.maxLen / 2}*var(--one) - 0.5ch);letter-spacing:calc(${box.w / field.maxLen}*var(--one) - 1ch);` : '';
      it.setAttribute('style', `font-size:calc(${size}*var(--one));text-align:${['left', 'center', 'right'][field.textAlignment ?? 0] ?? 'left'};${spread}`);
      return it;
    }
    if (field.fieldType === 'Ch') {
      const chosen = new Set(Array.isArray(value) ? value : value === null ? [] : [value]);
      const it = h('select', { multiple: field.multiSelect, disabled: readOnly, ...(field.combo ? {} : { size: Math.max(2, Math.floor(box.h / 14)) }) },
        // So that somebody can see that nothing is chosen yet.
        field.combo && !field.options.some((o) => chosen.has(o.exportValue)) ? h('option', { value: '', selected: true }) : null,
        field.options.map((o) => h('option', { value: o.exportValue, selected: chosen.has(o.exportValue) }, o.displayValue)));
      it.addEventListener('change', () => {
        const now = [...it.selectedOptions].map((o) => o.value);
        const next = field.multiSelect ? now : (now[0] ?? '');
        void this.write(field, next, () => next);
      });
      it.setAttribute('style', `font-size:calc(${field.defaultAppearanceData?.fontSize || Math.min(12, box.h / 1.35)}*var(--one));`);
      return it;
    }
    if (field.checkBox) {
      const it = h('input', { type: 'checkbox', checked: value === field.exportValue, disabled: readOnly });
      it.addEventListener('change', () => void this.write(field, it.checked ? field.exportValue : 'Off', (_, says) => it.checked && (says === field.exportValue || !says)));
      return it;
    }
    if (field.radioButton) {
      const group = groups.get(name) ?? unique('blank');
      groups.set(name, group);
      const it = h('input', { type: 'radio', name: group, checked: value === field.buttonValue, disabled: readOnly });
      it.addEventListener('change', () => it.checked && void this.write(field, field.buttonValue, (id) => id === field.id));
      return it;
    }
    // Buttons that do something. In here they do not.
    return null;
  }
}
