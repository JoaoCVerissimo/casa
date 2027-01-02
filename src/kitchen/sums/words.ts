/** What people call things in a kitchen, in English and in Portuguese. `read.ts` looks for these words, and `write.ts` uses them. */

export type Tongue = 'en' | 'pt';
/** One of it, and more than one. */
type Pair = readonly [one: string, many: string];

export interface Unit {
  id: string;
  /** What it measures. `own` is for what has no size anybody agrees on, like a clove or a tin. */
  kind: 'weight' | 'volume' | 'own';
  /** In grams or millilitres. */
  size: number;
  en: Pair;
  pt: Pair;
  /** Other ways to write it. */
  also: readonly string[];
  /** Nobody takes a part of it. */
  whole?: boolean;
}

const same = (it: string): Pair => [it, it];
const own = (id: string, en: Pair, pt: Pair, also: readonly string[] = [], whole = false): Unit => ({ id, kind: 'own', size: 0, en, pt, also, whole });

/**
 * Cups and spoons are the ones on American labels: 240, 15 and 5 millilitres (21 CFR 101.9). A Portuguese `chávena` and a
 * `xícara` are whatever is in the cupboard, so they stay what they are.
 */
export const UNITS: readonly Unit[] = [
  { id: 'g', kind: 'weight', size: 1, en: same('g'), pt: same('g'), also: ['gr', 'grs', 'gram', 'grams', 'gramme', 'grammes', 'grama', 'gramas'] },
  { id: 'kg', kind: 'weight', size: 1000, en: same('kg'), pt: same('kg'), also: ['kgs', 'kilo', 'kilos', 'quilo', 'quilos', 'kilogram', 'kilograms', 'quilograma', 'quilogramas'] },
  { id: 'oz', kind: 'weight', size: 28.3495, en: same('oz'), pt: same('oz'), also: ['ounce', 'ounces', 'onça', 'onças'] },
  { id: 'lb', kind: 'weight', size: 453.592, en: same('lb'), pt: same('lb'), also: ['lbs', 'pound', 'pounds', 'libra', 'libras'] },
  { id: 'ml', kind: 'volume', size: 1, en: same('ml'), pt: same('ml'), also: ['millilitre', 'millilitres', 'milliliter', 'milliliters', 'mililitro', 'mililitros'] },
  { id: 'cl', kind: 'volume', size: 10, en: same('cl'), pt: same('cl'), also: ['centilitre', 'centilitres', 'centilitro', 'centilitros'] },
  { id: 'dl', kind: 'volume', size: 100, en: same('dl'), pt: same('dl'), also: ['decilitre', 'decilitres', 'decilitro', 'decilitros'] },
  { id: 'l', kind: 'volume', size: 1000, en: same('l'), pt: same('l'), also: ['lt', 'litre', 'litres', 'liter', 'liters', 'litro', 'litros'] },
  { id: 'tsp', kind: 'volume', size: 5, en: same('tsp'), pt: ['colher de chá', 'colheres de chá'], also: ['tsps', 'teaspoon', 'teaspoons', 'c. de chá', 'c. chá', 'colher de cha', 'colheres de cha', 'colher (chá)', 'colheres (chá)', 'colher (de chá)', 'colheres (de chá)'] },
  { id: 'dsp', kind: 'volume', size: 10, en: ['dessertspoon', 'dessertspoons'], pt: ['colher de sobremesa', 'colheres de sobremesa'], also: ['dsp', 'c. de sobremesa', 'colher (sobremesa)', 'colheres (sobremesa)'] },
  { id: 'tbsp', kind: 'volume', size: 15, en: same('tbsp'), pt: ['colher de sopa', 'colheres de sopa'], also: ['tbsps', 'tbs', 'tablespoon', 'tablespoons', 'c. de sopa', 'c. sopa', 'colher (sopa)', 'colheres (sopa)', 'colher (de sopa)', 'colheres (de sopa)'] },
  { id: 'cup', kind: 'volume', size: 240, en: ['cup', 'cups'], pt: ['cup', 'cups'], also: [] },
  { id: 'floz', kind: 'volume', size: 30, en: same('fl oz'), pt: same('fl oz'), also: ['fl. oz', 'fl. oz.', 'fluid ounce', 'fluid ounces'] },
  own('chávena', ['teacup', 'teacups'], ['chávena', 'chávenas'], ['chávena de chá', 'chávenas de chá', 'chavena', 'chavenas']),
  own('xícara', ['xícara', 'xícaras'], ['xícara', 'xícaras'], ['xícara de chá', 'xícaras de chá', 'xícara (chá)', 'xícaras (chá)', 'xicara', 'xicaras']),
  own('copo', ['glass', 'glasses'], ['copo', 'copos']),
  own('pint', ['pint', 'pints'], ['pint', 'pints']),
  own('stick', ['stick', 'sticks'], ['pau', 'paus'], [], true),
  own('clove', ['clove', 'cloves'], ['dente', 'dentes'], [], true),
  own('slice', ['slice', 'slices'], ['fatia', 'fatias'], ['rasher', 'rashers', 'rodela', 'rodelas'], true),
  own('tin', ['tin', 'tins'], ['lata', 'latas'], ['can', 'cans']),
  own('jar', ['jar', 'jars'], ['frasco', 'frascos']),
  own('pot', ['pot', 'pots'], ['pote', 'potes'], ['copinho', 'copinhos']),
  own('packet', ['packet', 'packets'], ['pacote', 'pacotes'], ['pack', 'packs', 'package', 'packages', 'sachet', 'sachets', 'saqueta', 'saquetas', 'embalagem', 'embalagens']),
  own('bunch', ['bunch', 'bunches'], ['molho', 'molhos'], ['ramo', 'ramos']),
  own('sprig', ['sprig', 'sprigs'], ['raminho', 'raminhos'], ['pé', 'pés'], true),
  own('leaf', ['leaf', 'leaves'], ['folha', 'folhas'], ['sheet', 'sheets'], true),
  own('head', ['head', 'heads'], ['cabeça', 'cabeças']),
  own('stalk', ['stalk', 'stalks'], ['talo', 'talos'], ['rib', 'ribs'], true),
  own('strip', ['strip', 'strips'], ['tira', 'tiras'], [], true),
  own('piece', ['piece', 'pieces'], ['pedaço', 'pedaços'], ['posta', 'postas'], true),
  own('pinch', ['pinch', 'pinches'], ['pitada', 'pitadas'], [], true),
  own('handful', ['handful', 'handfuls'], ['mão-cheia', 'mãos-cheias'], ['mão cheia', 'mãos cheias', 'punhado', 'punhados'], true),
  own('drizzle', ['drizzle', 'drizzles'], ['fio', 'fios'], ['splash', 'splashes', 'dash', 'dashes'], true),
  own('knob', ['knob', 'knobs'], ['noz', 'nozes'], [], true),
];
export const unitOf = (id: string): Unit => UNITS.find((u) => u.id === id)!;

