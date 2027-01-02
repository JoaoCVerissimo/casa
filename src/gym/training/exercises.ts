/**
 * Every exercise: what it is called, what it is good for, and how to do it. The coach knows how it looks
 * (`../coach/moves/`), under the same id.
 *
 * To add one: give it a move there, describe it here, and put its id into `BEST`, where it belongs.
 */
import type { Muscle } from '../coach/body.ts';

export type Zone = 'push' | 'pull' | 'legs';
export type Need = 'dumbbells' | 'chair' | 'table' | 'door' | 'towel' | 'wall';

export interface Exercise {
  name: string;
  /** What it is about, and what else has to work for it. */
  works: readonly Muscle[];
  helps?: readonly Muscle[];
  needs?: readonly Need[];
  /** 1 is where to begin. */
  level: 1 | 2 | 3;
  /** Jumps, and other things that land hard. */
  impact?: true;
  /** Fine for healthy joints, but not for loose ones: it ends where the joint does, or swings. */
  rough?: true;
  /** First one side, and then the other. */
  sides?: true;
  /** First one way round, and then the other. */
  turns?: true;
  /** Nothing moves. */
  still?: true;
  /** How to do it. Short enough to be read while lying on the floor. */
  how: readonly string[];
  /** What to mind on top of that, for those who go easy on their joints. */
  care?: string;
}

export const ZONES: Record<Zone, { name: string; about: string; muscles: readonly Muscle[] }> = {
  push: { name: 'Push', about: 'Chest, shoulders, triceps', muscles: ['chest', 'shoulders', 'triceps'] },
  pull: { name: 'Pull', about: 'Back and biceps', muscles: ['back', 'rear', 'biceps', 'lower', 'forearms'] },
  legs: { name: 'Legs', about: 'Legs, hips and core', muscles: ['quads', 'hamstrings', 'glutes', 'calves', 'core', 'sides'] },
};

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  triceps: 'Triceps',
  back: 'Back',
  rear: 'Rear shoulders',
  biceps: 'Biceps',
  forearms: 'Forearms',
  lower: 'Lower back',
  core: 'Abs',
  sides: 'Sides',
  glutes: 'Glutes',
  quads: 'Thighs',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
};

const ALMOST = 'Stop just before the elbows are straight. Don’t lock them.';
const KNEES = 'Come up until the knees are almost straight. Don’t push them all the way back.';

