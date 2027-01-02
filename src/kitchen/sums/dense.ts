/**
 * What a level cup of something weighs, in grams. From FoodData Central of the United States Department of Agriculture
 * (SR Legacy), by its number there: fdc.nal.usda.gov/food-details/169761/measures is the flour, for example.
 *
 * Between a cup and the scales there is always a guess: how hard somebody has pressed the flour. So whatever goes through
 * here says `about`. And what is not on this list stays in its cup, because then nobody knows.
 */
export const CUP: Readonly<Record<string, readonly [grams: number, id: number]>> = {
  flour: [125, 169761],
  sugar: [200, 169655],
  'brown sugar': [220, 168833],
  'icing sugar': [120, 169656],
  butter: [227, 173410],
  milk: [244, 171265],
  'olive oil': [216, 171413],
  honey: [339, 169640],
  'long-grain rice': [185, 169756],
  cocoa: [86, 169593],
  oats: [81, 173904],
  cornflour: [128, 169698],
  salt: [292, 173468],
  yoghurt: [245, 171284],
  cream: [238, 170859],
};
/** Cups as they are on American labels, in millilitres. */
const ML = 240;
/** Grams of one millilitre of it, or null if nobody has told me. */
export const dense = (id: string): number | null => (Object.hasOwn(CUP, id) ? CUP[id]![0] / ML : null);
