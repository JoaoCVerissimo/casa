/** What there is in the kitchen, and what each sheet says. Nothing in here may need a browser, because the pages are made from it. */
export interface Sheet {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  text: string;
}

export const sheets = [
  { id: 'recipes', name: 'The recipe box', text: 'Recipes that work out the amounts for two or for nine, and go through every step with you. Six of them came with the house. Yours go in between, and stay in this browser.' },
  { id: 'list', name: 'The shopping list', text: 'What several recipes need, added up and in the order of a shop. Write your own things between them, and tick off what is in the basket.' },
  { id: 'timers', name: 'The egg timer', text: 'As many timers as there are pots, each with a name. They ring wherever you are in the house, and are still right after the screen has been dark.' },
] as const satisfies Sheet[];
export type SheetId = (typeof sheets)[number]['id'];
