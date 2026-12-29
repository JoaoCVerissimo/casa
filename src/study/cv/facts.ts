import { chapters, projects, type Chapter } from '../../data/profile';

/** What a CV makes out of `profile.ts`: the same facts as on the shelf and in the book, only in the order that somebody in a hurry reads them. */

/** One place to work at, and everything somebody has been there, the newest first. */
export interface Employer {
  org: string;
  place: string;
  /** From the first day there to the last one, in words. */
  when: string;
  roles: Chapter[];
}

/** These two are not jobs. Everything else is, so a new job turns up by itself. */
const [STUDIES, PAPER] = ['tomar', 'paper'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2022-03" the way people write it. */
export const month = (at: string): string => `${MONTHS[Number(at.slice(5, 7)) - 1]} ${at.slice(0, 4)}`;
export const span = (from: string, to: string | null): string => (to ? `${month(from)} to ${month(to)}` : `Since ${month(from)}`);

export function employers(all: readonly Chapter[]): Employer[] {
  const jobs = all.filter((c) => c.id !== STUDIES && c.id !== PAPER).sort((a, b) => b.from.localeCompare(a.from));
  const out: Employer[] = [];
  for (const job of jobs) {
    const last = out.at(-1);
    if (last?.org === job.org) last.roles.push(job);
    else out.push({ org: job.org, place: job.place, when: '', roles: [job] });
  }
  for (const it of out) it.when = span(it.roles.at(-1)!.from, it.roles[0]!.to);
  return out;
}

export const work = employers(chapters);
export const studies = chapters.find((c) => c.id === STUDIES)!;
export const paper = chapters.find((c) => c.id === PAPER)!;

/** As many as fit onto two pages. GitHub has the others. */
const FIT = 6;
export const newest = [...projects].sort((a, b) => b.since.localeCompare(a.since)).slice(0, FIT);
export const others = projects.length - newest.length;