export const EXERCISES = {
  /* Push */
  'push-up': { name: 'Push-up', works: ['chest'], helps: ['triceps', 'shoulders', 'core'], level: 2, how: ['Hands a little wider than the shoulders.', 'Straight from head to heels, all the way down and up.', 'The chest almost touches the floor.'], care: ALMOST },
  'knee-push-up': { name: 'Push-up on the knees', works: ['chest'], helps: ['triceps', 'shoulders'], level: 1, how: ['Put something soft under the knees.', 'Straight from the head to the knees.', 'The chest almost touches the floor.'], care: ALMOST },
  'bench-push-up': { name: 'Push-up on a chair', works: ['chest'], helps: ['triceps', 'shoulders', 'core'], needs: ['chair'], level: 1, how: ['Push the chair against a wall, so it can’t slide.', 'Straight from head to heels.', 'The higher the hands, the easier it gets.'], care: ALMOST },
  'feet-up-push-up': { name: 'Push-up with the feet up', works: ['chest', 'shoulders'], helps: ['triceps', 'core'], needs: ['chair'], level: 3, rough: true, how: ['Toes on a chair that can’t slide.', 'Don’t let the hips sink.', 'Lower the chest between the hands.'] },
  'explosive-push-up': { name: 'Explosive push-up', works: ['chest'], helps: ['triceps', 'shoulders', 'core'], level: 3, impact: true, how: ['Push so hard that the hands leave the floor.', 'Land on soft elbows, and go straight down again.', 'Once the hands don’t come up anymore, do normal ones.'] },
  'floor-press': { name: 'Dumbbell press on the floor', works: ['chest'], helps: ['triceps', 'shoulders'], needs: ['dumbbells'], level: 1, how: ['Lie down, knees bent.', 'Elbows about halfway between the body and straight out.', 'Let the upper arms touch the floor, then press.'], care: ALMOST },
  'floor-fly': { name: 'Dumbbell fly on the floor', works: ['chest'], helps: ['shoulders'], needs: ['dumbbells'], level: 2, rough: true, how: ['Keep the elbows a little bent the whole time.', 'Open the arms slowly until they touch the floor.', 'Take lighter weights than for pressing.'] },
  'pike-push-up': { name: 'Pike push-up', works: ['shoulders'], helps: ['triceps', 'chest'], level: 2, how: ['Hips up high, like a roof.', 'Lower the top of the head between the hands.', 'Look at your feet.'], care: ALMOST },
  'feet-up-pike-push-up': { name: 'Pike push-up with the feet up', works: ['shoulders'], helps: ['triceps', 'chest'], needs: ['chair'], level: 3, rough: true, how: ['Toes on a chair that can’t slide.', 'Hips right above the shoulders.', 'Lower the head slowly. The floor is close.'] },
  'pike-hold': { name: 'Pike hold', works: ['shoulders'], helps: ['triceps', 'core'], level: 1, still: true, how: ['Hips up high, like a roof.', 'Push the floor away and stay there.', 'Bend the knees if the back gets round.'], care: 'Keep the elbows a touch soft.' },
  'overhead-press': { name: 'Overhead press', works: ['shoulders'], helps: ['triceps', 'core'], needs: ['dumbbells'], level: 2, how: ['Start with the weights next to the shoulders.', 'Press them up without leaning back.', 'Take your time on the way down.'], care: 'Only as high as the shoulders like it, and don’t lock the elbows.' },
  'side-raise': { name: 'Side raise', works: ['shoulders'], needs: ['dumbbells'], level: 1, how: ['Lift to the side, and a little ahead of you.', 'Stop at shoulder height.', 'Light weights are plenty.'], care: 'Stop a bit below shoulder height.' },
  'shoulder-taps': { name: 'Shoulder taps', works: ['core', 'shoulders'], helps: ['triceps', 'chest'], level: 2, how: ['Feet wide apart.', 'Touch one shoulder with the other hand, then change.', 'The hips don’t move. That’s the hard part.'], care: 'Keep the elbow you lean on a touch soft.' },
  'close-push-up': { name: 'Close push-up', works: ['triceps', 'chest'], helps: ['shoulders', 'core'], level: 3, how: ['Hands close together under the chest.', 'The elbows stay near the body.', 'Straight from head to heels.'], care: ALMOST },
  'close-knee-push-up': { name: 'Close push-up on the knees', works: ['triceps', 'chest'], helps: ['shoulders'], level: 2, how: ['Hands close together under the chest.', 'The elbows stay near the body.', 'Straight from the head to the knees.'], care: ALMOST },
  'chair-dip': { name: 'Chair dip', works: ['triceps'], helps: ['chest', 'shoulders'], needs: ['chair'], level: 2, rough: true, how: ['Hands on the edge of a chair that can’t slide.', 'Down until the upper arms are level, and no further.', 'The further away the feet, the harder it gets.'] },
  'overhead-extension': { name: 'Overhead triceps extension', works: ['triceps'], needs: ['dumbbells'], level: 2, rough: true, how: ['Hold one dumbbell by its end with both hands.', 'The elbows point up and stay there.', 'Lower it behind the head, slowly.'] },
  kickback: { name: 'Kickback', works: ['triceps'], helps: ['rear'], needs: ['dumbbells'], level: 1, how: ['Bend over with a flat back.', 'The upper arms stay next to the body.', 'Stretch the elbows, wait a moment, come back slowly.'], care: ALMOST },
  'lying-extension': { name: 'Lying triceps extension', works: ['triceps'], needs: ['dumbbells'], level: 2, rough: true, how: ['Lie down, arms up.', 'Only the elbows bend. The weights go past the ears.', 'Slowly. It’s your head in between.'] },
  'plank-up-down': { name: 'Plank up and down', works: ['triceps', 'core'], helps: ['shoulders', 'chest'], level: 2, rough: true, how: ['From the elbows to the hands, one at a time.', 'Start with the other arm every time.', 'Feet wide, hips quiet.'] },

  /* Pull */
  'one-arm-row': { name: 'One-arm row', works: ['back'], helps: ['biceps', 'rear'], needs: ['dumbbells', 'chair'], level: 1, sides: true, how: ['One hand on a chair that stands firm, back flat.', 'Pull the elbow to the hip.', 'Let the weight come down slowly.'], care: 'Don’t let the shoulder hang at the bottom.' },
  'bent-over-row': { name: 'Bent-over row', works: ['back'], helps: ['biceps', 'rear', 'lower'], needs: ['dumbbells'], level: 2, how: ['Hips back, knees soft, back flat.', 'Pull both elbows back, close to the body.', 'Squeeze the shoulder blades together for a moment.'], care: 'Don’t let the shoulders hang at the bottom.' },
  pullover: { name: 'Pullover', works: ['chest', 'back'], helps: ['triceps'], needs: ['dumbbells'], level: 2, rough: true, how: ['Hold one dumbbell by its end above the chest.', 'Lower it behind the head with almost straight arms.', 'The lower back stays on the floor.'] },
  'plank-row': { name: 'Plank row', works: ['back', 'core'], helps: ['biceps', 'triceps'], needs: ['dumbbells'], level: 3, rough: true, how: ['Lean on both dumbbells, feet wide apart. Round ones roll away.', 'Pull one up to the ribs, then the other.', 'The hips stay level.'] },
  'table-row': { name: 'Row under a table', works: ['back'], helps: ['biceps', 'rear', 'forearms', 'core'], needs: ['table'], level: 3, how: ['A heavy table that can’t tip over. Try it first.', 'Hold on to its edge, body straight, heels on the floor.', 'Pull the chest to the edge. With bent knees it’s easier.'], care: 'Keep the elbows a little bent at the bottom.' },
  'towel-row': { name: 'Towel row at a door', works: ['back'], helps: ['biceps', 'rear', 'forearms'], needs: ['door', 'towel'], level: 1, how: ['Towel around both handles of an open, solid door.', 'One foot on each side of it. Lean back.', 'Pull the chest to the door, elbows close.'], care: 'Keep the elbows a little bent when you lean back.' },
  'lying-pull-down': { name: 'Lying pull-down', works: ['back'], helps: ['rear', 'lower'], needs: ['towel'], level: 1, how: ['On your belly, chest a little off the floor.', 'Pull the towel apart the whole time.', 'Bring it to the chest, elbows to the ribs.'], care: 'Only lift the chest as far as the lower back likes it.' },
  'reverse-fly': { name: 'Reverse fly', works: ['rear'], helps: ['back'], needs: ['dumbbells'], level: 1, how: ['Bend over with a flat back.', 'Lift the arms to the side, elbows a little bent.', 'Light weights, and no swinging.'], care: 'Stop just below shoulder height.' },
  'snow-angel': { name: 'Reverse snow angel', works: ['rear', 'back'], helps: ['lower', 'shoulders'], level: 1, how: ['On your belly, forehead just off the floor.', 'Move the arms in a big arc, from the head to the hips.', 'The hands never touch the floor.'], care: 'Make the arc smaller if the shoulders click.' },
  'y-raise': { name: 'Y raise', works: ['rear', 'back'], helps: ['shoulders', 'lower'], level: 1, how: ['Bend over with a flat back, thumbs up.', 'Lift the arms until you look like a Y.', 'Wait at the top for a moment.'], care: 'Only as high as it goes without shrugging.' },
  'elbow-drive': { name: 'Elbow drive', works: ['rear', 'back'], level: 1, how: ['On your back, elbows on the floor, fists up.', 'Press the elbows down until the shoulders come up.', 'Hold it for a moment.'] },
  curl: { name: 'Biceps curl', works: ['biceps'], helps: ['forearms'], needs: ['dumbbells'], level: 1, how: ['The elbows stay at your sides.', 'Palms up.', 'Lower the weights slower than you lift them.'], care: ALMOST },
  'hammer-curl': { name: 'Hammer curl', works: ['biceps', 'forearms'], needs: ['dumbbells'], level: 1, how: ['Like a curl, but the thumbs point up.', 'The elbows stay at your sides.', 'No swinging.'], care: ALMOST },
  'concentration-curl': { name: 'Concentration curl', works: ['biceps'], helps: ['forearms'], needs: ['dumbbells', 'chair'], level: 1, sides: true, how: ['Sit down, the elbow against the inside of the thigh.', 'Only the lower arm moves.', 'Look at it. It helps, they say.'], care: ALMOST },
  'door-curl': { name: 'Towel curl at a door', works: ['biceps'], helps: ['back', 'forearms'], needs: ['door', 'towel'], level: 2, how: ['Towel around both handles of an open, solid door.', 'Palms up, lean back, body straight.', 'Pull the hands to the shoulders, elbows ahead.'], care: 'Keep the elbows a little bent when you lean back.' },
  'towel-curl': { name: 'Curl against your own leg', works: ['biceps'], helps: ['forearms'], needs: ['chair', 'towel'], level: 1, sides: true, how: ['Sit down with a towel under one foot.', 'Pull up with the arms and push down with the leg.', 'The leg decides how heavy it is.'] },
  superman: { name: 'Superman', works: ['lower'], helps: ['glutes', 'rear'], level: 1, rough: true, how: ['On your belly, arms ahead.', 'Lift arms and legs together, and wait a moment.', 'Look at the floor, not ahead.'] },
  'bird-dog': { name: 'Bird dog', works: ['lower', 'core'], helps: ['glutes', 'shoulders'], level: 1, how: ['On hands and knees.', 'Stretch one arm and the other leg, then change.', 'Imagine a cup of coffee on your back.'], care: 'Keep the elbow you lean on a touch soft.' },
  'suitcase-march': { name: 'Marching with weights', works: ['forearms', 'core'], helps: ['sides', 'quads'], needs: ['dumbbells'], level: 1, how: ['Hold the heaviest dumbbells you have.', 'Stand tall and march on the spot.', 'Don’t lean to either side.'], care: 'Hold them with the shoulders, don’t just let them hang.' },

  /* Legs and core */
  squat: { name: 'Squat', works: ['quads', 'glutes'], helps: ['hamstrings', 'core'], level: 1, how: ['Feet as wide as the shoulders, toes a little out.', 'Sit back as if there was a chair, three seconds long.', 'Knees over the toes, heels on the floor.'], care: KNEES },
  'goblet-squat': { name: 'Goblet squat', works: ['quads', 'glutes'], helps: ['core', 'hamstrings'], needs: ['dumbbells'], level: 1, how: ['Hold one dumbbell upright in front of the chest.', 'Elbows between the knees at the bottom.', 'Chest up, heels on the floor.'], care: KNEES },
  'sit-to-stand': { name: 'Stand up from a chair', works: ['quads', 'glutes'], needs: ['chair'], level: 1, how: ['A chair against the wall. Arms crossed.', 'Lean ahead and stand up.', 'Sit down slowly. Falling doesn’t count.'], care: KNEES },
  'wall-sit': { name: 'Wall sit', works: ['quads'], helps: ['glutes'], needs: ['wall'], level: 1, still: true, how: ['Back flat against the wall.', 'Knees at a right angle, or less if it’s too hard.', 'Breathe. It doesn’t get better, but it ends.'] },
  'jump-squat': { name: 'Jump squat', works: ['quads', 'glutes'], helps: ['calves', 'hamstrings'], level: 2, impact: true, how: ['Squat down, then jump as high as you can.', 'Land softly, on bent knees.', 'Every jump is its own. No rush.'] },
  'romanian-deadlift': { name: 'Romanian deadlift', works: ['hamstrings', 'glutes'], helps: ['lower', 'forearms'], needs: ['dumbbells'], level: 2, how: ['Push the hips back, with a flat back.', 'The weights slide down along the legs.', 'Turn around when the back of the thighs gets tight.'], care: 'Stop at the knees. Loose joints go further than they should.' },
  'one-leg-deadlift': { name: 'One-leg deadlift', works: ['hamstrings', 'glutes'], helps: ['lower', 'core'], level: 2, sides: true, how: ['Stand on one leg, knee soft.', 'Lean ahead while the other leg goes up behind you.', 'Head, hips and heel in one line.'], care: 'Hold on to something, and keep the knee you stand on bent.' },
  'hamstring-walkout': { name: 'Bridge walkout', works: ['hamstrings'], helps: ['glutes', 'lower'], level: 2, how: ['Start with the hips up, on your heels.', 'Walk the feet away in small steps, and back again.', 'The hips stay up.'] },
  swing: { name: 'Dumbbell swing', works: ['glutes', 'hamstrings'], helps: ['lower', 'shoulders'], needs: ['dumbbells'], level: 2, impact: true, how: ['The hips do the work. The arms only hold on.', 'Snap up until you stand tall.', 'Make sure nobody stands in front of you.'] },
  'split-squat': { name: 'Split squat', works: ['quads', 'glutes'], helps: ['hamstrings'], level: 1, sides: true, how: ['One foot ahead, one behind, and they stay there.', 'Straight down until the back knee almost touches the floor.', 'Push up with the front heel.'], care: KNEES },
  'loaded-split-squat': { name: 'Split squat with weights', works: ['quads', 'glutes'], helps: ['hamstrings', 'forearms'], needs: ['dumbbells'], level: 2, sides: true, how: ['One foot ahead, one behind, and they stay there.', 'Straight down until the back knee almost touches the floor.', 'Push up with the front heel.'], care: KNEES },
  'bench-split-squat': { name: 'Bulgarian split squat', works: ['quads', 'glutes'], helps: ['hamstrings'], needs: ['chair'], level: 3, rough: true, sides: true, how: ['The back foot on a chair that can’t slide.', 'Down until the front thigh is level.', 'Hop the front foot ahead if the knee goes too far.'] },
  'reverse-lunge': { name: 'Reverse lunge', works: ['quads', 'glutes'], helps: ['hamstrings', 'core'], level: 1, how: ['A big step back, then down.', 'The back knee almost touches the floor.', 'Push yourself back up with the front leg, then change.'], care: 'Hold on to a wall, and don’t go down all the way.' },
  'jumping-lunge': { name: 'Jumping lunge', works: ['quads', 'glutes'], helps: ['calves', 'hamstrings'], level: 3, impact: true, how: ['Jump up from a lunge and change legs in the air.', 'Land softly and go straight down.', 'Upper body up.'] },
  'step-up': { name: 'Step-up', works: ['quads', 'glutes'], helps: ['calves'], needs: ['chair'], level: 2, sides: true, how: ['A chair against the wall. No wheels, please.', 'The whole foot on it, and push up with that leg.', 'Step down slowly.'], care: 'Use something lower, like the first step of the stairs.' },
  bridge: { name: 'Bridge', works: ['glutes'], helps: ['hamstrings', 'lower'], level: 1, how: ['On your back, feet close to the hips.', 'Lift the hips until shoulders, hips and knees are in line.', 'Squeeze, wait a moment, come down slowly.'], care: 'Don’t push the lower back further than straight.' },
  'one-leg-bridge': { name: 'One-leg bridge', works: ['glutes'], helps: ['hamstrings', 'core'], level: 2, sides: true, how: ['Like a bridge, with one leg stretched out.', 'Both sides of the hips stay level.', 'Push through the heel.'] },
  'hip-thrust': { name: 'Hip thrust on a chair', works: ['glutes'], helps: ['hamstrings', 'quads'], needs: ['chair'], level: 2, how: ['Shoulder blades on the edge of a chair that can’t slide.', 'Lift the hips until the body is level.', 'Put a dumbbell on the hips if it’s too easy.'], care: 'Don’t push the lower back further than straight.' },
  'calf-raise': { name: 'Calf raise', works: ['calves'], level: 1, how: ['Up on your toes, as high as you can.', 'Wait there, and take twice as long to come down.', 'It’s better on a step, where the heels can sink below it.'], care: 'Hold on to a wall, and keep the knees soft.' },
  skipping: { name: 'Skipping without a rope', works: ['calves'], helps: ['quads', 'shoulders'], level: 1, impact: true, how: ['Small jumps on the balls of the feet.', 'Turn the rope that isn’t there.', 'It’s hard to trip over it.'] },
  plank: { name: 'Plank', works: ['core'], helps: ['shoulders', 'glutes'], level: 1, still: true, how: ['Elbows under the shoulders.', 'Straight from head to heels. Squeeze everything.', 'Breathe. Holding the breath doesn’t count.'] },
  'knee-plank': { name: 'Plank on the knees', works: ['core'], helps: ['shoulders'], level: 1, still: true, how: ['Elbows under the shoulders.', 'Straight from the head to the knees.', 'Breathe.'] },
  'dead-bug': { name: 'Dead bug', works: ['core'], helps: ['sides'], level: 1, how: ['On your back, arms up, knees above the hips.', 'Lower one arm and the other leg, slowly, then change.', 'The lower back never leaves the floor.'] },
  'leg-lowers': { name: 'Leg lowers', works: ['core'], level: 2, how: ['On your back, legs up.', 'Lower them as far as the back stays on the floor.', 'The knees may bend a little.'], care: 'Bend the knees. That’s easier on the back.' },
  'hollow-hold': { name: 'Hollow hold', works: ['core'], helps: ['sides'], level: 3, still: true, how: ['Press the lower back into the floor.', 'Lift the shoulders and the legs a little.', 'If the back comes up, lift the legs higher.'], care: 'Keep the knees bent above the hips.' },
  crunch: { name: 'Crunch', works: ['core'], level: 1, how: ['Fingers at the ears. Don’t pull the head.', 'Roll up until the shoulder blades leave the floor.', 'Slowly down again.'] },
  bicycle: { name: 'Bicycle crunch', works: ['core', 'sides'], level: 2, how: ['Bring one elbow and the other knee together, then change.', 'Stretch the other leg out, low.', 'Slow is harder. Go slow.'] },
  'side-plank': { name: 'Side plank', works: ['sides'], helps: ['core', 'shoulders', 'glutes'], level: 2, still: true, sides: true, how: ['The elbow right under the shoulder.', 'Hips up, straight from head to feet.', 'Don’t let them sink.'], care: 'Push the floor away, so you don’t hang in the shoulder.' },
  'knee-side-plank': { name: 'Side plank on the knee', works: ['sides'], helps: ['core', 'shoulders'], level: 1, still: true, sides: true, how: ['The elbow right under the shoulder, knees bent.', 'Hips up, straight from the head to the knees.', 'Breathe.'], care: 'Push the floor away, so you don’t hang in the shoulder.' },
  'russian-twist': { name: 'Russian twist', works: ['sides', 'core'], needs: ['dumbbells'], level: 2, rough: true, how: ['Sit down and lean back with a long back.', 'Turn the chest, not just the arms.', 'Heels on the floor. Lift them if it’s too easy.'] },
  'slide-out': { name: 'Slide-out', works: ['core'], helps: ['back', 'shoulders'], needs: ['towel'], level: 3, rough: true, how: ['Knees on something soft, hands on a towel that slides.', 'Slide out as far as the back stays straight.', 'Pull yourself back with straight arms.'] },
  'slow-climbers': { name: 'Slow climbers', works: ['core'], helps: ['shoulders', 'quads'], level: 1, how: ['Hands under the shoulders, body straight.', 'Bring one knee to the chest, wait, take it back, and change.', 'The hips stay low.'], care: 'Keep the elbows a touch soft.' },
  'mountain-climbers': { name: 'Mountain climbers', works: ['core'], helps: ['shoulders', 'quads'], level: 2, impact: true, how: ['Hands under the shoulders.', 'Run with your knees to the chest.', 'The hips stay low.'] },
  burpee: { name: 'Burpee', works: ['quads', 'core'], helps: ['chest', 'shoulders', 'calves'], level: 3, impact: true, how: ['Hands down, jump back, jump in, jump up.', 'Don’t let the hips sink when you land.', 'Nobody likes them. They work anyway.'] },
  'jumping-jacks': { name: 'Jumping jacks', works: ['calves', 'shoulders'], helps: ['quads'], level: 1, impact: true, how: ['Jump the feet apart, arms up.', 'Land on the balls of the feet.', 'Find a rhythm and stay in it.'] },
  'high-knees': { name: 'High knees', works: ['quads', 'calves'], helps: ['core'], level: 2, impact: true, how: ['Run on the spot, knees up to the hips.', 'Stay on the balls of the feet.', 'The arms run too.'] },

  /* To warm up */
  march: { name: 'March on the spot', works: ['quads'], helps: ['core'], level: 1, how: ['Knees up, arms along.', 'Start easy and get a little faster.'] },
  'step-jacks': { name: 'Step to the side', works: ['shoulders'], helps: ['glutes', 'calves'], level: 1, how: ['One step to the side, arms up. Then to the other side.', 'A jumping jack without the jump.'] },
  'arm-circles': { name: 'Arm circles', works: ['shoulders'], helps: ['rear'], level: 1, turns: true, how: ['Big circles, up in front and down behind.', 'Halfway they go the other way round.'], care: 'Small circles do as well.' },
  'cat-cow': { name: 'Cat and cow', works: ['lower'], helps: ['core'], level: 1, how: ['Round the back, chin to the chest.', 'Then let it sink and look ahead.', 'Slowly, with your breath.'], care: 'Halfway is far enough.' },
  inchworm: { name: 'Inchworm', works: ['hamstrings', 'shoulders'], helps: ['core'], level: 1, rough: true, how: ['Hands to the floor, and walk them out.', 'Stay there for a breath, then walk back.', 'Bend the knees as much as you need.'] },
  'good-morning': { name: 'Good morning', works: ['hamstrings'], helps: ['lower', 'glutes'], level: 1, how: ['Hands on the hips, knees soft.', 'Push the hips back, with a flat back.', 'Up again. Good morning.'] },
  'squat-and-reach': { name: 'Squat and reach', works: ['quads', 'shoulders'], helps: ['glutes'], level: 1, how: ['Down, hands between the feet.', 'Up, and reach for the ceiling.'] },
  'lunge-and-turn': { name: 'Lunge and turn', works: ['quads', 'sides'], helps: ['glutes'], level: 1, rough: true, how: ['A big step ahead, and down.', 'Turn the chest to the front leg.', 'Back, and the other side.'] },

  /* To calm down */
  child: { name: 'Child’s pose', works: ['back'], level: 1, still: true, how: ['Sit back on your heels, arms ahead.', 'Forehead to the floor.', 'Breathe into the back.'] },
  'chest-opener': { name: 'Chest opener', works: ['chest'], level: 1, rough: true, how: ['Hands together behind the back.', 'Lift them a little, and open the chest.'] },
  'arm-across': { name: 'Arm across the chest', works: ['rear', 'triceps'], level: 1, rough: true, still: true, sides: true, how: ['Pull one arm across the chest with the other.', 'The shoulder stays down.'] },
  'side-bend': { name: 'Side bend', works: ['sides', 'back'], level: 1, sides: true, how: ['One arm up, and lean to the other side.', 'Don’t lean ahead.'], care: 'Halfway is far enough.' },
  'forward-fold': { name: 'Forward fold', works: ['hamstrings', 'lower'], level: 1, rough: true, still: true, how: ['Knees soft, and let everything hang.', 'The head too.'] },
  'hip-stretch': { name: 'Hip stretch', works: ['quads'], helps: ['glutes'], level: 1, rough: true, sides: true, how: ['One knee on something soft, one foot ahead.', 'Push the hips ahead until it pulls in front.'] },
  'figure-four': { name: 'Figure four', works: ['glutes'], level: 1, rough: true, still: true, sides: true, how: ['On your back, one ankle on the other knee.', 'Pull that leg closer.'] },
  'thigh-stretch': { name: 'Thigh stretch', works: ['quads'], level: 1, rough: true, still: true, sides: true, how: ['Stand on one leg and pull the other heel up.', 'Knees next to each other. Hold on to a wall.'] },
  cobra: { name: 'Cobra', works: ['core'], helps: ['chest'], level: 1, rough: true, still: true, how: ['On your belly, hands next to the chest.', 'Lift the chest, hips stay down.'] },
  breathing: { name: 'Lie down and breathe', works: ['core'], level: 1, still: true, how: ['Hands on the belly.', 'In for four seconds, out for five.', 'You’re done. Well done.'] },
} satisfies Record<string, Exercise>;

