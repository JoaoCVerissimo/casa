import type { PoolFilm, PoolScene } from './films/pool';
import type { Page } from './film';

type Balls = NonNullable<PoolScene['balls']>;
/** A ball that lies on a straight line between the white one and the pocket at the top right. */
const STRAIGHT: Balls = [[0, 0.0207, 0.0104], [2, 0.4156, 0.2021]];
const CUT: Balls = [[0, -0.35, -0.2], [1, 0.45, 0.1]];
const HALF: Balls = [[0, -0.15, 0], [1, 0.15, 0]];
const TWO: Balls = [[0, 0.1, -0.12], [4, 0.72, -0.36], [6, 0.6, 0.2]];

export const pages: readonly Page<PoolFilm>[] = [
  {
    title: 'What it is about',
    text: [
      'Fifteen balls, six pockets, and a white one. You only ever hit the white one, and it has to do the rest.',
      'If you play alone, all fifteen have to go down, in any order, and in as few shots as possible. It is you against the last time.',
      'If the white one goes down as well, that costs you a shot, and it comes back to its spot on the left.',
      'Against somebody else it goes a little differently. There is a page about that further back.',
    ],
    about: 'Fifteen balls in a triangle. The white one breaks them up.',
    film: [
      { aim: { ball: 1, off: 0 }, power: 0.6, waits: true, say: 'This is how every game begins.' },
      { aim: { ball: 1, off: 0 }, power: 0.62, lasts: 4.5, say: 'And after that no two are the same.' },
    ],
  },
  {
    title: 'Where to aim',
    text: [
      'When two balls meet, the one that lay there leaves along the line between their middles. Always. How hard it was, and where the white one came from, makes no difference.',
      'So look at the pocket first. Draw a line from there through the ball, and out on its other side. That is where the white one has to be when they touch. Imagine a ball there, and aim at the middle of *that* one, not at the ball itself.',
      'The faint ring on the table is that imagined ball. In a real pub you have to think of it yourself.',
    ],
    about: 'A ring shows where the white ball has to be when it touches the other one. Then the shot is played, and the ball goes down.',
    film: [
      { balls: CUT, aim: { ball: 1, pocket: 4 }, power: 0.4, waits: true, say: 'The pocket, the ball, and behind it the ring. All three on one line.' },
      { balls: CUT, aim: { ball: 1, pocket: 4 }, power: 0.4, lasts: 3, ends: { pots: [1] }, say: 'The white one goes to where the ring is, and the other one goes down.' },
    ],
  },
  {
    title: 'Full, half, thin',
    text: [
      'If you hit a ball full in the face, it goes straight on. The more you hit it from the side, the more it goes off to the other side.',
      'A good one to remember is the half ball. Aim at the very edge of the other one, and it leaves at thirty degrees.',
      'And the thinner you hit it, the less it gets of your speed. A very thin one hardly moves, while the white one goes on as if nothing had happened.',
    ],
    about: 'The same ball is hit full, then half, then thin. Each time it goes further to the side, and more slowly.',
    film: [
      { balls: [[0, -0.6, 0], [1, 0.1, 0]], aim: { ball: 1, off: 0 }, power: 0.34, lasts: 2.6, say: 'Full. It goes straight on.' },
      { balls: [[0, -0.6, 0], [1, 0.1, 0]], aim: { ball: 1, off: 0.5 }, power: 0.34, lasts: 2.6, say: 'Half. Thirty degrees.' },
      { balls: [[0, -0.6, 0], [1, 0.1, 0]], aim: { ball: 1, off: 0.88 }, power: 0.34, lasts: 2.6, say: 'Thin. It goes off to the side, and does not get far.' },
    ],
  },
  {
    title: 'Where the white one goes',
    text: [
      'Potting a ball is half of it. The other half is to know where the white one ends up, because that is where you play from next.',
      'A ball that has just been hit slides over the cloth, like a curling stone. After a while the cloth has got hold of it, and it rolls.',
      [
        'If it still slides when they meet, the two of them part at a right angle.',
        'If it rolls, it wants to go on, and only turns off by about thirty degrees.',
      ],
      'Most shots are slow or long, so most of the time it rolls. Remember the thirty degrees, and you will know in advance when the white one is about to go down.',
    ],
    about: 'The same half ball twice. From close by the two balls part at a right angle. From further away the white one goes on much straighter.',
    film: [
      { balls: HALF, aim: { ball: 1, off: 0.5 }, power: 0.45, high: -0.3, lasts: 1.6, say: 'Close by and quick: it slides. They part at a right angle.' },
      { balls: [[0, -0.65, 0], [1, 0.15, 0]], aim: { ball: 1, off: 0.5 }, power: 0.4, high: 0.4, lasts: 2.4, say: 'From far away: it rolls. Now it goes on, much closer to where it was going.' },
    ],
  },
  {
    title: 'Stop',
    text: [
      'If you play a ball straight on, there is no angle for the white one to go off at. It can only go on, stop, or come back, and you decide which.',
      'For all three, choose where the tip of the cue meets the white ball. The round picture of a ball on the sheet is for that.',
      'To make it stop dead, hit it a little below the middle. That lets it slide all the way. When it gets there it does not turn at all, so it gives everything to the other ball and keeps nothing.',
      'The further away the other ball is, the lower or the harder you have to play, or it will be rolling by the time it arrives.',
    ],
    about: 'The white ball hits another one straight on, and stays where that one was.',
    film: [
      { balls: STRAIGHT, aim: { ball: 2, pocket: 4 }, power: 0.45, high: -0.4, lasts: 2.2, ends: { pots: [2], white: 'stays' }, say: 'A little below the middle. It stops right where the other one was.' },
    ],
  },
  {
    title: 'Follow, and come back',
    text: [
      'Hit it above the middle, and it rolls from the start. When it meets the other ball it loses its speed, but it still turns, and the cloth pulls it after the other one.',
      'Hit it far below the middle, and it turns backwards while it slides forwards. When it meets the other one only that backward turn is left, and it comes back to you.',
      'That is the shot everybody wants to learn first. It needs some strength, and it works best when the two are close together. On a long way the cloth has eaten up the turn before it gets there.',
    ],
    about: 'The same straight shot, hit high and then low. First the white ball follows the other one. Then it comes back.',
    film: [
      { balls: STRAIGHT, aim: { ball: 2, pocket: 4 }, power: 0.28, high: 0.5, ends: { pots: [2], white: 'follows' }, say: 'Above the middle, and not too hard: it runs after the other one.' },
      { balls: STRAIGHT, aim: { ball: 2, pocket: 4 }, power: 0.45, high: -0.9, ends: { pots: [2], white: 'comes back' }, say: 'Far below the middle, and harder: it comes back.' },
    ],
  },
  {
    title: 'Side',
    text: [
      'You can also hit it to the left or to the right of its middle. Then it turns around itself like a spinning top.',
      'On the open table you hardly notice. But when it meets a cushion, it grips, and goes off to that side.',
      'It is good for getting around the table to the next ball. It also throws the other ball off its line by a hair, so leave it alone as long as you miss without it.',
    ],
    about: 'The white ball goes straight to a cushion three times: with no side, with side to the left, and with side to the right.',
    film: [
      { balls: [[0, 0.1, -0.35]], aim: { way: 90 }, power: 0.3, lasts: 3.4, say: 'None. Straight there, and straight back.' },
      { balls: [[0, 0.1, -0.35]], aim: { way: 90 }, power: 0.3, side: -0.9, lasts: 3.4, say: 'To the left of its middle, and it leaves the cushion to the left.' },
      { balls: [[0, 0.1, -0.35]], aim: { way: 90 }, power: 0.3, side: 0.9, lasts: 3.4, say: 'And the same to the right.' },
    ],
  },
  {
    title: 'Cushions',
    text: [
      'A ball leaves a cushion at nearly the same angle it came in at, like light from a mirror.',
      'So if a ball cannot go straight into a pocket, look at where that pocket would be in the mirror, and play there. That is called a *bank*.',
      'It is only nearly the same angle, though. The cushion takes some of the speed away, and side changes everything. Play it when nothing else is left.',
    ],
    about: 'First the white ball bounces off a cushion. Then a ball goes to the upper cushion and from there into the pocket in the lower middle.',
    film: [
      { balls: [[0, -0.8, -0.2]], aim: { way: 50 }, power: 0.34, lasts: 2.6, say: 'In at one angle, and out at nearly the same.' },
      { balls: [[0, 0.37, -0.35], [6, 0.25, 0.1]], aim: { ball: 6, off: -0.39 }, power: 0.35, lasts: 4, ends: { pots: [6] }, say: 'Up to the cushion, and down into the pocket in the middle.' },
    ],
  },
  {
    title: 'How hard',
    text: [
      'As softly as you can, and as hard as you have to.',
      'Nobody gets a prize for speed. The harder you play, the further the white one runs, the more it bumps into on its way, and the less anybody knows where it will stop.',
      'A long shot that dies in the pocket is the most beautiful one there is.',
    ],
    about: 'The same shot, soft and hard. The ball goes down both times, but the white one ends up in very different places.',
    film: [
      { balls: CUT, aim: { ball: 1, pocket: 4 }, power: 0.3, ends: { pots: [1] }, say: 'Softly. It is down, and the white one is still close to it.' },
      { balls: CUT, aim: { ball: 1, pocket: 4 }, power: 0.75, lasts: 6, ends: { pots: [1] }, say: 'Hard. It is down as well, and the white one goes on a journey.' },
    ],
  },
  {
    title: 'The first shot',
    text: [
      'The *break* is the only one where strength is all you need. Hit the first ball of the triangle as full as you can, and as hard as you can. The better you meet it, the further they fly.',
      'What you want is that they lie all over the table afterwards, and that the white one stays in the middle of it. If one or two go down right away, that is luck, and you may take it.',
      'Whoever plays it softly has a whole heap of balls in the way of each other, and spends five shots getting them apart.',
    ],
    about: 'A break with all the strength there is. Two balls go down.',
    film: [
      { aim: { ball: 1, off: 0.08 }, power: 1, lasts: 6, ends: { pots: [11, 1] }, say: 'Full on the first one, with everything you have.' },
    ],
  },
  {
    title: 'One shot ahead',
    text: [
      'This is what makes the difference between somebody who pots balls and somebody who empties the table.',
      'Before you play, choose the ball that comes after this one. Ask where the white one would have to be for that. Then play this one so that it gets there: high, low, soft or hard.',
      'Two more things that help:',
      [
        'Begin with the balls nobody can get at otherwise, as long as something easy is left to go back to.',
        'Do not play the last easy one without a reason. It is your way out.',
      ],
    ],
    about: 'Two ways to pot the same ball. After the first, the next ball cannot be potted. After the second, it can.',
    film: [
      { balls: TWO, aim: { ball: 4, pocket: 1 }, power: 0.35, high: 0.2, ends: { pots: [4] }, say: 'The purple one is easy. But look at where the white one ends up.' },
      { on: true, aim: { ball: 6, off: 0 }, power: 0.4, waits: true, say: 'From down here, nobody can send the green one into a pocket.' },
      { balls: TWO, aim: { ball: 4, pocket: 1 }, power: 0.56, high: -0.7, ends: { pots: [4] }, say: 'Once more, but low. Now it comes back.' },
      { on: true, aim: { ball: 6, pocket: 4 }, power: 0.4, lasts: 3.4, ends: { pots: [6] }, say: 'And the green one is easy as well.' },
    ],
  },
  {
    title: 'When the white one goes down',
    text: [
      'It happens to everybody, and mostly on the easy ones: a straight shot into a corner, played a little too high and a little too hard. The white one runs after the other, right into the same pocket.',
      'So whenever a shot is straight, stop for a moment. Play it low, or softly.',
      'The other classic is the half ball. Look along those thirty degrees before you play, and see whether there is a pocket at the end.',
    ],
    about: 'A straight shot, played too hard and too high. Both balls go down, one after the other.',
    film: [
      { balls: STRAIGHT, aim: { ball: 2, pocket: 4 }, power: 0.5, high: 0.5, ends: { pots: [2, 0] }, say: 'Too high and too hard. There they go, both of them.' },
      { balls: STRAIGHT, aim: { ball: 2, pocket: 4 }, power: 0.45, high: -0.4, lasts: 2.2, ends: { pots: [2], white: 'stays' }, say: 'A little lower, and nothing happens to it.' },
    ],
  },
  {
    title: 'For two',
    text: [
      'One of you plays the plain balls, from 1 to 7, and the other one the striped ones, from 9 to 15. Whoever has none left goes for the black eight, and wins with it.',
      'The break decides nothing yet. After that, whoever puts down the first ball has chosen: that kind is theirs. And as long as you put down one of your own, you go on.',
      'There are only a few things you can do wrong:',
      [
        'The white one goes down.',
        'It touches one of theirs first, or the eight while you still have others, or nothing at all.',
      ],
      'Whatever it was, the other one gets two shots for it: they may miss once, and still go on.',
      'Be careful with the eight. If it goes down too early, or together with the white one, you have lost. Only on the break it was an accident, and comes back.',
    ],
    about: 'Three shots. A plain ball goes down. A striped one is hit by mistake. At the end, the black eight goes down.',
    film: [
      { balls: [[0, -0.3, 0.1], [3, 0.35, -0.25], [8, 0.7, 0.1], [12, 0.75, 0.32]], aim: { ball: 3, pocket: 1 }, power: 0.4, lasts: 3.2, ends: { pots: [3] }, say: 'You have the plain ones. One down, and you go on.' },
      { balls: [[0, -0.5, 0], [3, 0.55, -0.3], [12, 0.1, 0.05]], aim: { ball: 12, off: 0.2 }, power: 0.3, lasts: 2.6, ends: { pots: [] }, say: 'That was a striped one. Now they have two shots.' },
      { balls: [[0, -0.35, -0.2], [8, 0.45, 0.1], [12, -0.6, 0.3]], aim: { ball: 8, pocket: 4 }, power: 0.4, lasts: 3, ends: { pots: [8] }, say: 'Nothing of yours is left but the eight. You win.' },
    ],
  },
  {
    title: 'At this table',
    text: [
      'With a mouse, point at where the white one should go. Hold the button to draw the cue back, and let go to play. The longer you hold it, the harder it gets.',
      'With a finger, drag on the table to aim, then hold *Play* and let go. With the keyboard, the arrows aim, and with Shift only by a hair. The space bar is the cue.',
      'If you do not know what to play, let the house choose: under *Aim for me* there are all the balls that can go straight into a pocket, the easiest one first.',
      'The table remembers where everything lies, so you can go and come back tomorrow.',
      'For a game against somebody, press *Play with somebody* and send them the link. Either of you can be anywhere, and take your time. Only a table where nobody has played for a week gets cleared away.',
    ],
    about: 'The cue is aimed at a ball, drawn back, and the ball goes down.',
    film: [
      { balls: [[0, -0.3, 0.1], [9, 0.35, -0.25], [12, 0.75, 0.32]], aim: { ball: 9, pocket: 1 }, power: 0.4, waits: true, say: 'Aim first, and take your time.' },
      { balls: [[0, -0.3, 0.1], [9, 0.35, -0.25], [12, 0.75, 0.32]], aim: { ball: 9, pocket: 1 }, power: 0.4, lasts: 3.2, ends: { pots: [9] }, say: 'Draw the cue back, and let go.' },
    ],
  },
];
