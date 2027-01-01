/** The places in the reading room, and what each of them says. Nothing in here may need a browser, because the pages are made from it. */
export interface Sheet {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  text: string;
}

export const sheets = [
  { id: 'books', name: 'The books', text: 'Pick one to read, or to listen to. You can bring your own as well.' },
  { id: 'book', name: 'The open book', text: 'Turn the pages, or have it read to you.' },
  { id: 'radio', name: 'The radio', text: 'It reads books aloud, for as long as you like.' },
  { id: 'bindery', name: 'The bindery', text: 'It makes an e-book into a PDF, and a PDF into an e-book.' },
] as const satisfies Sheet[];
export type SheetId = (typeof sheets)[number]['id'];
