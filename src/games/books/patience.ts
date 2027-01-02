import { deal } from '../patience/rules';
import type { PatienceFilm } from './films/patience';
import type { Page } from './film';

/** The first one of those that are dealt in here. */
export const DEAL = deal(1);

export const pages: readonly Page<PatienceFilm>[] = [
  {
    title: 'What it is about',
    text: [
      'One pack of cards, and nobody to play against. At the end all four suits lie at the top, each in order from the ace to the king.',
      'It begins with seven piles. The first has one card, the second two, and so on. Only the last card of each lies face up. The rest of the pack is the *stock*.',
      'The game has many names. Napoleon is said to have played it on Saint Helena, but nobody knows whether that is true, or which one it was.',
    ],
    about: 'Seven piles of cards, the stock at the top left, and four empty places at the top right.',
    film: [
      { set: DEAL, say: 'Seven piles, each with one card more than the last.' },
      { marks: 'stock', say: 'The stock, with the other twenty-four.' },
      { marks: 'homes', say: 'And up here is where all of them want to go: home.' },
    ],
  },
  {
    title: 'What goes where',
    text: [
      'On the piles you build downwards, and always in turns: red, black, red, black. So on a black eight goes a red seven, on that a black six, and so on.',
      'It does not matter which red, or which black. A seven of hearts is as good as a seven of diamonds.',
    ],
    about: 'A black seven does not go onto a black eight. A red one does, and then a black six and a red five.',
    film: [
      { set: { piles: ['8c', '7s', '7d', '6s', '5h'] }, not: 'pile 2 > pile 1', say: 'The seven of spades cannot go onto the eight of clubs. Both are black.' },
      { move: 'pile 3 > pile 1', say: 'The seven of diamonds can.' },
      { move: 'pile 4 > pile 1', say: 'On that, a black six.' },
      { move: 'pile 5 > pile 1', say: 'And on that, a red five.' },
    ],
  },
  {
    title: 'Several at once',
    text: [
      'Cards that lie in the right order can be picked up together. The one furthest up decides where they may go, and the rest simply comes along.',
      'You do not have to take all of them. Often it is just the last two that are needed somewhere else.',
    ],
    about: 'One card goes to one pile, and the two that are left go to another. The card that was under them turns over.',
    film: [
      { set: { piles: ['(3c 9d) 8s 7h 6c', '9h', '(Qs) 7d'] }, marks: '8s 7h 6c', say: 'Eight, seven, six: these three belong together.' },
      { move: 'pile 1 > pile 3', say: 'You can take only the last one,' },
      { move: 'pile 1 > pile 2 x2', say: 'or the other two at once.' },
    ],
  },
  {
    title: 'What lies underneath',
    text: [
      'As soon as nothing lies on top of a hidden card, it turns over, and you can use it. That is what the whole game is about: twenty-one cards lie face down at the beginning, and you have to get at every one of them.',
      'So a move is a good one if it turns something over. A move that only makes things look tidy is not worth much.',
    ],
    about: 'Three moves in a row, and each of them turns over a card that makes the next one possible.',
    film: [
      { set: { piles: ['(Jc 4h) 9s', '10h', '(5c) 3d', '(Qd) 4s'] }, move: 'pile 1 > pile 2', say: 'The nine goes onto the ten, and there is a four of hearts under it.' },
      { move: 'pile 3 > pile 4', say: 'The three goes onto the four, and there is a five of clubs.' },
      { move: 'pile 1 > pile 3', marks: 'Jc', say: 'So the four can go there. And so it goes on.' },
    ],
  },
  {
    title: 'A gap',
    text: [
      'When a pile is empty, only a king may go there, with everything that lies on him.',
      'A gap looks like a success, but on its own it is worth nothing. If there is no king who needs it, you have only lost a pile. So look for the king first, and then clear the pile.',
    ],
    about: 'A pile becomes empty. A queen may not go there, but a king may, and then the queen goes onto him.',
    film: [
      { set: { piles: ['5h', '6s', '(8d) Kc', '(2c 7c) Qh'] }, move: 'pile 1 > pile 2', say: 'Now there is a gap.' },
      { not: 'pile 4 > pile 1', say: 'The queen would like to have it. She may not.' },
      { move: 'pile 3 > pile 1', say: 'The king may.' },
      { move: 'pile 4 > pile 1', say: 'And the queen goes along with him.' },
      { move: 'pile 4 > pile 3', say: 'Two hidden cards less, and one of them helps the other.' },
    ],
  },
  {
    title: 'The stock',
    text: [
      'When nothing goes on the table any more, turn over a card from the stock. It lies next to it, and you may put it on a pile, or send it home. If you cannot use it, turn over the next.',
      'When the stock is empty, turn all of it around and begin again, as often as you like.',
      'You can also play with three at a time. Then only the last of the three can be taken, and the others have to wait under it. That is a good deal harder.',
    ],
    about: 'Cards are turned over one at a time, and used. Then three at a time.',
    film: [
      { set: { piles: ['7c', '10d', '3s'], stock: 'Kh 9c 6d' }, move: 'stock > waste', say: 'The six of diamonds.' },
      { move: 'waste > pile 1', say: 'It fits onto the seven of clubs.' },
      { move: 'stock > waste', say: 'The nine of clubs.' },
      { move: 'waste > pile 2', say: 'It fits as well.' },
      { move: 'stock > waste', say: 'The king has to wait for a gap.' },
      { move: 'waste > stock', say: 'And that was all of them, so it begins again.' },
      { set: { piles: ['7c', '10d', '3s'], stock: 'Kh 9c 6d 9s 4c 8h', draw: 3 }, move: 'stock > waste', marks: '9s', say: 'Three at a time. You only get the last one.' },
      { move: 'waste > pile 2', say: 'When it is gone, it is the turn of the one under it.' },
    ],
  },
  {
    title: 'Home',
    text: [
      'At the top there is one place for each suit. The aces go there first, then the two of the same suit, then the three, up to the king.',
      'If you need one of them again, you may take it back down. Hardly anybody remembers that, and it has saved many a game.',
    ],
    about: 'Two aces and their twos go home. Then a five comes back down, because a four needs it.',
    film: [
      { set: { piles: ['(2s) Ah', 'As', '(Kd) 2h'] }, move: 'pile 1 > home hearts', say: 'The ace of hearts goes home.' },
      { move: 'pile 2 > home spades', say: 'And the ace of spades.' },
      { move: 'pile 1 > home spades', say: 'Now the twos.' },
      { move: 'pile 3 > home hearts', say: 'Each onto its own suit.' },
      { set: { piles: ['6c', '(Jd) 4s'], homes: [2, 5, 2, 2] }, marks: '4s', say: 'Here a four lies on top of something, and nobody has a red five for it.' },
      { move: 'home hearts > pile 1', say: 'But there is one at home.' },
      { move: 'pile 2 > pile 1', say: 'And there is the jack.' },
    ],
  },
  {
    title: 'How to begin',
    text: [
      'Look at the whole table before you touch the stock. In this order:',
      [
        'Aces and twos go home at once. Nobody ever needs them on the table.',
        'Then every move that turns over a hidden card.',
        'If there are two of those, take the one from the bigger pile. More is hidden in there.',
        'Only then the stock.',
      ],
      'The deal in the picture is a real one, and a very friendly one. The house has it too, among a few hundred others.',
    ],
    about: 'The first five moves of a real game. Three aces go home right at the beginning.',
    film: [
      { set: DEAL, marks: 'As Ac', say: 'Two aces lie open. They go first.' },
      { move: 'pile 2 > home spades', say: 'Under the ace of spades there is another one.' },
      { move: 'pile 2 > home diamonds', say: 'So that one goes as well.' },
      { move: 'pile 6 > home clubs', say: 'And the third.' },
      { move: 'pile 3 > pile 7', say: 'The black ten goes onto the red jack, and something turns over.' },
      { move: 'pile 5 > pile 3', say: 'And the seven goes onto that. Five moves, and four cards have turned over.' },
    ],
  },
  {
    title: 'When not to hurry',
    text: [
      'Not every card that can go home should go home. As long as it lies on a pile, something can be put on it.',
      'A simple rule: a card may go when both cards of the other colour that could still lie on it are home already. If you are not sure, leave it. It does not run away.',
      'It is the same with the piles. Do not put a card somewhere only because it fits. Ask what it is good for.',
    ],
    about: 'A five goes home too early, and a four has nowhere to go. Then the same again, the other way round.',
    film: [
      { set: { piles: ['(10s) 5h', '(9d) 4s', '(Qc) Jh'], homes: [2, 4, 1, 1] }, marks: '5h', say: 'The five of hearts could go home.' },
      { move: 'pile 1 > home hearts', marks: '4s', say: 'It turns something over. But now the four of spades has nowhere to go.' },
      { set: { piles: ['(10s) 5h', '(9d) 4s', '(Qc) Jh'], homes: [2, 4, 1, 1] }, marks: '4s', say: 'Once more.' },
      { move: 'pile 2 > pile 1', say: 'The four goes onto the five first, and that turns something over, too.' },
    ],
  },
  {
    title: 'The end',
    text: [
      'At some point the last hidden card turns over. With one card at a time, nothing can go wrong from then on. With three it still can, if the one you need stays buried in the stock.',
      'Once the stock is used up as well, the rest is only work. In here the cards do it by themselves, if you like.',
      'Not every deal can be won. Nobody knows exactly how many of them can. But the ones in this house have all been played through before they were allowed in, so if you get stuck, it was not the cards.',
      'If you do, take moves back, as many as you like, until you come to a place where you could have done something else.',
    ],
    about: 'The last hidden card turns over, and all the cards go home, one after the other.',
    film: [
      { set: { piles: ['Ks Qh Js 10h 9s 8h 7s', 'Kh Qs Jh 10s 9h 8s 7h 6s 5h', 'Kc Qd Jc 10d 9c 8d 7c', 'Kd Qc Jd 10c 9d 8c 7d', '(6c) 6h'], homes: [5, 4, 6, 5] }, marks: '6h', say: 'Only one card is still hidden, under this six.' },
      { move: 'pile 5 > pile 1', say: 'There it is.' },
      { runs: true, say: 'And now all of them go home.' },
    ],
  },
  {
    title: 'At this table',
    text: [
      'Drag a card, or touch it and then touch where it should go. Touch it twice, and it goes to where it helps most. A touch on the stock turns over the next.',
      'If you do not see anything any more, ask for a hint. The house knows all the cards, and looks for a way to win. If there is none any more, it says so, and how far back there was one. With the cards of the day it does not tell you which way, only what is possible and not stupid.',
      'With the keyboard, the left and right arrows go from pile to pile, up and down choose how many cards, and Enter picks them up and puts them down.',
      'Once a day there are cards that are the same for everybody, until midnight in Greenwich. Whoever needs the fewest moves is at the top of the list, and a move you have taken back does not count.',
    ],
    about: 'A card is touched and goes to another pile. Then a card is turned over from the stock.',
    film: [
      { set: DEAL, marks: '10c', say: 'Touch a card.' },
      { move: 'pile 3 > pile 7', say: 'Touch where it should go.' },
      { move: 'stock > waste', say: 'Touch the stock for the next one.' },
    ],
  },
];
