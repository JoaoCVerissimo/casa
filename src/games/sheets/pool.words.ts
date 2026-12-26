import { downs } from '../pool/alone';
import { kindOf, plays, wanted, type Foul, type Frame } from '../pool/eight';
import type { Seat, State } from '../together/wire';

/** What there is to say about pool for two, for either of them and for whoever only watches. */

const KINDS = { 1: 'the plain ones', [-1]: 'the striped ones' } as const;
const FOULS: Record<Foul, string> = {
  white: 'The white one went down.',
  nothing: 'The white one touched nothing.',
  wrong: 'The white one touched the wrong kind first.',
  eight: 'The white one touched the eight first.',
};
const who = (it: Seat) => (it === 1 ? 'Whoever broke' : 'The other one');

export function told({ seat, free, next, stopped }: State, frame: Frame): string {
  const { told: last, turn, winner, kind } = frame;
  // Whoever wants to play once more goes ahead. The other one stays with this game, and only hears of it.
  const more = seat && next ? ' The next game is waiting.' : '';
  const wins = (it: Seat) => (!seat ? `${who(it)} wins.` : it === seat ? 'You win.' : 'They win this one.');
  if (winner) {
    const { by, foul } = last!;
    return `${by === winner ? 'The eight is down.' : foul === 'white' ? 'The eight is down, and the white one with it.' : 'The eight went down too early.'} ${wins(winner)}${more}`;
  }
  if (stopped) return (!seat ? `${who(stopped)} has given up.` : stopped === seat ? 'You have given up, so this one is theirs.' : 'They have given up. You win.') + more;
  if (!seat && free) return `Somebody would like to play pool with you. ${last ? 'They have begun already.' : free === 1 ? 'You would break.' : 'They break.'}`;
  if (!last) {
    if (!seat) return 'Nobody has played yet.';
    return seat === turn ? (free ? 'Nobody else is here yet. You can break all the same.' : 'There are two of you. You break.') : free ? 'Nobody else is here yet.' : 'There are two of you. They break.';
  }

  const { by, foul, goes, decided, potted } = last;
  const said: string[] = [];
  const balls = potted.filter(Boolean);
  if (balls.length) said.push(downs(balls));
  if (foul) said.push(foul === 'white' && balls.length ? 'So is the white one.' : FOULS[foul]);
  else if (!balls.length) said.push('Nothing went in.');
  if (decided) said.push(seat ? `You play ${KINDS[plays(frame, seat) as 1 | -1]}.` : `${who(1)} plays ${KINDS[kind as 1 | -1]}.`);

  const own = potted.some((id) => kindOf(id) && (!kind || kindOf(id) === plays(frame, by)));
  if (!seat) said.push(`${who(turn)} is next${foul ? ', with two shots' : ''}.`);
  else if (turn === seat) {
    said.push(by !== seat ? (foul ? 'You have two shots.' : 'Your shot.') : own ? 'Go on.' : 'You still have one shot.');
    // Easy to forget, and it costs the game.
    if (kind && wanted(frame, seat).join() === '8') said.push('Only the eight is left for you.');
  } else said.push(free ? 'Nobody else is here yet.' : by === turn && goes ? 'They go on.' : foul ? 'They have two shots.' : 'It is their turn.');
  return said.join(' ');
}
