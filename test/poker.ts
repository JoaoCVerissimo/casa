/** Cards the way people write them down: `As Kh 10d`. */
export const cards = (text: string): number[] => text.split(' ').map((it) => {
  const [, rank, suit] = /^(A|K|Q|J|10|[2-9])([shdc])$/.exec(it)!;
  return 'shdc'.indexOf(suit!) * 13 + ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(rank!);
});

/** A pack with these on top. Everybody gets their cards one at a time, beginning after the button. */
export const pack = (text: string) => (): number[] => {
  const first = cards(text);
  return [...first, ...Array.from({ length: 52 }, (_, i) => i).filter((i) => !first.includes(i))];
};
