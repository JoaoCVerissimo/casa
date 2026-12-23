/** Where all of this comes from. */
import { h } from '../../casa/dom';

const PAPERS = [
  ['Four sets a week for every muscle are enough to get somewhere, and circles take about half the time', 'Iversen and others, 2021', 'https://pubmed.ncbi.nlm.nih.gov/34125411/'],
  ['Doing two exercises in turns builds as much as doing them one after the other', 'Zhang and others, 2025', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12011898/'],
  ['More than a minute and a half of rest does not add much', 'Singer and others, 2024', 'https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full'],
  ['Which exercises work best for the triceps', 'ACE', 'https://www.acefitness.org/certifiednewsarticle/2884/ace-study-reveals-best-triceps-exercises/'],
  ['And which ones for the back', 'ACE', 'https://www.acefitness.org/education-and-resources/professional/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise'],
  ['What to mind with loose joints', 'The Ehlers-Danlos Society', 'https://www.ehlers-danlos.com/physical-therapy/'],
] as const;

export const sources = (): HTMLElement =>
  h('details', null, h('summary', null, 'Where this comes from'), h('ul', { class: 'papers' }, PAPERS.map(([what, who, href]) => h('li', null, `${what}: `, h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, who), '.'))));
