/** The one film in the vault. Nothing else plays in there. If it is ever gone from YouTube, the weekly round says so. */
export const FILM = {
  id: '7-thgLAYWd0',
  title: 'This Is Financial Advice',
  by: 'Andrei Jikh',
  /** How long it is, in seconds. */
  seconds: 1531,
} as const;

/** Whoever has only just begun, or has seen nearly all of it, starts again at the beginning. In seconds. */
const [BARELY, NEARLY] = [15, 30];
/** Where somebody goes on who has been so far, in seconds. */
export const resumed = (at: number): number => (at >= BARELY && at <= FILM.seconds - NEARLY ? Math.floor(at) : 0);
