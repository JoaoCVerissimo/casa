/** What there is: a colour for every amount. The numbers are as good as everywhere else. */
export const WORTH = [1000, 500, 100, 25, 5, 1] as const;
/** Which of the four piles each kind goes to. There are never many of the largest and of the smallest ones, so those share. */
const PILE = [0, 0, 1, 2, 3, 3] as const;

/**
 * An amount in chips: four piles, and in each of them which kind there is, from the bottom to the top. Whoever has
 * something in front of them wants small ones as well, and whoever bets puts in as few as possible.
 */
export function piles(amount: number, change = false): number[][] {
  const all: number[][] = [[], [], [], []];
  WORTH.forEach((worth, kind) => {
    // So much stays for the smaller ones: four of each that is worth having.
    const keep = change ? WORTH.slice(kind + 1).reduce((sum, w) => sum + (w > 1 ? w * 4 : 0), 0) : 0;
    const many = Math.max(0, Math.floor((amount - keep) / worth));
    amount -= many * worth;
    all[PILE[kind]!]!.push(...Array<number>(many).fill(kind));
  });
  return all;
}

/** Somebody who raises goes up in steps of small chips. */
export const STEP = 5;
/** What the slider stands for. However odd the least and the most are, it reaches both. */
export const stepped = (to: number, [least, most]: readonly [least: number, most: number]): number => (to <= least ? least : to >= most - STEP / 2 ? most : Math.min(most, Math.max(least, Math.round(to / STEP) * STEP)));
