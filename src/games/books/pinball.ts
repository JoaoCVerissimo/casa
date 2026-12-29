import { LANE, SIZE, START } from '../pinball/board';
import type { PinballFilm } from './films/pinball';
import type { Page } from './film';

const ALL = [0, 0, SIZE.wide, SIZE.long] as const;
/** The lower third, where the flippers are. */
const LOW = [0, 0, LANE, 0.42] as const;
/** From the flippers up to the hills. */
const TOWN = [0, 0.1, LANE, 0.98] as const;
const TOP = [0, 0.52, LANE, 1.05] as const;
const MID = LANE / 2;
/** A ball that has just come down the lane on the left, or on the right. */
const [LEFT, RIGHT] = [[0.066, 0.32, 0, 0], [LANE - 0.066, 0.32, 0, 0]] as const;
const [ON, OFF] = [true, false];

export const pages: readonly Page<PinballFilm>[] = [
  {
    title: 'What it is about',
    text: [
      'You get five balls. Each of them rolls down the board, and at the bottom there is a hole. Keep it out of there for as long as you can, and let it hit things on the way.',
      'All you have are two flippers, a plunger, and your shoulders.',
      'It looks like luck, and in the first ten minutes it is. But the machine always does the same thing, and whoever finds out what beats whoever only presses quickly.',
    ],
    about: 'The board of the machine, with the plunger, the flippers and the hole.',
    film: {
      shows: ALL,
      scenes: [
        { say: 'This is the board. The river is at the bottom, and the hills are at the top.' },
        { marks: 'plunger', say: 'The ball begins here, on the right.' },
        { marks: 'flippers', say: 'These two are yours.' },
        { marks: 'hole', say: 'And this is what it is all about: not going there.' },
      ],
    },
  },
  {
    title: 'The plunger',
    text: [
      'Hold it to pull it back, and let go. The longer you hold it, the faster the ball.',
      'Every ball goes around the top and down the tram rails on the left, past the little sign, which is worth a hundred points.',
      'After a short pull it only just gets around, and drops anywhere. After a full one it is still quick when it comes out at the bottom of the rails, and rolls over the star. That lights the hills. So pull it all the way.',
    ],
    about: 'Two balls go up the lane and around the top: one after a short pull, and one after a full one.',
    film: {
      shows: ALL,
      scenes: [
        { ball: [START[0], START[1], 0, 1.35], lasts: 2.4, hits: 'spinner', say: 'A short pull. It gets around, and that is all.' },
        { ball: [START[0], START[1], 0, 2.4], lasts: 1.35, hits: 'spinner, star', say: 'All the way. Past the sign, and over the star.' },
      ],
    },
  },
  {
    title: 'The flippers',
    text: [
      'Wait. That is the whole secret. Most balls are lost because somebody flips too early, and then has nothing left when the ball gets there.',
      'Let it roll down the flipper. While it is close to where the flipper turns, a flip sends it straight up. The closer it gets to the tip, the more it goes across, to the other side.',
      'So you do not aim with your hands but with the moment. Two hundredths of a second are enough to hit another target.',
    ],
    about: 'Three balls roll down the left flipper. It goes up a little later each time, and the ball goes further to the right.',
    film: {
      shows: TOWN,
      scenes: [
        { ball: LEFT, flips: [[0, 0.94, 1.14]], lasts: 1.36, hits: 'bumper 2', say: 'Early: straight up, to the lowest hill.' },
        { ball: LEFT, flips: [[0, 1.06, 1.26]], lasts: 1.5, hits: 'letter 5', say: 'Later: across, to the A at the top of the right side.' },
        { ball: LEFT, flips: [[0, 1.1, 1.3]], lasts: 1.5, hits: 'letter 3', say: 'Right at the tip: the B, two letters further down.' },
        { ball: LEFT, lasts: 1.7, ends: 'lost', say: 'And too late is too late.' },
      ],
    },
  },
  {
    title: 'One at a time',
    text: [
      'Everybody presses both of them at first. Do not. While one flipper is up, nothing can roll down it, and the hole between the two gets wider.',
      'The ball only ever comes to one side. Use that one, and leave the other down until it is needed.',
    ],
    about: 'The same ball twice. With one flipper it stays on the board. With both it is lost.',
    film: {
      shows: LOW,
      scenes: [
        { ball: [LANE - 0.137, 0.36, -0.2, -0.2], flips: [[0, 0.56, 1.26]], lasts: 1.9, ends: 'there', say: 'Only the left one. It catches the ball.' },
        { ball: [LANE - 0.137, 0.36, -0.2, -0.2], flips: [[0, 0.56, 1.26], [1, 0.56, 1.26]], lasts: 2, ends: 'lost', say: 'Both at once, and there it goes.' },
      ],
    },
  },
  {
    title: 'Catch it',
    text: [
      'If the ball comes slowly, keep the flipper up and hold it there. The ball rolls into the corner between the flipper and the rail, and lies still.',
      'Now you have all the time in the world. Look at what is lit. Decide where you want to go.',
      'Then let the flipper down. The ball begins to roll towards the tip, always at the same speed, and you flip when it is where you want it. That is how one hits things on purpose.',
    ],
    about: 'A flipper is up, and the ball comes to rest on it. Then the flipper goes down, the ball rolls, and goes up to the star and the hills.',
    film: {
      shows: TOWN,
      scenes: [
        { ball: LEFT, flips: [[0, 0.3, 9]], lasts: 1.8, ends: 'held', say: 'Up, and keep it up. The ball lies still.' },
        { ball: LEFT, flips: [[0, 0.3, 2], [0, 2.49, 2.7]], lasts: 2.86, hits: 'star, bumper 2', say: 'Down, wait for it, and up. Over the star, to the hill.' },
      ],
    },
  },
  {
    title: 'The hills and the star',
    text: [
      'The three round ones are the hills. They hit back, and when the ball gets in between them they throw it to each other for a while. Each time is worth ten points.',
      'Ten is not much. But when they are lit, it is a hundred. The star in the middle of the town turns their light on, and the next time it turns it off again.',
      'So hit the star once, and after that leave it alone.',
    ],
    about: 'A ball rolls over the star, and the hills light up. Then it hits all three of them.',
    film: {
      shows: TOWN,
      scenes: [
        { marks: 'star', say: 'The star is off, and so are the hills.' },
        { ball: RIGHT, flips: [[1, 0.9805, 1.18]], lasts: 1.9, hits: 'star, bumper 2, bumper 1, bumper 0', say: 'Over the star, and up between the hills. Now each of them counts a hundred.' },
      ],
    },
  },
  {
    title: 'The three lanes',
    text: [
      'At the very top there are three lanes, and each of them has a light. Five hundred points for the first time in each.',
      'When all three are lit, everything counts twice from then on. Do it again, and it counts three times, and so on up to five.',
      'It only lasts until you lose the ball. So the lanes are worth more at the beginning of a ball than at the end, and everything else is worth more after the lanes.',
    ],
    about: 'Two lanes are lit already. The ball falls through the third, and everything counts double.',
    film: {
      shows: TOP,
      scenes: [
        { score: { lanes: [ON, OFF, ON] }, marks: 'lane 1', say: 'Two are lit. The one in the middle is missing.' },
        { ball: [MID, 0.93, 0, 0], score: { lanes: [ON, OFF, ON] }, lasts: 1.3, hits: 'lane 1, bumper 2', say: 'There it goes. From now on, everything counts twice, and the hills begin with it.' },
      ],
    },
  },
  {
    title: 'Six letters',
    text: [
      'On both sides there are three small targets, and together they spell LISBOA. Each of them is worth five hundred points when you hit it for the first time.',
      'Whoever has all six gets five thousand more, and plays the same ball again after losing it. That is the best thing there is on this board.',
      'The letters stay lit when you lose a ball. So you have all five balls to finish the word, and it is always worth aiming at the ones that are missing.',
      'From the left flipper you hit the right side, and from the right one the left side.',
    ],
    about: 'Five letters are lit. The ball hits the sixth, and the word is finished.',
    film: {
      shows: TOWN,
      scenes: [
        { score: { letters: [ON, ON, ON, ON, OFF, ON] }, marks: 'letter 4', say: 'Only the O is missing.' },
        { ball: LEFT, flips: [[0, 1.08, 1.28]], score: { letters: [ON, ON, ON, ON, OFF, ON] }, lasts: 1.62, hits: 'letter 4', say: 'Late on the left flipper, and there it is.' },
      ],
    },
  },
  {
    title: 'The tram and the viewpoint',
    text: [
      'The tram rails on the left can be played from below as well, with the right flipper. The sign counts another hundred each time, and the ball goes all the way up and around the top.',
      'The viewpoint on the right is a small hole. The ball stops there for a moment, as everybody does, and gets a thousand points for it. Then it comes back out, to the left.',
      'It only stays if it is not too fast. A thousand points for one shot is a lot, and even more when everything counts double.',
    ],
    about: 'One ball goes up the tram rails. Another one falls into the viewpoint, rests, and comes out again.',
    film: {
      shows: [0, 0.1, LANE, SIZE.long],
      scenes: [
        { ball: RIGHT, flips: [[1, 1.04, 1.24]], lasts: 2, hits: 'spinner', say: 'From the right flipper, up along the rails.' },
        { ball: LEFT, flips: [[0, 0.98, 1.18]], lasts: 2.9, hits: 'star, bumper 2, view', say: 'And from the left one, by way of the star and a hill, to the viewpoint.' },
      ],
    },
  },
  {
    title: 'Your shoulders',
    text: [
      'If the ball falls right between the flippers, neither of them can reach it. Then you have to push the whole machine. That is allowed. It is half of the game.',
      'Push early. When the ball is already between the flippers, it is too late.',
      'But there is a pendulum inside. Every push makes it swing, and it takes a moment to calm down. Two pushes are always fine. Three quick ones, and a light says TILT: the flippers are dead, nothing counts any more, and you can only watch.',
    ],
    about: 'A ball falls right between the flippers and is lost. The next one gets pushed, and a flipper saves it. Then somebody pushes three times.',
    film: {
      shows: [0, 0, LANE, 0.7],
      scenes: [
        { ball: [MID - 0.004, 0.42, 0, -0.1], lasts: 1.4, ends: 'lost', say: 'Right down the middle. Nobody can do anything about that.' },
        { ball: [MID - 0.004, 0.42, 0, -0.1], pushes: [[0.5, 0.22, 0.2]], flips: [[1, 0.95, 1.15]], lasts: 1.6, hits: 'view', ends: 'there', say: 'Except this. A push, then the right flipper.' },
        { ball: [0.3, 0.6, 0, 0], pushes: [[0.4, 0.22, 0.2], [0.65, 0.22, 0.2], [0.9, -0.22, 0.2]], flips: [[0, 1.8, 2.1], [1, 1.8, 2.1]], lasts: 3, ends: 'lost', say: 'Three in a row are too many. The flippers do not move any more.' },
      ],
    },
  },
  {
    title: 'What to go for',
    text: [
      'With every new ball, in this order:',
      [
        'A full pull, for the sign and the star. Now the hills are lit.',
        'The lanes at the top, until everything counts twice.',
        'The letters. They stay, and the word is worth more than anything else.',
        'The viewpoint, whenever you have caught the ball and nothing else is urgent.',
      ],
      'And never forget that the ball also gets lost at the sides, behind the rails. You cannot reach it there. If it goes up to the hills often it comes down everywhere, so sooner or later that happens. Shrug, and play the next one.',
    ],
    about: 'The things worth playing for light up one after the other. Then a ball is lost at the side.',
    film: {
      shows: ALL,
      scenes: [
        { marks: 'star', say: 'First the star.' },
        { marks: 'lane 0, lane 1, lane 2', say: 'Then the lanes.' },
        { marks: 'letter 0, letter 1, letter 2, letter 3, letter 4, letter 5', say: 'Then the letters.' },
        { marks: 'view', say: 'And the viewpoint in between.' },
        { ball: [0.02, 0.4, 0, 0], lasts: 1.5, ends: 'lost', say: 'This happens to the best.' },
      ],
    },
  },
  {
    title: 'At this machine',
    text: [
      'The left and right arrows are the flippers, or Z and M if you like that better. Hold the space bar to pull the plunger, and let go. The up arrow pushes the machine.',
      'On a phone, hold the machine to pull the plunger. After that its left half is the left flipper, and its right half the right one. There is no pushing with a finger.',
      'If you go away in the middle of a ball, it waits for you, right where it is. Your best score stays in your browser. It only goes on the list if you put it there.',
    ],
    about: 'The left flipper goes up, then the right one.',
    film: {
      shows: LOW,
      scenes: [
        { flips: [[0, 0.1, 0.5], [0, 0.8, 1.2]], lasts: 1.4, say: 'The left arrow.' },
        { flips: [[1, 0.1, 0.5], [1, 0.8, 1.2]], lasts: 1.4, say: 'The right arrow.' },
      ],
    },
  },
];
