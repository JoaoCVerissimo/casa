import { type Findable, findable, plainly, search } from '../../lib/search';
import { type Figure, figures, type Star, stars } from './catalogue';
import { nameOf, WANDERERS, type Wanderer, type Xyz } from './heaven';
import { figureAt } from './tonight';

/** Everything in the sky that somebody can touch, look for, or send a link to. */

export type Thing = Findable & {
  /** Also the end of its address. */
  id: string;
  name: string;
} & ({ kind: 'planet'; body: Wanderer } | { kind: 'star'; star: Star; way: Xyz } | { kind: 'figure'; figure: Figure; way: Xyz });

/** What else people call them, in English and in Portuguese. */
const ALSO: Record<string, string> = {
  sun: 'sol', moon: 'lua', mercury: 'mercurio', mars: 'marte', saturn: 'saturno', uranus: 'urano', neptune: 'neptuno netuno', venus: 'morning evening star',
  polaris: 'pole star north polar', sirius: 'dog star', alcyone: 'pleiades seven sisters pleiades sete irmas', 'rigil-kentaurus': 'alpha centauri', alnilam: 'belt cinto',
  'ursa-major': 'big dipper plough plow maior', 'ursa-minor': 'little dipper menor', crux: 'cruzeiro do sul cruz', orion: 'hunter', cygnus: 'cisne', leo: 'leao', scorpius: 'escorpiao scorpio', sagittarius: 'sagitario teapot',
  taurus: 'touro', aries: 'carneiro', gemini: 'gemeos', cancer: 'caranguejo', virgo: 'virgem', libra: 'balanca', capricornus: 'capricornio capricorn', aquarius: 'aquario', pisces: 'peixes', lyra: 'lira', aquila: 'aguia',
};

const slug = (name: string): string => plainly(name).replace(/ /g, '-');
const known = (name: string, id: string, more = '') => ({ id, name, ...findable(name, `${more} ${ALSO[id] ?? ''}`) });

export const planets: Thing[] = WANDERERS.map((body) => ({ kind: 'planet', body, ...known(nameOf(body), body) }));
/** The best known first, so that they come first on every list. */
export const shapes: Thing[] = [...figures].sort((a, b) => a.rank - b.rank).map((figure) => ({ kind: 'figure', figure, way: figure.way, ...known(figure.latin, slug(figure.latin), figure.name === figure.latin ? '' : plainly(figure.name)) }));

/** All of them together, once the stars are there. */
export class Things {
  readonly planets = planets;
  readonly shapes = shapes;
  readonly lights: Thing[];
  private by: Map<string, Thing>;
  private names: Thing[];

  constructor(all: readonly Star[]) {
    // Most stars have no name. They get a number, by how bright they are.
    this.lights = all.map((star, i) => ({ kind: 'star', star, way: star.way, ...(star.name ? known(star.name, slug(star.name)) : { id: `star-${i + 1}`, name: 'A star without a name', plain: '', words: [], letters: '', more: [] }) }));
    this.names = [...planets, ...shapes, ...this.lights.filter((it) => it.plain)];
    this.by = new Map([...this.lights, ...shapes, ...planets].map((it) => [it.id, it]));
  }
  at = (id: string): Thing | undefined => this.by.get(id);
  find = (text: string, most = 8): Thing[] => search(this.names, text, most);

  /** The brightest star with a name in a figure. */
  best({ latin }: Figure): Thing | undefined {
    this.lit ??= this.lights.filter((it) => it.plain).reduceRight((lit, it) => (it.kind === 'star' ? lit.set(figureAt(it.way), it) : lit), new Map<string, Thing>());
    return this.lit.get(latin);
  }
  private lit?: Map<string, Thing>;
}

/** The figure that somebody points at, between the stars. */
export const shapeAt = (way: Xyz): Thing => {
  const latin = figureAt(way);
  return shapes.find((it) => it.name === latin)!;
};

let coming: Promise<Things> | undefined;
export const things = (): Promise<Things> => {
  coming ??= stars().then((all) => new Things(all));
  coming.catch(() => (coming = undefined));
  return coming;
};
