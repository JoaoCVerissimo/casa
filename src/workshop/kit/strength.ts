import { below } from './dice';

/** Letters and digits nobody can mix up, read aloud or written down by hand. */
const CLEAR = 'abcdefghjkmnpqrstuvwxyz23456789';

/** A password nobody can guess: four times four letters, about 79 bits. */
export function invent(groups = 4): string {
  return Array.from({ length: groups }, () => Array.from({ length: 4 }, () => CLEAR[Number(below(BigInt(CLEAR.length)))]).join('')).join('-');
}

/** What people take most often, and so what gets tried first. */
const COMMON = 'password passwort senha palavra123 contrasena motdepasse 123456 12345678 qwerty azerty abc123 iloveyou amo-te teamo letmein welcome admin login master hello dragon monkey football futebol benfica sporting porto baseball sunshine princess shadow superman batman michael jordan charlie daniel jessica ashley maria joao pedro ana love secret segredo freedom whatever trustno1 starwars pokemon computer internet bitcoin portugal lisboa summer winter spring autumn verao inverno google apple samsung'.split(' ');
const ROWS = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'azertyuiop', 'qsdfghjklm'];
const PLAIN: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };
const bare = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** About how many bits a password has: how often somebody who knows how people think has to halve their guesses. */
export function bitsOf(password: string): number {
  const low = bare(password);
  const leet = low.replace(/[013457@$!]/g, (c) => PLAIN[c]!);
  let bits = 0;
  for (let i = 0; i < password.length; ) {
    // A word from the list, however it is written.
    const word = COMMON.filter((w) => low.startsWith(w, i) || (w.length > 3 && leet.startsWith(w, i))).sort((a, b) => b.length - a.length)[0];
    if (word) {
      bits += 6 + (/[A-Z]/.test(password.slice(i, i + word.length)) ? 1 : 0);
      i += word.length;
      continue;
    }
    // The same one again and again, or keys that lie next to each other.
    let n = 1;
    while (low[i + n] === low[i]) n++;
    if (n < 3) {
      n = 1;
      for (const row of ROWS) for (const line of [row, [...row].reverse().join('')]) for (let k = 3; i + k <= low.length && line.includes(low.slice(i, i + k)); k++) n = Math.max(n, k);
    }
    if (n >= 3) {
      bits += 5 + Math.log2(n);
      i += n;
      continue;
    }
    // A year.
    if (/^(19|20)\d\d(?!\d)/.test(low.slice(i))) {
      bits += 6;
      i += 4;
      continue;
    }
    // Something that reads like a word is one, most of the time. Each letter of it is easy to guess from the ones before.
    const run = /^\p{L}{4,}/u.exec(password.slice(i))?.[0];
    if (run && /[aeiou]/.test(bare(run)) && !/[bcdfghjklmnpqrstvwxz]{5}/.test(bare(run))) {
      bits += Math.min(run.length, 7) * 2.1 + Math.max(0, run.length - 7) * 0.9 + (/^\p{Lu}?\p{Ll}+$/u.test(run) ? (/^\p{Lu}/u.test(run) ? 1 : 0) : 3);
      i += run.length;
      continue;
    }
    const c = password[i]!;
    bits += /\d/.test(c) ? 3.3 : /[a-z]/.test(c) ? 4.7 : /[A-Z]/.test(c) ? 5.2 : c === ' ' || c === '-' ? 0.6 : 5.6;
    i++;
  }
  return bits;
}

/** From 0 to 4, and what that means. */
export function strength(password: string): { level: 0 | 1 | 2 | 3 | 4; says: string } {
  if (!password) return { level: 0, says: '' };
  const bits = bitsOf(password);
  if (bits < 28) return { level: 1, says: 'Weak. A computer finds this one.' };
  if (bits < 44) return { level: 2, says: 'Keeps curious people out, but nobody who is serious.' };
  if (bits < 62) return { level: 3, says: 'Good.' };
  return { level: 4, says: 'Very good. Nobody is going to guess this.' };
}
