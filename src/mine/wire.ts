/** What a browser and the server say to each other about the lock of this house, and about what whoever lives here takes along to their other devices. */

/** How the lock is made. Everybody may know that. It says nothing about the password, only what to do with it. */
export interface Lock {
  salt: string;
  rounds: number;
}
export type Ask =
  | { do: 'lock' }
  /** Is there anything newer than number `have`? */
  | { do: 'look'; proof: string; have: number }
  /** This is the newest now, unless somebody else has put something in after number `after`. */
  | { do: 'put'; proof: string; after: number; text: string }
  /** Throws everything out. Nothing but a note stays behind that says so. */
  | { do: 'empty'; proof: string };

export type Why =
  /** Nobody can reach the database, or there is none. */
  | 'closed'
  /** This is not the password. */
  | 'no'
  /** Somebody at this address has tried too many wrong ones. */
  | 'slow'
  /** Somebody else was faster. */
  | 'old';
/** `at` is the number of the newest. If that is not the one somebody has already, `text` is what is in it, and nothing if it was emptied. */
export type Reply = { lock: Lock | null } | { at: number; text?: string } | { why: Why };

/** So long can it get, in letters. That is years of a diary. */
export const LONG = 2_000_000;
/** What the key is locked in with, for a certain number. */
export const about = (at: number): string => `trunk ${at}`;
