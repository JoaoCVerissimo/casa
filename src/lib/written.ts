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

/** Numbers, with a comma for thousands: 1,234.5. */
export function numbered(v: number, how: Intl.NumberFormatOptions): string {
  const name = JSON.stringify(how);
  let it = numbers.get(name);
  if (!it) numbers.set(name, (it = new Intl.NumberFormat('en-US', how)));
  return it.format(v);
}
