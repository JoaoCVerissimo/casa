/** Finds things by their names, even for somebody who has mistyped them or does not know how they are written. */

export interface Findable {
  /** Its name in plain letters, whole and in pieces, and a short one, if it has one. */
  plain: string;
  words: string[];
  letters: string;
  /** What else people look for it by. */
  more: string[];
}

/** Without accents. */
export const bare = (text: string): string => text.replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/ø/g, 'o').replace(/Ø/g, 'O').normalize('NFD').replace(/\p{M}/gu, '');
/** Without accents, capitals and anything that is neither a letter nor a number. */
export const plainly = (text: string): string => bare(text).toLowerCase().replace(/[’'.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function findable(name: string, more = '', letters = ''): Findable {
  const plain = plainly(name);
  return { plain, words: plain.split(' '), letters: plainly(letters).replace(/ /g, ''), more: more.split(' ').filter(Boolean) };
}

/** Whether two words differ by one letter: another one, one too many, one missing, or two of them swapped. */
export function close(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (s: string, from: number) => s.slice(from);
  return rest(a, i + 1) === rest(b, i + 1) || rest(a, i + 1) === rest(b, i) || rest(a, i) === rest(b, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, i + 2) === rest(b, i + 2));
}

/** Words that say nothing about what somebody is looking for: “cards for two”, “convert to PDF”. */
const SMALL = new Set(['a', 'an', 'the', 'for', 'of', 'to', 'in', 'on', 'with', 'and', 'my']);

/** How well something fits what somebody has typed. Zero is perfect, and null is not at all. `whole` is the same without spaces. */
function fits(it: Findable, text: string, words: string[], whole: string): number | null {
  if (it.plain === text || it.words.join('') === whole) return 0;
  if (it.letters === whole) return 1;
  if (it.plain.startsWith(text)) return 2;
  if (it.words.includes(text)) return 3;
  if (it.more.includes(text)) return 4;
  if (it.words.some((w) => w.startsWith(text))) return 5;
  if (it.letters.startsWith(whole)) return 6;
  if (it.more.some((w) => w.startsWith(text))) return 7;
  // All of the words that count, in any order.
  if (text.includes(' ') && words.every((w) => it.letters === w || it.words.some((v) => v.startsWith(w)) || it.more.some((v) => v.startsWith(w)))) return 8;
  if (text.length > 2 && it.plain.includes(text)) return 9;
  // Somebody has mistyped it, or does not know how it is written.
  if (text.length > 4 && !text.includes(' ') && it.words.some((w) => w.length > 4 && (close(w, text) || (w.length > text.length && close(w.slice(0, text.length), text))))) return 10;
  return null;
}

/** The best matches. What is well known comes early in the list, and that makes up for fitting a bit less well. */
export function search<T extends Findable>(all: readonly T[], text: string, most = 8): T[] {
  const t = plainly(text);
  if (!t) return [];
  const typed = t.split(' ');
  const some = typed.filter((w) => !SMALL.has(w));
  const words = some.length ? some : typed;
  const whole = typed.join('');
  const found: [rank: number, it: T][] = [];
  all.forEach((it, i) => {
    const rank = fits(it, t, words, whole);
    if (rank !== null) found.push([rank + i / 1000, it]);
  });
  return found.sort((a, b) => a[0] - b[0]).slice(0, most).map(([, it]) => it);
}
