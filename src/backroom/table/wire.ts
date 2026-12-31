/** What all the tables in the back room have in common: what one is called, how somebody gets their own chair back, and what they can be called there. */

/** What a table is called. Short enough to be read out loud, and there are a thousand million of them, so nobody guesses one. */
export const CODE = /^[a-z2-9]{6}$/;
/** What a browser shows to get its own chair back. It makes that up by itself, and never tells anybody else. */
export const KEY = /^[0-9a-f]{32}$/;
/** What somebody wants to be called: letters and numbers, and what else there is in names. */
export const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'’-]{0,13}$/u;
export const LONGEST = 14;
export const named = (text: string): string => text.normalize('NFC').replace(/\s+/g, ' ').trim();
/** A code the way somebody may have written it down: `K7M-P2X`. */
export const coded = (text: string): string => text.toLowerCase().replace(/[\s-]+/g, '');
/** And the way it is easiest to read. */
export const spelled = (code: string): string => `${code.slice(0, 3)}-${code.slice(3)}`;

/** Why there is no table: there is nowhere to keep one, there have been too many today, or it has been cleared away. */
export type Why = 'closed' | 'full' | 'gone';

/** What the server says about any table, whatever gets played there. */
export interface Common {
  table: string;
  /** It goes up with everything that happens. */
  version: number;
  chairs: readonly ({ name: string } | null)[];
  /** Where whoever asks sits, or -1 if they are only watching. */
  me: number;
  /** How many milliseconds are left until something happens by itself, or 0 if nothing does. Clocks may be wrong, but not by how much time goes by. */
  left: number;
}
/** What somebody can ask for, wherever they sit. */
export type Open = { do: 'open'; key: string; name: string };
export type At<What extends string> = { do: What; table: string; key: string };