/** Numbers somebody has written as words. */
export const NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  um: 1, uma: 1, dois: 2, duas: 2, três: 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
  'half a dozen': 6, 'meia dúzia': 6, 'a dozen': 12, 'uma dúzia': 12, 'half a': 0.5, 'half an': 0.5, half: 0.5, meio: 0.5, meia: 0.5, a: 1, an: 1,
};

/** Where something is in a shop, in the order somebody walks through it. */
export const AISLES = {
  greens: 'Fruit and vegetables',
  bread: 'Bread',
  meat: 'Meat',
  fish: 'Fish',
  dairy: 'Milk, cheese and eggs',
  dry: 'Flour, rice and pasta',
  spices: 'Herbs, spices and baking',
  tins: 'Tins, oils and vinegar',
  drinks: 'Wine and drinks',
  frozen: 'Frozen',
  rest: 'Everything else',
} as const;
export type Aisle = keyof typeof AISLES;

/** Something that can be bought. `some` means that one counts it, so two of them are called something else than one. */
export interface Good {
  id: string;
  aisle: Aisle;
  en: readonly string[];
  pt: readonly string[];
  some: boolean;
}
const lot = (aisle: Aisle, some: boolean, text: string): Good[] =>
  text.trim().split('\n').map((line) => {
    const [en, pt = ''] = line.split('|').map((half) => half.trim().split(/\s*,\s*/).filter(Boolean));
    return { id: en![0]!.split('/')[0]!, aisle, en: en!, pt: pt as string[], some };
  });

