/**
 * Reads a number the way people write it, and writes it down plainly. 1,234.5 and 1.234,5 and 1 234,5 are
 * all 1234.5, and 0,5 is a half. Null when it is not a number.
 */
export function tidy(text: string): string | null {
  let t = text.trim().replace(/[\s'’_]/g, '').replace(/^\+/, '').replace(/^[−–]/, '-');
  if (!/^-?(\d[\d.,]*|[.,]\d+)$/.test(t)) return null;
  const [dots, commas] = [t.split('.').length - 1, t.split(',').length - 1];
  if (dots && commas) {
    // Whichever comes last starts the decimals.
    const [mark, other] = t.lastIndexOf('.') > t.lastIndexOf(',') ? ['.', ','] : [',', '.'];
    t = t.replaceAll(other!, '');
    if (t.split(mark!).length > 2) return null;
    t = t.replace(mark!, '.');
  } else if (commas > 1 || /^-?[1-9]\d{0,2},\d{3}$/.test(t)) {
    if (!/^-?\d{1,3}(,\d{3})+$/.test(t)) return null;
    t = t.replaceAll(',', '');
  } else if (commas) t = t.replace(',', '.');
  else if (dots > 1) {
    if (!/^-?\d{1,3}(\.\d{3})+$/.test(t)) return null;
    t = t.replaceAll('.', '');
  }
  return t.replace(/^(-?)\./, '$10.').replace(/\.$/, '');
}

export function read(text: string): number | null {
  const t = tidy(text);
  return t === null || !Number.isFinite(Number(t)) ? null : Number(t);
}

export type Currency = 'EUR' | 'USD' | 'GBP';
const minus = (text: string) => text.replace(/-/g, '−');

export const money = (v: number, currency: Currency, digits = 2): string => minus(new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v));

/** As many decimals as a price needs: none for a car, two for a coffee, more for a satoshi. */
export const price = (v: number, currency: Currency): string => {
  const size = Math.abs(v);
  return money(v, currency, size >= 10_000 ? 0 : size >= 1 || size === 0 ? 2 : Math.min(8, 2 - Math.floor(Math.log10(size))));
};

/** For next to a chart: as short as it can be. */
export const short = (v: number, currency: Currency): string => {
  const [n, k] = v >= 10_000 ? [v / 1000, 'K'] : [v, ''];
  return minus(new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: n >= 1000 ? 0 : 2 }).format(n)) + k;
};

export const plain = (v: number, most = 2, least = 0): string => minus(new Intl.NumberFormat('en-US', { minimumFractionDigits: least, maximumFractionDigits: most }).format(v));

/** A change, with its sign: +1.2 %. */
export const change = (share: number, digits = 1): string => {
  const v = share * 100;
  const text = Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : digits);
  return `${Number(text) === 0 ? '' : v > 0 ? '+' : '−'}${Number(text).toLocaleString('en-US', { minimumFractionDigits: Math.abs(v) >= 100 ? 0 : digits })}%`;
};

const SIZES = ['bytes', 'KB', 'MB', 'GB', 'TB'];
/** 2.4 MB. */
export function bytes(n: number): string {
  if (n === 1) return '1 byte';
  const i = Math.min(SIZES.length - 1, Math.max(0, Math.floor(Math.log10(Math.max(1, n)) / 3)));
  const v = n / 1000 ** i;
  return `${plain(v, i && v < 10 ? 1 : 0)} ${SIZES[i]}`;
}

export const day = (t: number | Date): string => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const time = (t: number | Date): string => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Says how many there are of something: one file, 2 files. */
export const many = (n: number, one: string, more = `${one}s`): string => (n === 1 ? `one ${one}` : `${plain(n)} ${more}`);
