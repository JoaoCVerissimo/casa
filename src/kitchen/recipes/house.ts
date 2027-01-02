/**
 * The six recipes that came with the house. They are in my own words. The amounts and the times are what several cooks
 * agree on, and `from` says who they are. What could make somebody ill is from an official place, and `safe` says which.
 */
import type { Recipe } from './recipe';

type Link = readonly [name: string, url: string];
export interface House extends Recipe {
  /** What it is, in a few words. */
  about: string;
  from: readonly Link[];
  safe: readonly Link[];
}

const COOKED: Link = ['FDA, on safe temperatures', 'https://www.fda.gov/food/buy-store-serve-safe-food/safe-food-handling'];
const EGGS: Link = ['FDA, on eggs', 'https://www.fda.gov/food/buy-store-serve-safe-food/what-you-need-know-about-egg-safety'];

const made = (it: Omit<House, 'makes' | 'source' | 'changed' | 'safe'> & { makes?: string; safe?: readonly Link[] }): House => ({ makes: 'people', source: '', changed: 0, safe: [], ...it });

export const HOUSE: readonly House[] = [
  made({
    id: 'caldo-verde', title: 'Caldo verde', about: 'Green soup from the north', serves: 6, minutes: 40,
    lines: ['600 g floury potatoes, peeled', '1 onion', '2 cloves of garlic', '1.5 l water', '1 chouriço, about 100 g', '250 g couve galega or kale, in very thin strips', '3 tbsp olive oil', 'salt to taste'],
    steps: [
      'Cut the potatoes, the onion and the garlic into pieces. Put them into a large pot with the water, a little salt and half of the olive oil.',
      'Put the whole chouriço in as well, and bring it to the boil. Simmer for 20 minutes, until the potatoes fall apart.',
      'Take out the chouriço, and cut it into thin slices. Blend the soup until it is smooth.',
      'Bring the soup back to the boil and put in the kale. Cook for 5 minutes without a lid, so that it stays green.',
      'Taste it for salt. Put a few slices of chouriço into every bowl, pour the soup over them, and finish with the rest of the olive oil.',
    ],
    note: 'The strips should be as thin as grass. Roll up a few leaves, and cut across the roll. Look at the packet of the chouriço: some have to be cooked through. Good with a slice of broa, the bread made of maize.',
    words: ['soup', 'portuguese', 'winter'],
    from: [['Pingo Doce', 'https://www.pingodoce.pt/receitas/caldo-verde-com-chourico/'], ['TeleCulinária', 'https://www.teleculinaria.pt/receitas/caldo-verde-com-chourico/'], ['Mulher Portuguesa', 'https://www.mulherportuguesa.com/receita/caldo-verde/']],
  }),
  made({
    id: 'bacalhau-a-bras', title: 'Bacalhau à Brás', about: 'Salt cod with eggs and thin fried potatoes', serves: 4, minutes: 30,
    lines: ['400 g salt cod, soaked and in shreds', '400 g straw potatoes', '6 eggs', '2 onions, in thin rings', '3 cloves of garlic, chopped', '3 tbsp olive oil', '1 handful of parsley, chopped', 'black olives', 'pepper to taste'],
    steps: [
      'Make sure that the cod is free of skin and bones. Pull it into thin shreds and dry it with a cloth.',
      'Put the olive oil, the onions and the garlic into a wide pan. Fry gently for 8 minutes, until they are soft and golden.',
      'Add the cod, and stir for 5 minutes.',
      'Stir in the straw potatoes, so that everything gets a little of the oil.',
      'Beat the eggs with some pepper and pour them over it. Keep stirring over a low heat until the eggs have set.',
      'Put the parsley and the olives on top, and bring it to the table at once.',
    ],
    note: 'In Portugal the eggs often stay creamy. The official advice is to cook them until they are firm, or until the middle has 71 °C, and for children, pregnant women and older people I would stick to that. If the cod is still salted, soak it in the fridge for a day or two, depending on how thick it is, and change the water several times. Taste before you add any salt.',
    words: ['fish', 'eggs', 'portuguese'],
    from: [['Vaqueiro', 'https://www.vaqueiro.pt/recipes/bacalhau-a--bras-197910'], ['TeleCulinária', 'https://www.teleculinaria.pt/receitas/bacalhau-a-bras/']],
    safe: [EGGS],
  }),
  made({
    id: 'ameijoas-a-bulhao-pato', title: 'Amêijoas à Bulhão Pato', about: 'Clams with garlic and coriander', serves: 4, minutes: 25,
    lines: ['1 kg live clams', '4 cloves of garlic, in slices', '4 tbsp olive oil', '100 ml white wine', '50 g coriander, chopped', '1 lemon', 'pepper to taste'],
    steps: [
      'Rinse the clams in cold water. Tap the ones that are open: whatever does not close is dead and goes into the bin, and so do the ones with a broken shell.',
      'Warm the olive oil and the garlic in a wide pan, until it smells good. The garlic should not get brown.',
      'Add the clams and the wine, and turn up the heat. Cook with the lid on for 5 minutes, and shake the pan now and then, until the clams have opened.',
      'Throw away every clam that is still closed.',
      'Stir in the coriander, some pepper and the juice of the lemon. Eat them right away, with bread for the sauce.',
    ],
    note: 'Clams bring their own salt, so taste first. Named after a poet, who liked to eat.',
    words: ['seafood', 'starter', 'portuguese', 'quick'],
    from: [['Vaqueiro', 'https://www.vaqueiro.pt/recipes/ameijoas-a-bulhao-pato-197909'], ['TeleCulinária', 'https://www.teleculinaria.pt/receitas/ameijoas-a-bulhao-pato-receita-facil/'], ['Pingo Doce', 'https://www.pingodoce.pt/receitas/ameijoas-a-bulhao-pato/']],
    safe: [['FDA, on seafood', 'https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely']],
  }),
  made({
    id: 'frango-assado', title: 'Frango assado', about: 'Roast chicken with lemon and paprika', serves: 4, minutes: 105,
    lines: ['1.5 kg chicken, whole', '5 cloves of garlic, crushed', '2 lemons', '3 tbsp olive oil', '1 tbsp paprika', '2 tsp coarse salt', 'piri-piri to taste'],
    steps: [
      'Heat the oven to 180 °C. Mix the garlic, the olive oil, the paprika, the salt and the juice of one lemon. Add piri-piri if you like it hot.',
      'Take the chicken out of the fridge, and rub all of that into it, inside as well. Put the other lemon into it, cut in two.',
      'Put it into a roasting dish with the breast up. Roast for 80 minutes, and pour what is in the dish over it two or three times.',
      'Put a thermometer into the thickest part of the thigh, without touching the bone. It is done at 74 °C, and not before. If it needs longer, give it longer.',
      'Let it rest for 10 minutes before you cut it up.',
    ],
    note: 'Nobody has to wash a chicken. It only spreads what is on it all over the kitchen. Wash your hands, the knife and the board afterwards. A larger chicken takes longer, and only the thermometer knows how long.',
    words: ['meat', 'chicken', 'oven', 'portuguese'],
    from: [['Pingo Doce', 'https://www.pingodoce.pt/receitas/frango-assado-no-forno/'], ['Pingo Doce, with lemon', 'https://www.pingodoce.pt/receitas/frango-no-forno-limao/'], ['TeleCulinária', 'https://www.teleculinaria.pt/receitas/frango-assado/']],
    safe: [COOKED, ['CDC, on chicken', 'https://www.cdc.gov/food-safety/foods/chicken.html']],
  }),
  made({
    id: 'arroz-doce', title: 'Arroz doce', about: 'Rice pudding with lemon and cinnamon', serves: 6, minutes: 45,
    lines: ['200 g carolino rice', '500 ml water', '1 l milk', '180 g sugar', 'peel of 1 lemon', '1 cinnamon stick', '1 pinch of salt', 'ground cinnamon'],
    steps: [
      'Bring the water to the boil with the lemon peel, the cinnamon stick and the salt. Add the rice, and simmer for 10 minutes, until the water is nearly gone.',
      'Warm the milk, and add it little by little. Simmer for 25 minutes over a low heat, and stir often, so that nothing sticks.',
      'Stir in the sugar, and cook for 5 minutes more. It should still be a little runny, because it gets thicker when it cools.',
      'Take out the peel and the cinnamon stick. Pour it into small bowls or onto a flat plate.',
      'Take the ground cinnamon between two fingers, and draw a pattern on it.',
    ],
    note: 'Many people stir in egg yolks at the end. This is the old way without. The sugar goes in late, or the rice stays hard. What is left over should be cold within an hour, and eaten within a day: cooked rice does not keep well.',
    words: ['sweet', 'dessert', 'portuguese'],
    from: [['TeleCulinária', 'https://www.teleculinaria.pt/receitas/arroz-doce-a-antiga/'], ['Pingo Doce', 'https://www.pingodoce.pt/receitas/arroz-doce/'], ['TeleCulinária, with eggs', 'https://www.teleculinaria.pt/receitas/arroz-doce-simples-e-cremoso/']],
    safe: [['Food Standards Scotland, on rice', 'https://www.foodstandards.gov.scot/consumers/food-safety/at-home/rice']],
  }),
  made({
    id: 'bolo-de-iogurte', title: 'Bolo de iogurte', about: 'The yoghurt cake everybody learns first', serves: 10, makes: 'slices', minutes: 55,
    lines: ['125 g plain yoghurt', '3 eggs', '200 g sugar', '100 ml sunflower oil', '250 g flour', '2 tsp baking powder', 'zest of 1 lemon', 'butter for the tin'],
    steps: [
      'Heat the oven to 180 °C. Butter a 22 cm ring tin, and dust it with flour.',
      'Beat the eggs with the sugar until they are pale. Stir in the yoghurt, the sunflower oil and the lemon zest.',
      'Sift in the flour and the baking powder, and stir only until there are no lumps left.',
      'Pour it into the tin. Bake for 35–40 minutes. It is done when a skewer comes out clean.',
      'Let it rest for 10 minutes, and turn it out to cool.',
    ],
    note: 'In Portugal people measure everything else with the empty yoghurt pot, and that works as well. Please don’t taste the batter: there are raw eggs and raw flour in it.',
    words: ['cake', 'sweet', 'baking', 'portuguese'],
    from: [['TeleCulinária', 'https://www.teleculinaria.pt/receitas/bolo-de-iogurte/'], ['TeleCulinária, a simple one', 'https://www.teleculinaria.pt/receitas/receita-de-bolo-de-iogurte-simples/']],
    safe: [EGGS],
  }),
];