/**
 * What the same thing is called, one thing per line: English on the left, Portuguese on the right, and the usual name
 * first. Where something is counted, every name comes as one and as many, like `egg/eggs`.
 */
export const GOODS: readonly Good[] = [
  ...lot('greens', true, `
potato/potatoes | batata/batatas
sweet potato/sweet potatoes | batata-doce/batatas-doces, batata doce/batatas doces
onion/onions | cebola/cebolas
red onion/red onions | cebola roxa/cebolas roxas
spring onion/spring onions, scallion/scallions | cebolinho/cebolinhos
shallot/shallots | chalota/chalotas
carrot/carrots | cenoura/cenouras
tomato/tomatoes | tomate/tomates
cherry tomato/cherry tomatoes | tomate cereja/tomates cereja
red pepper/red peppers, red bell pepper/red bell peppers | pimento vermelho/pimentos vermelhos
green pepper/green peppers, green bell pepper/green bell peppers | pimento verde/pimentos verdes
pepper/peppers, bell pepper/bell peppers | pimento/pimentos
courgette/courgettes, zucchini/zucchinis | curgete/curgetes, courgette/courgettes
aubergine/aubergines, eggplant/eggplants | beringela/beringelas
cucumber/cucumbers | pepino/pepinos
leek/leeks | alho-francês/alhos-franceses, alho francês/alhos franceses
turnip/turnips | nabo/nabos
mushroom/mushrooms | cogumelo/cogumelos
lemon/lemons | limão/limões
lime/limes | lima/limas
orange/oranges | laranja/laranjas
apple/apples | maçã/maçãs
pear/pears | pera/peras, pêra/pêras
banana/bananas | banana/bananas
avocado/avocados | abacate/abacates
chilli/chillies, chili/chilies, red chilli/red chillies | malagueta/malaguetas, piripíri fresco/piripíris frescos
pumpkin/pumpkins | abóbora/abóboras`),
  ...lot('greens', false, `
garlic | alho, alhos
kale, collard greens, spring greens | couve galega, caldo verde, couve-galega
cabbage | couve, repolho, couve-lombarda
spinach | espinafres, espinafre
lettuce | alface
broccoli | brócolos
cauliflower | couve-flor
celery | aipo
ginger | gengibre
coriander, cilantro, fresh coriander | coentros, coentro
parsley, flat-leaf parsley | salsa
mint | hortelã
basil | manjericão
rosemary | alecrim
thyme | tomilho
strawberries, strawberry | morangos, morango
grapes | uvas`),
  ...lot('bread', false, `
bread | pão
cornbread, broa | broa, broa de milho
breadcrumbs | pão ralado`),
  ...lot('meat', true, `
chicken/chickens | frango/frangos
chicken breast/chicken breasts | peito de frango/peitos de frango
chicken thigh/chicken thighs | coxa de frango/coxas de frango
sausage/sausages | salsicha/salsichas
chouriço/chouriços, chorizo/chorizos | chouriço/chouriços
linguiça/linguiças | linguiça/linguiças
duck/ducks | pato/patos`),
  ...lot('meat', false, `
beef | carne de vaca, vaca
minced beef, ground beef, beef mince | carne picada
pork | porco, carne de porco
bacon | bacon, toucinho
ham | fiambre, presunto
lamb | borrego`),
  ...lot('fish', false, `
salt cod, bacalhau, dried salt cod | bacalhau, bacalhau demolhado, bacalhau seco
cod | bacalhau fresco
clams, clam | amêijoas, amêijoa, ameijoas
mussels | mexilhões
prawns, shrimp, shrimps | camarão, camarões
squid | lulas, lula
octopus | polvo
sardines | sardinhas
salmon | salmão
tuna | atum
hake | pescada`),
  ...lot('dairy', true, `
egg/eggs | ovo/ovos
egg yolk/egg yolks | gema/gemas
egg white/egg whites | clara/claras`),
  ...lot('dairy', false, `
milk, whole milk | leite, leite gordo, leite meio-gordo
butter, unsalted butter | manteiga, manteiga sem sal
cream, double cream, heavy cream, whipping cream | natas
yoghurt, yogurt, natural yoghurt, plain yoghurt, plain yogurt | iogurte, iogurte natural
cheese | queijo
parmesan | parmesão
mozzarella | mozarela, mozzarella`),
  ...lot('dry', false, `
flour, plain flour, all-purpose flour | farinha, farinha de trigo, farinha sem fermento
self-raising flour | farinha com fermento
cornflour, cornstarch | amido de milho, maizena
sugar, white sugar, granulated sugar, caster sugar | açúcar, açúcar branco
brown sugar | açúcar amarelo, açúcar mascavado
icing sugar, powdered sugar | açúcar em pó
rice | arroz
short-grain rice, pudding rice | arroz carolino
long-grain rice, white rice | arroz agulha
pasta, spaghetti | massa, esparguete
oats, rolled oats, porridge oats | aveia, flocos de aveia
lentils | lentilhas
almonds | amêndoas, amêndoa
walnuts | nozes
raisins | passas
honey | mel
chocolate, dark chocolate | chocolate
cocoa, cocoa powder | cacau, cacau em pó`),
  ...lot('spices', true, `
bay leaf/bay leaves | folha de louro/folhas de louro, louro/louro
cinnamon stick/cinnamon sticks | pau de canela/paus de canela
vanilla pod/vanilla pods | vagem de baunilha/vagens de baunilha`),
  ...lot('spices', false, `
salt, sea salt, fine salt | sal, sal fino
coarse salt | sal grosso
black pepper, ground black pepper | pimenta, pimenta preta
salt and pepper, salt and black pepper | sal e pimenta
cinnamon, ground cinnamon | canela, canela em pó
paprika, sweet paprika | colorau, pimentão doce
piri-piri | piripíri, piri-piri
cumin, ground cumin | cominhos
nutmeg | noz-moscada
oregano | orégãos
turmeric | curcuma, açafrão-da-índia
baking powder | fermento, fermento em pó
bicarbonate of soda, baking soda | bicarbonato de sódio
yeast, dried yeast, instant yeast | fermento de padeiro, levedura
vanilla, vanilla extract | baunilha, extrato de baunilha`),
  ...lot('tins', false, `
olive oil, extra virgin olive oil | azeite, azeite virgem extra
oil, sunflower oil, vegetable oil, neutral oil | óleo
vinegar, white wine vinegar | vinagre
olives, black olives | azeitonas, azeitonas pretas
chopped tomatoes, tinned tomatoes | tomate pelado, tomate em lata
tomato paste, tomato purée | concentrado de tomate
chickpeas | grão, grão-de-bico
beans | feijão
coconut milk | leite de coco
mustard | mostarda
mayonnaise | maionese
stock, chicken stock, vegetable stock | caldo, caldo de galinha
straw potatoes, matchstick potatoes, shoestring potatoes | batata palha`),
  ...lot('drinks', false, `
white wine, dry white wine | vinho branco
red wine | vinho tinto
beer | cerveja
port | vinho do Porto
coffee | café`),
  ...lot('frozen', false, `
peas, frozen peas | ervilhas
ice cream | gelado`),
  ...lot('rest', false, `
water, cold water, boiling water, warm water | água, água fria, água quente, água a ferver`),
];

