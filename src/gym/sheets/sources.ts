/** Where all of this comes from. */
import { h } from '../../casa/dom';

/** What they say, who they are, and where. What comes after that is not from them: it is how it is in here. */
const PAPERS: readonly (readonly [what: string, who: string, href: string, here?: string])[] = [
  ['Four sets a week for every muscle are enough to get somewhere, with a weight that allows 6 to 15 repetitions, or with a lighter one for up to 40, until no more are possible. Circles take about half the time', 'Iversen and others, 2021', 'https://pubmed.ncbi.nlm.nih.gov/34125411/'],
  ['Ten sets a week or more are better for growing, and a set is hard enough with about two or three repetitions left', 'the American College of Sports Medicine, 2026', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12965823/'],
  ['Doing two exercises in turns builds as much as doing them one after the other, but less gets done when both are for the same muscles', 'Zhang and others, 2025', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12011898/'],
  ['Resting for more than a minute seems to help a little, and more than a minute and a half does not add much', 'Singer and others, 2024', 'https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full', 'In here the same exercise only comes back after two minutes.'],
  ['Pressing against something that does not move makes muscles stronger and larger as well, and larger still if they are long meanwhile', 'Oranchuk and others, 2019', 'https://pubmed.ncbi.nlm.nih.gov/30580468/', 'A lot of the plan that is easy on the hands works like that.'],
  ['Which exercises work best for the triceps', 'ACE', 'https://www.acefitness.org/certifiednewsarticle/2884/ace-study-reveals-best-triceps-exercises/'],
  ['And which ones for the back', 'ACE', 'https://www.acefitness.org/education-and-resources/professional/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise'],
  ['What to mind with loose joints', 'The Ehlers-Danlos Society', 'https://www.ehlers-danlos.com/physical-therapy/'],
];

export const sources = (): HTMLElement =>
  h('details', null, h('summary', null, 'Where this comes from'), h('ul', { class: 'papers' }, PAPERS.map(([what, who, href, here]) => h('li', null, `${what}: `, h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, who), '.', here && ` ${here}`))));
