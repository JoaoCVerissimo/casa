/** What things are made of. Every room uses these, and `scripts/bake.ts` reads how much light they give back. */

/** The four pictures of grain there are. See `grain.ts`. */
export const GRAINS = ['straight', 'figured', 'leather', 'mottled'] as const;
/** Metres of material in those pictures, along the grain and across it. */
export const CUT = [1.6, 0.8] as const;

export interface Skin {
  colour: string;
  grain: (typeof GRAINS)[number];
  /** How much of the grain shows, from 0 to 1. */
  depth: number;
  /** How polished it is, from 0 to 1. */
  gloss: number;
  /** Metal mirrors the room in its own colour. */
  metal?: boolean;
}

export const SKINS = {
  walnut: { colour: '#684832', grain: 'straight', depth: 0.5, gloss: 0.4 },
  panel: { colour: '#745037', grain: 'figured', depth: 0.6, gloss: 0.46 },
  dark: { colour: '#4c3223', grain: 'straight', depth: 0.45, gloss: 0.3 },
  oak: { colour: '#8c6c4d', grain: 'straight', depth: 0.42, gloss: 0.72 },
  plaster: { colour: '#ded2b8', grain: 'mottled', depth: 0.1, gloss: 0 },
  carpet: { colour: '#7d2325', grain: 'leather', depth: 0.34, gloss: 0 },
  bench: { colour: '#9a7450', grain: 'straight', depth: 0.6, gloss: 0.34 },
  floor: { colour: '#7a5d44', grain: 'straight', depth: 0.5, gloss: 0.3 },
  crate: { colour: '#a98a62', grain: 'straight', depth: 0.6, gloss: 0.05 },
  brick: { colour: '#7c5a49', grain: 'mottled', depth: 0.5, gloss: 0 },
  rope: { colour: '#c0a070', grain: 'leather', depth: 0.5, gloss: 0 },
  paper: { colour: '#ece0c4', grain: 'mottled', depth: 0.05, gloss: 0 },
  oxblood: { colour: '#692a22', grain: 'leather', depth: 0.34, gloss: 0.4 },
  green: { colour: '#2f4a3a', grain: 'leather', depth: 0.3, gloss: 0.3 },
  /** The blue of a police box, and the black glass of the sign on top of it. */
  blue: { colour: '#24538f', grain: 'straight', depth: 0.16, gloss: 0.42 },
  glass: { colour: '#0d0c0d', grain: 'mottled', depth: 0.04, gloss: 0.6 },
  brass: { colour: '#cda55c', grain: 'mottled', depth: 0.1, gloss: 0.86, metal: true },
  iron: { colour: '#4a4440', grain: 'mottled', depth: 0.22, gloss: 0.5, metal: true },
  steel: { colour: '#b9b6b0', grain: 'mottled', depth: 0.08, gloss: 0.8, metal: true },
} satisfies Record<string, Skin>;
export type SkinName = keyof typeof SKINS;

export const skinOf = (skin: Skin | SkinName): Skin => (typeof skin === 'string' ? SKINS[skin] : skin);

/** There are only a few colours, and every board asks for one of them. */
const known = new Map<string, readonly [r: number, g: number, b: number]>();
/** An sRGB colour as light, so that it can be multiplied and added. */
export function linear(hex: string): readonly [r: number, g: number, b: number] {
  let it = known.get(hex);
  if (!it) {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    known.set(hex, (it = [r!, g!, b!]));
  }
  return it;
}

/** How much of the light it gives back. A bit more than it really would: eyes forgive that, and dark corners they do not. */
export function whiteOf(skin: Skin): number {
  const [r, g, b] = linear(skin.colour);
  return Math.min(0.88, 0.14 + 1.25 * (0.2126 * r + 0.7152 * g + 0.0722 * b));
}
