/** The tables in the back room, and what each of them says. Nothing in here may need a browser, because the pages are made from it. */
export interface Sheet {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  text: string;
}

export const sheets = [
  { id: 'poker', name: 'Poker', text: 'Texas hold’em for two to six. Open a table and send the others its link, or sit down at one of theirs. The chips are only chips: nobody can buy any, and nobody can take them home.' },
  { id: 'sueca', name: 'Sueca', text: 'The card game everybody in Portugal knows: two against two, with forty cards. Send the others a link, or play with the house, which takes every chair that is free.' },
  { id: 'bisca', name: 'Bisca', text: 'For two people with three cards each, the way it is played in cafés all over Portugal. It takes five minutes, and it is a good one to begin with. Send somebody the link, or play against the house.' },
] as const satisfies Sheet[];
export type SheetId = (typeof sheets)[number]['id'];
