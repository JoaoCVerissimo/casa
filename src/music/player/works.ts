import { DISC, FAR, LEAD, radiusAt, reachOf, REST, secondsAt, swingAt, type Side } from './groove.ts';

/**
 * The works of a record player: a motor, a brake, an arm that finds its own way, and now and then a hand.
 * It knows nothing about sound. The thread that makes the sound runs one of these, and as long as there is
 * no sound yet, the page runs one by itself, so the record turns either way.
 */

export type Rpm = 33 | 45;

/** Everything there is to know about it at one moment. Only plain values, so it can be handed on. */
export interface State {
  /** Whether the motor is on, which speed somebody has chosen, and how far off that the slide is, in per cent. */
  on: boolean;
  rpm: Rpm;
  pitch: number;
  /** How often the platter has turned, how often the record on it, and how many turns a second they do. */
  platter: number;
  record: number;
  spin: number;
  speed: number;
  /** How far the arm has swung, in radians, how fast it swings by itself, and how high up the needle is: 0 is in the groove, 1 is well above it. */
  swing: number;
  pace: number;
  lift: number;
  /** The needle is in the groove. */
  down: boolean;
  /** Where in the music it is, or was. In seconds from the first note. */
  at: number;
  /** How often it has gone around in the last groove. */
  laps: number;
  /** Where the arm is on its way to, whether the needle goes down there, and whether the motor stops after that. */
  to: number | null;
  lower: boolean;
  last: boolean;
  /** The arm is there, but the music is not. */
  waiting: boolean;
  /** Somebody has a hand on the record, and wants it to be there, in turns. */
  held: boolean;
  hand: number;
  /** Somebody has a hand on the arm. */
  carried: boolean;
}

/** What somebody can do to it. */
export type Order =
  /** Another side lies on the platter, or nothing at all. */
  | { do: 'side'; side: Side | null }
  | { do: 'start' }
  | { do: 'stop' }
  | { do: 'rpm'; rpm: Rpm }
  | { do: 'pitch'; pitch: number }
  /** Motor on, and the needle down at that second. Without one it goes on where it is, or begins at the beginning. */
  | { do: 'play'; at?: number }
  /** The needle is in the groove, but the music is a little ahead of it, or behind. */
  | { do: 'at'; at: number }
  | { do: 'lift' }
  | { do: 'lower' }
  /** The arm goes back to where it rests. */
  | { do: 'home' }
  /** A hand takes the arm somewhere, and lets go of it. */
  | { do: 'carry'; swing: number }
  | { do: 'drop' }
  /** A hand on the record, how many turns it moves on, and off again. */
  | { do: 'hold' }
  | { do: 'turn'; by: number }
  | { do: 'let go' };

/** Turns a second, for each second: how fast the motor speeds up, the brake slows down, and the record follows the platter. */
const [TORQUE, BRAKE, GRIP] = [0.62, 0.42, 2.4];
/** The arm: radians a second at the most, and seconds to go up and down. Down takes longer, for the sake of the record. */
const [SWING, UP, DOWN] = [0.78, 0.3, 0.75];
/** Where the needle goes down when nobody says where. */
export const BEGIN = -LEAD + 1.1;
/** So many turns in the last groove, and then the arm goes home by itself. */
const LAPS = 3;

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

export const still = (): State => ({
  on: false, rpm: 33, pitch: 0,
  platter: 0, record: 0, spin: 0, speed: 0,
  swing: REST, pace: 0, lift: 1, down: false, at: 0, laps: 0,
  to: null, lower: false, last: false, waiting: false,
  held: false, hand: 0, carried: false,
});

/** Nothing moves, and nothing is going to. */
export const idle = (s: State): boolean =>
  !s.on && !s.spin && !s.speed && s.to === null && !s.held && !s.carried && !s.lower && (s.down || s.lift === 1);

/** How many turns a second it goes for, with the motor on. */
export const wanted = ({ rpm, pitch }: Pick<State, 'rpm' | 'pitch'>): number => ((rpm === 33 ? 100 / 3 : rpm) / 60) * (1 + pitch / 100);

export class Works {
  readonly state: State;
  side: Side | null = null;
  /** Whether the music at that second is there. The arm waits for it. */
  ready: (at: number) => boolean = () => true;

  constructor(state: State = still()) {
    this.state = state;
  }

  /** How fast the music goes: 1 is the way it was recorded. */
  get rate(): number {
    return this.side ? this.state.speed * this.side.turn : 0;
  }

