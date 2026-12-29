/** Everything in the study that has an address of its own: what the links are called, and what `<title>` and the search engines get to see. */
import { person } from '../data/profile';

export const things = [
  { id: 'cv', name: 'The CV', text: `The CV of ${person.name}, ${person.role.charAt(0).toLowerCase()}${person.role.slice(1)}. Two pages, ready to print or to save as a PDF.` },
  { id: 'shelf', name: 'The shelf', text: `${person.line} One book for everything ${person.name} has made so far.` },
  { id: 'book', name: 'The pop-up book', text: `A paper pop-up book about how ${person.name} got from a sports shop in Samora Correia to leading software teams.` },
  { id: 'tv', name: 'The television', text: `${person.line} On page 100 of the last teletext service on air.` },
] as const;
export type StudyId = (typeof things)[number]['id'];