/** In small letters and without accents, which people leave out when they are in a hurry. */
export const bare = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

interface Name {
  good: Good;
  tongue: Tongue;
  one: string;
  many: string;
}
/** Every name there is, without its accents. The first one to use a name keeps it. */
const names = new Map<string, Name>();
for (const good of GOODS)
  for (const tongue of ['en', 'pt'] as const)
    for (const name of good[tongue]) {
      const [one, many = name] = name.split('/') as [string, string?];
      for (const it of [one, many]) if (!names.has(bare(it))) names.set(bare(it), { good, tongue, one, many: many || one });
    }
export const named = (text: string): Name | undefined => names.get(bare(text));

/** Words that say how something should be, and not what it is. */
const HOW = new Set(`
large medium small big whole fresh freshly ripe good dry dried raw cooked peeled chopped finely roughly coarsely thinly thickly sliced diced grated crushed minced
beaten melted softened soft cold warm hot lukewarm cubed halved quartered shredded rinsed drained toasted waxy floury about of the extra very live cleaned soaked desalted
grande grandes medio media medios medias pequeno pequena pequenos pequenas inteiro inteira inteiros inteiras fresco fresca frescos frescas maduro madura maduros maduras
picado picada picados picadas ralado ralada ralados raladas descascado descascada descascados descascadas cortado cortada cortados cortadas finamente derretida derretido
esmagado esmagada esmagados esmagadas laminado laminados batido batidos frio fria quente quentes bem de da do das dos demolhado demolhada vivas limpas`.trim().split(/\s+/));

