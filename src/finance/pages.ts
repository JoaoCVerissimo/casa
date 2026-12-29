/** The places in the finance room, and what each of them says. Nothing in here may need a browser, because the pages are made from it. */
export interface Sheet {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  text: string;
  /** Needs more room than the others. */
  wide?: boolean;
}

export const sheets = [
  { id: 'stocks', name: 'Stock prices', text: 'Shares, funds, indices, currencies and coins. Look one up, and keep it on the board.' },
  { id: 'markets', name: 'The markets', text: 'Which of them are open right now, and how they are doing.' },
  { id: 'gold', name: 'Gold and silver', text: 'What an ounce costs right now, and what yours is worth.' },
  { id: 'bitcoin', name: 'Bitcoin', text: 'What it costs right now, trade by trade.' },
  { id: 'cycles', name: 'Bitcoin cycles', text: 'The price next to its realized, balanced and terminal price, since the beginning.', wide: true },
  { id: 'savings', name: 'Savings over time', text: 'So much a month, for so many years. What becomes of it, and what that still buys.' },
  { id: 'vault', name: 'The vault', text: 'There is gold in here as well. But what I keep in it is a film that I want to be reminded of.', wide: true },
] as const satisfies Sheet[];
export type SheetId = (typeof sheets)[number]['id'];
