/** Music in words: for texts that mention notes, and for whoever cannot see the page. */
import { pitch, said, type Names } from './notes.ts';
import { handsOf, numberOf, QUARTER, type Event, type Hands, type Score } from './score.ts';

/** Writes the notes in a text the way somebody wants them. They are in braces: `{F#}`. */
export const named = (text: string, names: Names): string => text.replace(/\{([A-G][#b]?)\}/g, (_, it: string) => said(pitch(`${it}4`), names));

const MANY: Record<number, string> = { 0.25: 'a quarter of a beat', 0.5: 'half a beat', 0.75: 'three quarters of a beat', 1: 'one beat', 1.5: 'one and a half beats', 2: 'two beats', 3: 'three beats', 4: 'four beats' };
/** How long something is, counted in beats. */
export function beats(long: number, [, of]: Score['time']): string {
  const many = long / ((QUARTER * 4) / of);
  return MANY[many] ?? `${many} beats`;
}
/** Where a note is, for somebody who cannot see it. */
const place = (octave: number): string => ({ 2: 'very low ', 3: 'low ', 4: '', 5: 'high ', 6: 'very high ' })[octave] ?? '';

function one(e: Event, time: Score['time'], names: Names): string {
  const long = beats(e.long, time);
  if (!e.notes.length) return `rest, ${long}`;
  if (e.notes.every((n) => n.held)) return `hold on, ${long}`;
  return `${e.notes.map((n) => `${place(n.pitch.octave)}${said(n.pitch, names)}${n.finger ? ` with ${n.finger}` : ''}`).join(' and ')}, ${long}`;
}
/** Every bar in words, one line each. */
export function spoken(it: Score, names: Names, hands: Hands = 'both'): { bar: number; lines: string[] }[] {
  const playing = handsOf(hands).filter((hand) => it[hand].length);
  return it.bars.map((_, bar) => ({
    bar: numberOf(it, bar),
    lines: playing.map((hand) => `${hand === 'right' ? 'Right' : 'Left'} hand: ${it[hand].filter((e) => e.bar === bar).map((e) => one(e, it.time, names)).join('; ')}.`),
  }));
}
