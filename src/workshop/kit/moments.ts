/** Moments in a film, the way people write them. */

/** 0:12.4, 1:02:03.45. As exact as it has to be, and never more than a hundredth of a second. */
export function clock(seconds: number): string {
  const all = Math.max(0, Math.round(seconds * 100));
  const [h, m, s] = [Math.floor(all / 360_000), Math.floor(all / 6000) % 60, (all % 6000) / 100];
  const rest = s.toFixed(2).padStart(5, '0').replace(/0$/, '');
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
}

/** Reads it again: 1:02:03.4, 62:03, 12,5 or just 90. Null when it is something else. */
export function moment(text: string): number | null {
  const it = /^(?:(?:(\d+):)?(\d+):)?(\d+(?:[.,]\d*)?|[.,]\d+)$/.exec(text.trim());
  if (!it) return null;
  const [h, m, s] = [Number(it[1] ?? 0), Number(it[2] ?? 0), Number(it[3]!.replace(',', '.'))];
  // Nobody writes 1:75. An hour and 70 minutes neither.
  if ((it[2] !== undefined && s >= 60) || (it[1] !== undefined && m >= 60)) return null;
  return h * 3600 + m * 60 + s;
}

/** The part to keep, once one of its ends has moved. It stays inside of the film, and never gets shorter than `least`. */
export function kept([from, to]: readonly [number, number], long: number, moved: 'from' | 'to', least = 0.1): [from: number, to: number] {
  const gap = Math.min(least, long);
  // Whichever end somebody holds goes where they want it. The other one makes room.
  if (moved === 'from') {
    const a = Math.min(Math.max(0, from), long - gap);
    return [a, Math.min(long, Math.max(to, a + gap))];
  }
  const b = Math.max(Math.min(long, to), gap);
  return [Math.max(0, Math.min(from, b - gap)), b];
}

/** Where ffmpeg has seen whole pictures, which is the only place where a film can begin. It counts from `since`. */
export const wholes = (log: string, since: number): number[] =>
  [...log.matchAll(/Parsed_showinfo\S* @ \S+ n:\s*\d+ pts:\s*\S+ pts_time:(-?[\d.]+)/g)].map((m) => since + Number(m[1]));
