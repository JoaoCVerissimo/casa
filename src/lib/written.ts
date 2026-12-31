/**
 * How dates and numbers get written. Making such a writer takes far longer than using it, so each of them is only
 * made once, however many times somebody asks.
 */
const dates = new Map<string, Intl.DateTimeFormat>();
const numbers = new Map<string, Intl.NumberFormat>();

/** The way they write dates in Portugal when they do it in English: 23 December 2026. */
export function dated(at: number | Date, how: Intl.DateTimeFormatOptions): string {
  return dater(how).format(at);
}

export function dater(how: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const name = JSON.stringify(how);
  let it = dates.get(name);
  if (!it) dates.set(name, (it = new Intl.DateTimeFormat('en-GB', how)));
  return it;
}

/** The beginning of a long text: whole sentences if enough of them fit, or else whole words and three dots. */
export function shortened(text: string, most: number): string {
  if (text.length <= most) return text;
  const some = text.slice(0, most + 1);
  // A full stop ends a sentence only when something new begins behind it.
  const whole = /^[\s\S]*[.!?](?=\s+[A-Z0-9“"])/.exec(text.slice(0, most + 3))?.[0] ?? '';
  return whole.length > most / 2 && whole.length <= most ? whole : `${some.replace(/\s+\S*$/, '').replace(/[.,;:…]+$/, '')}…`;
}

/** Puts words in a row, the way people say them: one, two and three. */
export const and = (words: readonly string[]): string => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** Numbers, with a comma for thousands: 1,234.5. */
export function numbered(v: number, how: Intl.NumberFormatOptions): string {
  const name = JSON.stringify(how);
  let it = numbers.get(name);
  if (!it) numbers.set(name, (it = new Intl.NumberFormat('en-US', how)));
  return it.format(v);
}