  do(order: Order): void {
    const s = this.state;
    switch (order.do) {
      case 'side':
        this.side = order.side;
        s.down = s.lower = s.waiting = false;
        s.at = s.laps = 0;
        break;
      case 'start':
        s.on = true;
        s.last = false;
        break;
      case 'stop':
        s.on = false;
        break;
      case 'rpm':
        s.rpm = order.rpm;
        break;
      case 'pitch':
        s.pitch = clamp(order.pitch, -8, 8);
        break;
      case 'play':
        if (!this.side) break;
        s.on = true;
        s.last = false;
        if (order.at !== undefined || !this.over) this.go(swingAt(radiusAt(this.side, order.at ?? BEGIN)), true);
        else if (!s.down) s.lower = true;
        break;
      case 'at':
        if (s.down) s.at = order.at;
        break;
      case 'lift':
        s.down = s.lower = s.waiting = false;
        if (s.to !== null && s.to !== REST) s.to = null;
        break;
      case 'lower':
        if (this.side && this.over) s.lower = !s.down;
        break;
      case 'home':
        this.go(REST, false);
        break;
      case 'carry':
        s.carried = true;
        s.down = s.lower = s.waiting = s.last = false;
        s.to = null;
        s.pace = 0;
        s.swing = clamp(order.swing, REST - 0.06, FAR);
        break;
      case 'drop':
        s.carried = false;
        // Next to the record there is nothing to put the needle on.
        if (this.side && this.over) s.lower = true;
        else this.go(REST, false);
        break;
      case 'hold':
        s.held = true;
        s.hand = s.record;
        break;
      case 'turn':
        s.hand += order.by;
        break;
      case 'let go':
        s.held = false;
    }
  }

  private go(to: number, lower: boolean): void {
    const s = this.state;
    s.down = s.waiting = s.last = false;
    s.to = to;
    s.lower = lower;
    s.laps = 0;
  }

  /** The needle is somewhere above the record. */
  private get over(): boolean {
    return reachOf(this.state.swing) < DISC.edge;
  }

  /** Lets some time go by, in seconds. Short steps, please: everything in here is on its way somewhere. */
  step(dt: number): void {
    const s = this.state;
    const goal = s.on ? wanted(s) : 0;
    const was = s.speed;
    // The motor pulls as hard as it can, and gently once it is nearly there.
    s.spin += clamp((goal - s.spin) * 7 * dt, -BRAKE * dt, TORQUE * dt);
    if (!s.on && s.spin < 0.002) s.spin = 0;
    if (s.held) {
      // The record follows the hand, a hair behind it. Hands shake, and nobody should hear that.
      const w = 70;
      s.speed += ((s.hand - s.record) * w * w - 2 * w * s.speed) * dt;
    } else {
      const slip = s.spin - s.speed;
      s.speed += Math.abs(slip) < GRIP * dt ? slip : Math.sign(slip) * GRIP * dt;
    }
    s.platter += s.spin * dt;
    const moved = ((was + s.speed) / 2) * dt;
    s.record += moved;
    this.arm(dt);
    if (s.down) this.along(moved);
  }

  /** The groove takes the needle along. */
  private along(turns: number): void {
    const { state: s, side } = this;
    if (!side) return;
    s.at = Math.max(-LEAD, s.at + turns * side.turn);
    if (s.at >= side.out + side.turn) {
      s.at -= side.turn;
      s.laps++;
      if (s.laps >= LAPS && !s.held) {
        this.go(REST, false);
        s.last = true;
        return;
      }
    }
    s.swing = swingAt(radiusAt(side, s.at));
  }

  private arm(dt: number): void {
    const s = this.state;
    if (s.down) return;
    const lift = (to: number) => (s.lift = clamp(s.lift + clamp(to - s.lift, -dt / DOWN, dt / UP), 0, 1));
    if (s.carried) return void lift(1);
    if (s.to !== null) {
      if (lift(1) < 1) return;
      const away = s.to - s.swing;
      const goal = clamp(away * 4.6, -SWING, SWING);
      s.pace += clamp(goal - s.pace, -4.4 * dt, 4.4 * dt);
      s.swing += s.pace * dt;
      if (Math.abs(away) > 0.0006 || Math.abs(s.pace) > 0.02) return;
      s.swing = s.to;
      s.to = null;
      s.pace = 0;
      if (s.last) s.on = s.last = false;
      return;
    }
    if (!s.lower || !this.side) return void lift(1);
    const at = secondsAt(this.side, reachOf(s.swing));
    s.waiting = !this.ready(at);
    if (s.waiting) return void lift(1);
    if (lift(0) > 0) return;
    s.lower = false;
    s.down = true;
    s.laps = 0;
    s.at = at;
  }
}
