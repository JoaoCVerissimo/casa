import type { Album } from '../records';

/** Minutes and seconds. */
export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** What a side is called. */
export const letter = (side: number): string => 'AB'[side] ?? String(side + 1);

/** The same thing the way somebody would say it. */
export const minutes = (seconds: number): string => {
  const many = Math.max(1, Math.round(seconds / 60));
  return many === 1 ? 'a minute' : `${many} minutes`;
};

/** Whose record it is, and from when. Files that somebody brings along do not always say. */
export const whose = ({ artist, year }: Album): string => [artist, year].filter(Boolean).join(', ') || 'Your own music';
