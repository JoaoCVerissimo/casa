/** What somebody wants to save, and what they think is going to happen to it. The shares are for a year: 0.03 is three percent. */
export interface Plan {
  start: number;
  monthly: number;
  years: number;
  growth: number;
  inflation: number;
  /** Whether they put in more every year, as everything gets more expensive. */
  raise: boolean;
}

/** How it goes, month by month. The first one is today. */
export interface Course {
  /** What they have put in so far. */
  paid: number[];
  /** What there is. */
  worth: number[];
  /** What that buys, in the money of today. */
  real: number[];
}

/** Money goes in at the end of every month. What a year does to it, twelve months do together. */
export function course({ start, monthly, years, growth, inflation, raise }: Plan): Course {
  const [grows, rises] = [(1 + growth) ** (1 / 12), (1 + inflation) ** (1 / 12)];
  const it: Course = { paid: [start], worth: [start], real: [start] };
  for (let m = 1; m <= Math.round(years * 12); m++) {
    const more = raise ? monthly * (1 + inflation) ** Math.floor((m - 1) / 12) : monthly;
    it.paid.push(it.paid.at(-1)! + more);
    it.worth.push(it.worth.at(-1)! * grows + more);
    it.real.push(it.worth.at(-1)! / rises ** m);
  }
  return it;
}

/** The first year in which what was added is more than what was put in, or null if that never happens. */
export function overtaken({ paid, worth }: Course): number | null {
  for (let end = 12; end < paid.length; end += 12) {
    const put = paid[end]! - paid[end - 12]!;
    if (worth[end]! - worth[end - 12]! - put > put) return end / 12;
  }
  return null;
}

/** So many moments of it, evenly spread, the last one being the end: what was put in, and what is there. */
export const steps = ({ paid, worth }: Course, many: number): { paid: number; worth: number }[] =>
  Array.from({ length: many }, (_, i) => Math.round(((i + 1) / many) * (paid.length - 1))).map((m) => ({ paid: paid[m]!, worth: worth[m]! }));
