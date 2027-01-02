import { svg } from '../../../casa/dom';
import type { Pitch } from '../notes.ts';
import type { Hand } from '../score.ts';
import { GLYPHS } from './glyphs.ts';
import { down, type Mark, type Sheet } from './staff.ts';

/** A page of music, and what can be marked on it while somebody plays. */
export interface Page {
  el: SVGSVGElement;
  /** Where somebody is: a light patch behind the notes that begin at that moment. */
  at(moment: number | null): void;
  /** Gives the notes of a moment another look: `right`, `early`, `late` or `missed`. */
  mark(hand: Hand, moment: number, how: string): void;
  /** What somebody has played instead, as a small note at the same place. */
  instead(hand: Hand, moment: number, pitch: Pitch | null): void;
  /** Everything looks the way it did at first. */
  clean(): void;
  /** Which line a moment is on, and where that is, as shares of the whole height. */
  lineOf(moment: number): { line: number; top: number; bottom: number } | null;
}

/** For whoever cannot tell the colours apart. */
const SIGNS: Record<string, string> = { early: '‹', late: '›', missed: '×' };
const round = (v: number) => Math.round(v * 1000) / 1000;
const bow = ({ from: [a, b], to: [c, d], bow }: Extract<Mark, { kind: 'curve' }>) => {
  if (Math.abs(d - b) > 1) return `M${round(a)} ${round(b)}C${round(a - 1)} ${round(b)} ${round(a + 0.3)} ${round(d)} ${round(c)} ${round(d)}C${round(a + 0.6)} ${round(d)} ${round(a - 0.5)} ${round(b)} ${round(a)} ${round(b)}Z`;
  const [l, r] = [a + (c - a) * 0.25, a + (c - a) * 0.75];
  return `M${round(a)} ${round(b)}C${round(l)} ${round(b + bow)} ${round(r)} ${round(d + bow)} ${round(c)} ${round(d)}C${round(r)} ${round(d + bow * 0.7)} ${round(l)} ${round(b + bow * 0.7)} ${round(a)} ${round(b)}Z`;
};

function one(m: Mark): SVGElement {
  if (m.kind === 'line') return svg('line', { x1: round(m.x), y1: round(m.y), x2: round(m.to[0]), y2: round(m.to[1]), 'stroke-width': m.thick, ...(m.staff && { class: 'ruled' }) });
  if (m.kind === 'glyph') return svg('path', { d: GLYPHS[m.name], transform: `translate(${round(m.x)} ${round(m.y)})${m.upside ? ' scale(1 -1)' : ''}`, ...(m.key !== undefined && { 'data-key': m.key }) });
  if (m.kind === 'shape') return svg('path', { d: `M${m.points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z` });
  if (m.kind === 'curve') return svg('path', { d: bow(m) });
  return svg('text', { x: round(m.x), y: round(m.y), class: m.role }, m.text);
}

/** Draws it, so many pixels from one line to the next. Whoever cannot see it gets told what `says`. */
export function draw(sheet: Sheet, gap: number, says: string): Page {
  const { width, height, marks, moments, systems } = sheet;
  const notes = new Map<string, SVGGElement>();
  const rest = svg('g');
  const light = svg('rect', { class: 'now', rx: 0.5, width: 2.6 });
  light.style.display = 'none';
  const other = svg('g', { class: 'instead' });
  const all = svg('g');
  for (const m of marks) {
    if (!m.of) rest.append(one(m));
    else {
      if (!notes.has(m.of)) all.append(notes.set(m.of, svg('g', { 'data-note': m.of })).get(m.of)!);
      notes.get(m.of)!.append(one(m));
    }
  }
  const el = svg('svg', { class: 'notes', viewBox: `0 0 ${round(width)} ${round(height)}`, width: Math.round(width * gap), height: Math.round(height * gap), role: 'img', 'aria-label': says }, light, rest, all, other);
  return {
    el,
    at(moment) {
      const it = moment === null ? undefined : moments.get(moment);
      light.style.display = it ? '' : 'none';
      if (!it) return;
      const { top, bottom } = systems[it.system]!;
      for (const [k, v] of Object.entries({ x: it.x - 1.3, y: top + 0.1, height: bottom - top })) light.setAttribute(k, String(round(v)));
    },
    mark(hand, moment, how) {
      const it = notes.get(`${hand}-${moment}`);
      it?.setAttribute('class', how);
      const where = moments.get(moment);
      const staff = where && systems[where.system]!.staves[hand];
      if (!it || !SIGNS[how] || staff === undefined) return;
      it.append(svg('text', { class: 'sign', x: round(where!.x), y: round(staff + (hand === 'right' ? 6.3 : -1.2)) }, SIGNS[how]!));
    },
    instead(hand, moment, pitch) {
      other.replaceChildren();
      const it = moments.get(moment);
      const staff = it && systems[it.system]!.staves[hand];
      if (!pitch || !it || staff === undefined) return;
      // Whatever is far away from the staff is not worth looking for.
      const y = Math.max(-3, Math.min(7, down(hand, pitch)));
      for (let line = 5; line <= y; line++) other.append(svg('line', { x1: it.x + 0.3, x2: it.x + 2.3, y1: staff + line, y2: staff + line, 'stroke-width': 0.12 }));
      for (let line = -1; line >= y; line--) other.append(svg('line', { x1: it.x + 0.3, x2: it.x + 2.3, y1: staff + line, y2: staff + line, 'stroke-width': 0.12 }));
      other.append(svg('path', { d: GLYPHS.black, transform: `translate(${round(it.x + 1.3)} ${round(staff + y)}) scale(0.9)` }));
      if (pitch.shift) other.append(svg('path', { d: GLYPHS[pitch.shift < 0 ? 'flat' : 'sharp'], transform: `translate(${round(it.x + 2.6)} ${round(staff + y)}) scale(0.8)` }));
    },
    clean() {
      for (const it of notes.values()) it.removeAttribute('class');
      for (const it of el.querySelectorAll('.sign')) it.remove();
      other.replaceChildren();
      light.style.display = 'none';
    },
    lineOf(moment) {
      const line = moments.get(moment)?.system;
      return line === undefined ? null : { line, top: systems[line]!.top / height, bottom: systems[line]!.bottom / height };
    },
  };
}
