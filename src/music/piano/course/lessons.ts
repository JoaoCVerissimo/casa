import type { Lines } from '../score.ts';

/**
 * The course: twelve small steps from sitting down to playing with both hands. Each has something to read, which is
 * short, and something to play, which is the point. A name of a note in braces gets written the way somebody wants it.
 */
export interface Task extends Lines {
  /** What to do, and what to look out for. */
  says: string;
  /** It is about time, so it is meant to be played with the beat. */
  beat?: boolean;
}
export interface Lesson {
  id: string;
  title: string;
  text: string[];
  /** Two hands, with numbers on the fingers. */
  hands?: boolean;
  tasks: Task[];
  /** A piece one can play after it. */
  then?: string;
  /** Where somebody can read more, who teaches this for a living. */
  more?: [name: string, address: string][];
}

const FOUR = { key: 'C major', time: '4/4', speed: 72 } as const;
const TECHNIQUE: [string, string] = ['Basic technique, by Yamaha Music Educators', 'https://hub.yamaha.com/music-educators/instruments/piano/piano-pedagogy-fix-basic-technique'];

export const LESSONS: readonly Lesson[] = [
  {
    id: 'sitting-down',
    title: 'Sitting down',
    hands: true,
    text: [
      'Sit on the front half of the stool, with both feet flat on the floor. The height is right when your forearms are about level with the keys.',
      'Lay your hands on the keys with round fingers, as if each of them held a small ball. The wrists are loose, and neither up nor down.',
      'Fingers have numbers, and both thumbs are 1. So the right hand counts to the right, and the left hand to the left. The small numbers on the page are always fingers.',
      'On a screen or with a mouse, none of this matters yet. On a real piano it does from the first day.',
    ],
    tasks: [
      { ...FOUR, says: 'Right hand. The thumb goes on the {C} with the mark on it, and every other finger on the next white key. Play one after the other.', right: ['C4:q=1 D4=2 E4=3 F4=4 | G4:w=5'], left: [] },
      { ...FOUR, says: 'And back again. Each finger stays on its key until the next one goes down.', right: ['G4:q=5 F4=4 E4=3 D4=2 | C4:w=1'], left: [] },
      { ...FOUR, says: 'Now the left hand. Here the little finger begins, and the thumb comes last.', right: [], left: ['C3:q=5 D3=4 E3=3 F3=2 | G3:w=1'] },
    ],
    more: [TECHNIQUE, ['Fingers and their numbers, on Wikipedia', 'https://en.wikipedia.org/wiki/Fingering_(music)']],
  },
  {
    id: 'finding-the-notes',
    title: 'Finding the notes',
    text: [
      'There are only seven names: {C}, {D}, {E}, {F}, {G}, {A} and {B}. After that they begin again, a bit higher.',
      'The black keys show the way. They stand in twos and in threes. The white key to the left of two black ones is always {C}, and the one to the left of three is always {F}.',
      'From one {C} to the next is called an octave. Both sound like the same note, one higher than the other.',
    ],
    tasks: [
      { ...FOUR, says: 'Look for the two black keys. {C} is on their left. There are two of them to play, one higher than the other.', right: ['C4:h=1 C5=5 | C4=1 C5=5'], left: [] },
      { ...FOUR, says: 'The same with three black keys: {F} is on their left. Then back to {C}.', right: ['F4:h=4 C4=1 | F4=4 C4=1'], left: [] },
      { ...FOUR, says: '{D} is in the middle of the two black ones, and {E} on their right. Around the three there are {F}, {G}, {A} and {B}.', right: ['C4:q=1 D4=2 E4=3 F4=1 | G4=2 A4=3 B4=4 C5=5'], left: [] },
    ],
  },
  {
    id: 'five-fingers',
    title: 'Five fingers, five keys',
    text: [
      'The thumb on the {C} in the middle, and one finger on every white key after it: that is called the C position. As long as the hand stays there, every finger has only one key to look after.',
      'Try to look at the page and not at your hand. The fingers know where they are.',
    ],
    tasks: [
      { ...FOUR, says: 'Steps first, from one finger to the next.', right: ['C4:q=1 D4=2 E4=3 D4=2 | E4=3 F4=4 G4=5 F4=4 | E4=3 D4=2 C4:h=1'], left: [] },
      { ...FOUR, says: 'Now some fingers are left out.', right: ['C4:q=1 E4=3 G4=5 E4=3 | D4=2 F4=4 D4:h=2 | C4:q=1 G4=5 C4:h=1'], left: [] },
      { ...FOUR, says: 'And some keys more than once. Let the finger come up in between, or nobody hears a second note.', right: ['E4:q=3 E4 D4=2 D4 | C4=1 D4=2 E4:h=3 | G4:q=5 G4 F4=4 D4=2 | C4:w=1'], left: [] },
    ],
  },
  {
    id: 'reading-high-notes',
    title: 'Reading, for the right hand',
    text: [
      'Five lines and four spaces between them. Each line and each space is one white key. One step up on the page is one key to the right.',
      'The sign at the beginning is the treble clef. It curls around the second line from below, and that line is {G}.',
      'The {C} in the middle of the piano does not fit on the five lines any more. It has a short line of its own underneath.',
    ],
    tasks: [
      { ...FOUR, says: 'From a line to the space above it, and on to the next line. That is one key each time.', right: ['E4:q=3 F4=4 G4=5 F4=4 | E4=3 D4=2 C4:h=1'], left: [] },
      { ...FOUR, says: 'From a line to the next line leaves out one key. So does from a space to the next space.', right: ['C4:q=1 E4=3 G4=5 E4=3 | D4:h=2 F4=4 | E4:q=3 G4=5 C4:h=1'], left: [] },
      { ...FOUR, says: 'Now look at every note and say its name before you play it. Aloud, if nobody else is there.', right: ['G4:q=5 E4=3 F4=4 D4=2 | E4=3 C4=1 D4:h=2 | G4:q=5 F4=4 E4=3 D4=2 | C4:w=1'], left: [] },
    ],
  },
  {
    id: 'how-long',
    title: 'How long a note is',
    text: [
      'A black note with a stem is one beat long. With a hole in it, it lasts two, and without a stem four. A dot makes a note longer by half of itself, so a white one with a dot lasts three.',
      'The thin lines across are bars. The upper number at the beginning says how many beats are in each of them. Count aloud, and always up to that number.',
      'Here it helps to play with the beat. The clicks count one bar for you, and then it is your turn. Come in with the click, and not after it.',
    ],
    tasks: [
      { ...FOUR, says: 'One note only, and three lengths. Count one, two, three, four in every bar.', beat: true, right: ['C4:q=1 C4 C4 C4 | C4:h C4 | C4:w'], left: [] },
      { ...FOUR, says: 'The same with more fingers. Hold the long ones until their time is over.', beat: true, right: ['C4:q=1 D4=2 E4:h=3 | F4:q=4 F4 E4:h=3 | D4:q=2 D4 C4=1 D4=2 | C4:w=1'], left: [] },
      { key: 'C major', time: '3/4', speed: 84, says: 'Three beats in a bar. The first one is a little heavier than the others, like in a waltz.', beat: true, right: ['C4:q=1 E4=3 E4 | D4=2 F4=4 F4 | E4=3 G4=5 G4 | C4:h.=1'], left: [] },
    ],
  },
  {
    id: 'left-hand',
    title: 'The left hand, and its clef',
    text: [
      'The left hand mostly plays further down, so it has a clef of its own. The bass clef has two dots, and the line between them is {F}.',
      'The little finger goes on the next {C} to the left of the middle, and the thumb on {G}. It is the same five keys as in the right hand, but with the fingers the other way around.',
      'Nearly everybody’s left hand is slower at first. It only needs more turns.',
    ],
    tasks: [
      { ...FOUR, says: 'Up and down again. {C} is in the second space from below.', right: [], left: ['C3:q=5 D3=4 E3=3 F3=2 | G3:h=1 F3:q=2 E3=3 | D3:h=4 C3=5'] },
      { ...FOUR, says: 'These three are the ones it needs most of all: {C}, {G}, and {F} between the two dots.', right: [], left: ['C3:h=5 G3=1 | F3=2 G3=1 | C3=5 G3=1 | C3:w=5'] },
      { ...FOUR, says: 'A tune for the left hand alone, with the beat.', beat: true, right: [], left: ['E3:q=3 E3 F3=2 G3=1 | G3=1 F3=2 E3=3 D3=4 | C3=5 C3 D3=4 E3=3 | D3:h=4 C3=5'] },
    ],
  },
  {
    id: 'both-hands',
    title: 'Both hands',
    text: [
      'Two staves with a bracket in front of them belong together. What stands one above the other is played at the same moment.',
      'If it does not work, take it apart: the right hand alone, the left hand alone, and then together, but so slowly that you could not get it wrong.',
    ],
    tasks: [
      { ...FOUR, says: 'First they take turns.', right: ['C4:q=1 D4=2 E4:h=3 | -:w | E4:q=3 D4=2 C4:h=1 | -:w'], left: ['-:w | C3:q=5 D3=4 E3:h=3 | -:w | E3:q=3 D3=4 C3:h=5'] },
      { ...FOUR, says: 'Now the left hand has one long note, and the right hand walks on above it. Keep the long one down.', right: ['C4:q=1 D4=2 E4=3 F4=4 | G4=5 F4=4 E4=3 D4=2 | C4:w=1'], left: ['C3:w=5 | G3:w=1 | C3:w=5'] },
      { ...FOUR, says: 'Both at once, away from each other and back. The same fingers on both sides, so it is easier than it looks.', right: ['C4:h=1 D4=2 | E4=3 F4=4 | G4=5 E4=3 | C4:w=1'], left: ['G3:h=1 F3=2 | E3=3 D3=4 | C3=5 E3=3 | G3:w=1'] },
    ],
    then: 'hot-cross-buns',
  },
  {
    id: 'two-to-a-beat',
    title: 'Two to a beat',
    text: [
      'Notes with a flag are half a beat long. Two of them share a beam, and together they last one beat. Count one and two and three and four and.',
      'A dot after a black note makes it one and a half beats long. What follows is mostly a short one that fills the rest.',
      'Silence is written down as well. A rest says how long nothing happens, and it gets counted like everything else. And a bow from one note to the same one again means: do not play it twice, hold on.',
    ],
    tasks: [
      { ...FOUR, says: 'One beat, then two halves of one.', beat: true, right: ['C4:q=1 C4:e C4 D4:q=2 D4:e D4 | E4:q=3 D4:e=2 D4 C4:h=1'], left: [] },
      { ...FOUR, says: 'With a dot. Count one and two and: the short note comes on the last and.', beat: true, right: ['E4:q.=3 F4:e=4 G4:h=5 | E4:q.=3 D4:e=2 C4:h=1 | D4:q.=2 E4:e=3 F4:q=4 D4=2 | C4:w=1'], left: [] },
      { ...FOUR, says: 'With rests, and with a note that is held across the line.', beat: true, right: ['C4:q=1 -:q E4=3 -:q | G4=5 F4=4 E4:h=3~ | E4:h D4:q=2 -:q | C4:w=1'], left: [] },
    ],
    then: 'ode-to-joy',
  },
  {
    id: 'black-keys',
    title: 'Sharps and flats',
    text: [
      'A sharp, ♯, in front of a note means the next key to the right, and a flat, ♭, the next one to the left. Mostly that is a black one.',
      'It counts until the bar is over. A natural, ♮, takes it back earlier.',
      'If a piece needs the same ones all the time, they stand once at the beginning of each line. One sharp there means that every {F} is an {F#}, wherever it is.',
    ],
    tasks: [
      { ...FOUR, says: 'With a sharp, and then without it. The third finger reaches the black key best if the hand goes a little further in.', right: ['D4:q=1 E4=2 F#4:h=3 | G4:q=4 F#4=3 E4:h=2 | D4:q=1 F4=3 D4:h=1'], left: [] },
      { key: 'G major', time: '4/4', speed: 72, says: 'One sharp at the beginning. Nobody reminds you on the way, except for the mark on the key.', right: ['D4:q=1 E4=2 F#4=3 G4=4 | A4:h=5 F#4=3 | G4:q=4 F#4=3 E4=2 F#4=3 | D4:h=1 G4=4'], left: [] },
      { key: 'F major', time: '4/4', speed: 72, says: 'And one flat: here every {B} is a {Bb}. The thumb is on {F}.', right: ['F4:q=1 G4=2 A4=3 Bb4=4 | C5:h=5 Bb4=4 | A4:q=3 Bb4=4 G4=2 A4=3 | F4:w=1'], left: [] },
    ],
    then: 'au-clair-de-la-lune',
  },
  {
    id: 'three-chords',
    title: 'Three chords',
    text: [
      'Three or more notes at once are a chord. Most songs get by with three of them, and here they are for the left hand.',
      'They lie so close together that the hand hardly has to move. One finger always stays where it is: first the little one, and then the thumb.',
      'With a mouse you can only press one key at a time. That is fine, as long as you wait for all three of them.',
    ],
    tasks: [
      { ...FOUR, says: 'One note after the other first, so that each finger knows where it belongs.', right: [], left: ['C3:q=5 E3=3 G3:h=1 | C3:q=5 F3=2 A3:h=1 | B2:q=5 F3=2 G3:h=1 | C3:q=5 E3=3 G3:h=1'] },
      { ...FOUR, says: 'Now all three at once. Let the weight of the arm do it, and not the fingers.', right: [], left: ['C3+E3+G3:w=5.3.1 | C3+F3+A3:w=5.2.1 | B2+F3+G3:w=5.2.1 | C3+E3+G3:w=5.3.1'] },
      { ...FOUR, says: 'With a tune on top of it.', right: ['E4:q=3 G4=5 E4:h=3 | F4:q=4 A4=5 F4:h=3 | D4:q=2 F4=4 D4:h=2 | C4:w=1'], left: ['C3+E3+G3:w=5.3.1 | C3+F3+A3:w=5.2.1 | B2+F3+G3:w=5.2.1 | C3+E3+G3:w=5.3.1'] },
    ],
    then: 'brahms-lullaby',
  },
  {
    id: 'the-pedal',
    title: 'The pedal',
    text: [
      'The pedal on the right lifts the felt off all strings, so that they go on sounding after the keys are up. The heel stays on the floor.',
      'It gets changed with every new chord: play the chord, and right after that the foot comes up and goes down again. Up too early, and there is a hole. Up too late, and two chords swim into each other.',
      'Here it is the space bar, the key that says Pedal, or a real one, if your piano is connected. On the page it is the bracket underneath. I do not check the foot. You can hear whether it was right.',
    ],
    tasks: [
      { ...FOUR, speed: 60, says: 'Long chords, and the foot right after each of them.', right: [], left: ['C3+E3+G3:w=5.3.1 | C3+F3+A3:w=5.2.1 | B2+F3+G3:w=5.2.1 | C3+E3+G3:w=5.3.1'], pedal: ['w | w | w | w'] },
      { ...FOUR, speed: 60, says: 'Here the pedal does the work. Let go of the low notes early: they go on by themselves.', right: ['-:h E4:q=3 G4=5 | -:h F4:q=3 A4=5 | -:h D4:q=2 G4=5 | C4:w=1'], left: ['C3:q=5 G3=1 -:h | F3:q=3 C4=1 -:h | G3:q=2 B3=1 -:h | C3:w=5'], pedal: ['w | w | w | w'] },
    ],
    then: 'largo-new-world',
    more: [['The pedal, by Yamaha Music Educators', 'https://hub.yamaha.com/music-educators/instruments/piano/piano-pedagogy-pedaling'], ['The three pedals, on Wikipedia', 'https://en.wikipedia.org/wiki/Piano_pedals']],
  },
  {
    id: 'how-to-practise',
    title: 'How to practise',
    text: [
      'Slowly. So slowly that it is right the first time. Fingers learn what they do, and that includes the mistakes.',
      'Little at a time. Two or four bars, until they are easy, and then the next ones. Do not always begin at the beginning.',
      'One hand at a time, wherever it does not work with two. And with the beat only once the notes are there.',
      'Everything for that is next to the page: the speed, the hands, and the bars from which to which. Ten minutes a day are better than an hour on Sunday.',
    ],
    tasks: [
      { ...FOUR, speed: 80, says: 'Try it with these four bars. Each hand alone, then both, then with the beat, and a little faster each time.', right: ['E4:q=3 G4=5 F4=4 E4=3 | D4:e=2 E4=3 F4:q=4 D4:h=2 | E4:q=3 C4=1 D4=2 E4=3 | D4:q=2 D4 C4:h=1'], left: ['C3:h=5 G3=1 | F3=2 G3=1 | C3=5 E3=3 | G3=1 C3=5'] },
    ],
    then: 'minuet-in-g',
    more: [['Ten tips for practising, by Musicnotes', 'https://www.musicnotes.com/now/tips/10-piano-practice-tips/'], ['Preparing a piece, by Melanie Spanswick', 'https://melaniespanswick.com/2015/06/16/its-all-in-the-preparation-2-5-top-tips/']],
  },
];