export type Id = keyof typeof EXERCISES;
export const exercise = (id: Id): Exercise => EXERCISES[id];
export const isId = (id: string): id is Id => Object.hasOwn(EXERCISES, id);

/* What to choose from -------------------------------------------------------------------------- */

export type Group = 'chest' | 'shoulders' | 'triceps' | 'back' | 'rear' | 'biceps' | 'lower' | 'grip' | 'squat' | 'hinge' | 'lunge' | 'glutes' | 'calves' | 'core' | 'side' | 'pulse';

interface Choice {
  loaded: readonly Id[];
  free: readonly Id[];
}

/**
 * The best ones for each part, best first: with dumbbells, and without. A short workout only takes the
 * first one of each. What needs dumbbells, jumps, or is rough on the joints is left out when it has to be.
 */
export const BEST: Record<Group, Choice & {
  /** The order for those who go easy on their joints. */
  easy?: Choice;
  /** Fine as well, but not as good, or an easier one of the same. The coach only does these when somebody asks for them. */
  spare?: readonly Id[];
}> = {
  chest: {
    loaded: ['floor-press', 'push-up', 'floor-fly', 'feet-up-push-up', 'explosive-push-up', 'pullover'],
    free: ['push-up', 'feet-up-push-up', 'explosive-push-up'],
    easy: { loaded: ['floor-press', 'bench-push-up', 'push-up', 'knee-push-up'], free: ['bench-push-up', 'push-up', 'knee-push-up'] },
    spare: ['bench-push-up', 'knee-push-up'],
  },
  shoulders: {
    loaded: ['overhead-press', 'side-raise', 'pike-push-up', 'feet-up-pike-push-up'],
    free: ['pike-push-up', 'feet-up-pike-push-up'],
    easy: { loaded: ['side-raise', 'overhead-press', 'pike-push-up'], free: ['pike-hold', 'pike-push-up'] },
    spare: ['pike-hold', 'shoulder-taps'],
  },
  triceps: {
    // With the arms up they get stretched, and grow more.
    loaded: ['close-push-up', 'overhead-extension', 'lying-extension', 'kickback', 'chair-dip'],
    free: ['close-push-up', 'chair-dip', 'plank-up-down'],
    easy: { loaded: ['kickback', 'close-knee-push-up', 'close-push-up'], free: ['close-knee-push-up', 'close-push-up'] },
    spare: ['plank-up-down', 'close-knee-push-up'],
  },
  back: {
    loaded: ['one-arm-row', 'bent-over-row', 'table-row', 'plank-row'],
    free: ['table-row', 'towel-row', 'lying-pull-down'],
    easy: { loaded: ['one-arm-row', 'bent-over-row', 'towel-row'], free: ['towel-row', 'table-row', 'lying-pull-down'] },
    spare: ['towel-row', 'lying-pull-down'],
  },
  // On the back, half of the body is what gets lifted. For the other two it is only the arms.
  rear: { loaded: ['reverse-fly', 'y-raise', 'snow-angel', 'elbow-drive'], free: ['elbow-drive', 'y-raise', 'snow-angel'] },
  biceps: { loaded: ['curl', 'hammer-curl', 'concentration-curl'], free: ['door-curl', 'towel-curl'], easy: { loaded: ['curl', 'hammer-curl', 'concentration-curl'], free: ['towel-curl', 'door-curl'] }, spare: ['door-curl', 'towel-curl'] },
  // Of what Callaghan and others looked at in 1998, lifting the trunk loaded the spine the most, and one leg only a little. The superman lifts it.
  lower: { loaded: ['bird-dog'], free: ['bird-dog'], spare: ['superman'] },
  grip: { loaded: ['suitcase-march'], free: [] },
  // Without weights, one leg at a time is as heavy as it gets.
  squat: { loaded: ['goblet-squat'], free: ['bench-split-squat'], easy: { loaded: ['goblet-squat'], free: ['squat'] }, spare: ['squat', 'jump-squat', 'wall-sit', 'sit-to-stand'] },
  // Whatever keeps the hips up on bent knees asks more of them than standing on one leg.
  hinge: { loaded: ['romanian-deadlift'], free: ['hamstring-walkout'], spare: ['hamstring-walkout', 'one-leg-deadlift', 'swing'] },
  lunge: {
    loaded: ['loaded-split-squat', 'bench-split-squat', 'jumping-lunge'],
    free: ['reverse-lunge', 'step-up', 'jumping-lunge'],
    easy: { loaded: ['split-squat', 'loaded-split-squat', 'step-up', 'reverse-lunge'], free: ['split-squat', 'step-up', 'reverse-lunge'] },
    spare: ['bench-split-squat', 'step-up', 'reverse-lunge', 'split-squat'],
  },
  glutes: { loaded: ['hip-thrust', 'one-leg-bridge'], free: ['hip-thrust', 'one-leg-bridge'], easy: { loaded: ['bridge', 'hip-thrust', 'one-leg-bridge'], free: ['bridge', 'hip-thrust', 'one-leg-bridge'] }, spare: ['bridge'] },
  calves: { loaded: ['calf-raise'], free: ['calf-raise'], spare: ['skipping'] },
  core: {
    loaded: ['plank', 'leg-lowers', 'hollow-hold', 'slide-out', 'bicycle', 'dead-bug'],
    free: ['plank', 'leg-lowers', 'hollow-hold', 'slide-out', 'bicycle', 'dead-bug'],
    easy: { loaded: ['dead-bug', 'plank', 'slow-climbers', 'leg-lowers'], free: ['dead-bug', 'plank', 'slow-climbers', 'leg-lowers'] },
    spare: ['slow-climbers', 'crunch', 'shoulder-taps', 'knee-plank'],
  },
  side: { loaded: ['side-plank', 'russian-twist'], free: ['side-plank'], easy: { loaded: ['knee-side-plank', 'side-plank'], free: ['knee-side-plank', 'side-plank'] }, spare: ['bicycle', 'knee-side-plank'] },
  pulse: { loaded: ['high-knees', 'mountain-climbers', 'jumping-jacks', 'burpee', 'skipping'], free: ['high-knees', 'mountain-climbers', 'jumping-jacks', 'burpee', 'skipping'] },
};

/** All of them for one part, with or without dumbbells, easy or not. */
export const every = (group: Group): Id[] => {
  const { loaded, free, easy, spare = [] } = BEST[group];
  return [...new Set([...loaded, ...free, ...(easy?.loaded ?? []), ...(easy?.free ?? []), ...spare])];
};
