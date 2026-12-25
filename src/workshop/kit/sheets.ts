import { copier, h, svg, type Kid } from '../../casa/dom';
import { plain } from '../../lib/numbers';
import { ending, type Kind } from './kind';
import type { Label } from './labels';
import type { Row } from './notes';

/** How the workshop writes down what a file says about itself, whether that is a picture, a film or a sound. */

/** A row that may hold more than words. */
type Line = Omit<Row, 'value'> & { value: Kid };

export const table = (rows: (Line | false)[]): HTMLElement =>
  h('table', { class: 'facts' }, h('tbody', null, rows.map((row) => row && h('tr', null, h('th', { scope: 'row' }, row.name), h('td', null, row.value, row.why ? h('small', null, row.why) : null)))));

export const an = (name: string) => `${/^([aeiou]|HE|MP|M4|X)/i.test(name) ? 'an' : 'a'} ${name}`;

/** The shape of a picture in small numbers: 3 : 2. */
export function shape(w: number, h: number): string {
  for (let d = 1; d <= 21; d++) {
    const n = (w / h) * d;
    if (Math.abs(n - Math.round(n)) < 0.004 * d) return `${Math.round(n)} : ${d}`;
  }
  return `${plain(w / h)} : 1`;
}

/** Where it was, for whoever wants to see it on a map. */
export function map({ lat, lon }: { lat: number; lon: number }, facing: number | null): HTMLElement {
  const where = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
  return h('div', { class: 'row place-of' },
    facing !== null && svg('svg', { viewBox: '-50 -50 100 100', class: 'compass', role: 'img', 'aria-label': `The camera was looking at ${Math.round(facing)} degrees` },
      svg('circle', { r: 46 }), Array.from({ length: 24 }, (_, i) => svg('path', { d: `M0-46V${i % 6 ? -42 : -37}`, transform: `rotate(${i * 15})` })),
      svg('text', { y: -23, 'text-anchor': 'middle' }, 'N'), svg('path', { class: 'needle', d: 'M0-34 7 0 0 34-7 0Z', transform: `rotate(${facing})` }), svg('path', { class: 'point', d: 'M0-34 7 0H-7Z', transform: `rotate(${facing})` })),
    h('div', null,
      h('p', { class: 'row chips' }, h('a', { class: 'key quiet', target: '_blank', rel: 'noreferrer', href: `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lon.toFixed(6)}#map=16/${lat.toFixed(6)}/${lon.toFixed(6)}` }, 'Look at the map'), copier(() => where, 'Copy the place')),
      h('p', { class: 'source' }, 'Only the map gets to know the place, and only when you open it.')),
  );
}

/** The same for every file: what it is called, what it is, and when it came here. */
export function named(file: File, kind: Kind): Line[] {
  const end = ending(file.name);
  const wrong = end && !kind.ends.includes(end) && kind.id !== 'raw';
  return [
    { name: 'Name', value: file.name, why: wrong ? `It is called .${end}, but really it is ${an(kind.name)}` : undefined },
    { name: 'Format', value: kind.name },
  ];
}
export const savedHere = (file: File): Line | false =>
  file.lastModified > 0 && { name: 'Saved here', value: new Date(file.lastModified).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }), why: 'What this computer says, not the file' };
export const fingerprint = (value: Kid): Line => ({ name: 'Fingerprint', value, why: 'SHA-256. Two files with the same one are the same file' });
export const inWords = (hash: Uint8Array): string => [...hash].map((v) => v.toString(16).padStart(2, '0')).join('').replace(/(.{8})(?=.)/g, '$1 ');

/** Everything there is, for whoever wants to search it. */
export function raw(all: Label[]): HTMLElement | null {
  if (!all.length) return null;
  const rows = all.map((r) => ({ el: h('tr', null, h('td', null, h('small', null, r.group)), h('th', { scope: 'row' }, r.name), h('td', null, r.value)), text: `${r.group} ${r.name} ${r.value}`.toLowerCase() }));
  const search = h('input', { type: 'text', placeholder: 'Search', autocomplete: 'off', 'aria-label': 'Search all of it', oninput: () => {
    const words = search.value.toLowerCase().split(/\s+/);
    for (const { el, text } of rows) el.hidden = !words.every((w) => text.includes(w));
  } });
  return h('details', { class: 'all-of-it' }, h('summary', null, `All of it, as it is written (${plain(all.length)})`), h('div', { class: 'stack' }, h('div', { class: 'row' }, search, copier(() => all.map((r) => `${r.group}\t${r.name}\t${r.value}`).join('\n'), 'Copy all')), h('table', { class: 'facts' }, h('tbody', null, rows.map((r) => r.el)))));
}
