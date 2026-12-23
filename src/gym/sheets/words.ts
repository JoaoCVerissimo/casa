/** How the gym says things. */
import type { Phase } from '../training/session';
import { MOVES } from '../coach/moves/index';
import { exercise, MUSCLE_NAMES, type Id, type Need } from '../training/exercises';
import { daysAgo } from '../training/diary';

export const and = (words: readonly string[]): string => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
export const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;

const NEEDS: Record<Need, string> = { dumbbells: 'dumbbells', chair: 'a chair', table: 'a heavy table', door: 'a solid door', towel: 'a towel', wall: 'a wall' };
/** Things to have at hand, for all of these together. */
export function needs(ids: readonly Id[]): string {
  const all = new Set(ids.flatMap((id) => exercise(id).needs ?? []));
  return and((Object.keys(NEEDS) as Need[]).filter((n) => all.has(n)).map((n) => NEEDS[n]));
}

/** One dumbbell in each hand, instead of only one. */
export const pair = (id: Id): boolean => !!MOVES[id].props?.some((p) => p.kind === 'dumbbell' && p.in === 'each');
export const heavy = (id: Id, kg: number): string => `${pair(id) ? '2 × ' : ''}${kg} kg`;

export const muscles = (id: Id): string => {
  const [first, ...rest] = exercise(id).works.map((m) => MUSCLE_NAMES[m]);
  return and([first!, ...rest.map((m) => m.toLowerCase())]);
};

export const LEVELS = { 1: 'Good to begin with', 2: 'Takes some practice', 3: 'Hard' } as const;
export const SIDES = { left: 'Left side', right: 'Right side' } as const;
export const PHASES: Record<Phase, string> = { ready: 'Get ready', warm: 'Warm-up', work: 'Work', rest: 'Rest', cool: 'Cool-down' };

/** 90 is 1½ minutes, and 100 is 100 seconds. */
export function lasting(seconds: number): string {
  const halves = seconds / 30;
  if (seconds < 60 || halves % 1) return many(seconds, 'second');
  const [whole, half] = [Math.floor(halves / 2), halves % 2];
  return `${whole}${half ? '½' : ''} ${whole === 1 && !half ? 'minute' : 'minutes'}`;
}
/** Like on a clock: 12:05. */
export const clocked = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function ago(at: string, now = new Date()): string {
  const days = daysAgo(at, now);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return days < 61 ? `${Math.round(days / 7)} weeks ago` : 'a long time ago';
}
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