/** What is left of an ingredient once everything that can be said about it is gone: what somebody would ask for in a shop. */
export function core(what: string): string {
  // `x 400 g tins of tomatoes` are tomatoes, and so are `(400 g) tins`.
  const tin = /^(?:x\s*)?\(?\d+\s*(?:g|kg|ml|oz)\)?\s+(?:tins?|cans?|latas?)\s+(?:of\s+|de\s+)?/iu;
  const first = what.replace(tin, /tomato/i.test(what) ? 'tinned ' : '').replace(/^x\s*\d+\s*(?:g|ml)\s+/iu, '').replace(/\([^)]*\)/g, ' ').split(/[,;:]| - | – | for | para | or | ou | cut | cortad[ao]s? /)[0]!.replace(/\s+/g, ' ').trim();
  // It may have a name of its own, like `chopped tomatoes`.
  if (named(first)) return first;
  let words = first.split(' ').filter(Boolean);
  const strip = (from: 'shift' | 'pop') => {
    while (words.length > 1 && HOW.has(bare(words.at(from === 'shift' ? 0 : -1)!))) {
      words[from]();
      if (named(words.join(' '))) return true;
    }
    return false;
  };
  if (strip('shift') || strip('pop')) return words.join(' ');
  const some = words.filter((w) => !HOW.has(bare(w)) || /^d[aeo]s?$/i.test(w));
  if (some.length) words = some;
  return words.join(' ') || first;
}

/** One name for the same thing, whatever it is called on the page. */
export const idOf = (what: string): string => {
  const it = core(what);
  return named(it)?.good.id ?? bare(it).replace(/(?<=\w{3})s$/, '');
};

/** Where to look for it. If nobody knows the whole name, the longest part of it that somebody knows decides. */
export function aisleOf(what: string): Aisle {
  const words = bare(core(what)).split(' ');
  for (let long = words.length; long > 0; long--)
    for (let at = words.length - long; at >= 0; at--) {
      const it = names.get(words.slice(at, at + long).join(' '));
      if (it) return it.good.aisle;
    }
  return 'rest';
}
