import { type Aim, aimed, type Angles, mod, northOf, short } from './aim';

/** What the phone had to say when somebody asked how it is held. */
export type Answer = 'yes' | 'no' | 'nothing';

/** An iPhone asks first, and has a compass next to its angles. */
type Said = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
type Asks = typeof DeviceOrientationEvent & { requestPermission?(): Promise<'granted' | 'denied'> };

/** How long a phone may take until it says something, in milliseconds. Some computers have the words for it, but nothing to say. */
const PATIENCE = 2500;
/** How long it may take after that until it knows where north is. */
const A_WHILE = 600;
/** How much of a new bearing counts. The compass trembles, and the rest of the phone knows better how far somebody has turned. */
const TRUST = 0.02;

/** A phone in somebody's hand. It says where it points, for as long as somebody wants to know, and nobody else gets to hear it. */
export class Phone {
  /** Whether there is any point in asking. */
  static get possible(): boolean {
    return 'DeviceOrientationEvent' in window && navigator.maxTouchPoints > 0;
  }

  /** Whether it knows where north is. If it does not, somebody has to push the sky into place. */
  sure = true;
  private angles: Angles | null = null;
  private north: number | null = null;
  /** How far somebody has pushed the sky to the side, in degrees. */
  private off = 0;
  /** One that counts from the north beats one that counts from wherever it was. */
  private absolute = false;
  private first: (() => void) | null = null;

  constructor(private heard: () => void) {}

  /** Has to be called right when somebody presses something, or an iPhone says no. */
  async begin(): Promise<Answer> {
    try {
      const may = await (DeviceOrientationEvent as Asks).requestPermission?.();
      if (may && may !== 'granted') return 'no';
    } catch {
      return 'no';
    }
    Object.assign(this, { angles: null, north: null, off: 0, absolute: false, sure: true });
    const first = new Promise<boolean>((done) => {
      const late = setTimeout(() => done(false), PATIENCE);
      let soon = 0;
      this.first = () => {
        clearTimeout(late);
        if (this.sure) done(true);
        else soon ||= window.setTimeout(() => done(true), A_WHILE);
      };
    });
    addEventListener('deviceorientationabsolute', this.hear);
    addEventListener('deviceorientation', this.hear);
    if (await first) return 'yes';
    this.end();
    return 'nothing';
  }

  /** Without a north of its own, it begins where the sky is already. */
  from(az: number): void {
    if (!this.sure) this.off = short(this.off + az - this.at!.az);
  }

  end(): void {
    removeEventListener('deviceorientationabsolute', this.hear);
    removeEventListener('deviceorientation', this.hear);
    this.first = null;
  }

  /** Where it points. */
  get at(): Aim | null {
    if (!this.angles) return null;
    const it = aimed(this.angles, this.north ?? 0, screen.orientation?.angle ?? 0);
    return { ...it, az: mod(it.az + this.off, 360) };
  }

  /** Somebody pushes the sky to the side, because the compass is a bit off. */
  push(by: number): void {
    this.off = short(this.off + by);
  }

  private hear = (e: Event): void => {
    const { alpha, beta, gamma, absolute, webkitCompassHeading: compass, webkitCompassAccuracy: within = 0 } = e as Said;
    if (alpha === null || beta === null || gamma === null) return;
    const knows = absolute || e.type === 'deviceorientationabsolute';
    if (this.absolute && !knows) return;
    this.angles = { alpha, beta, gamma };
    if (knows) {
      if (this.north === null) this.off = 0;
      this.absolute = true;
      this.north = 0;
    } else if (compass !== undefined && compass >= 0 && within >= 0) {
      const north = northOf(this.angles, compass, this.north !== null);
      if (this.north === null && north !== null) {
        this.north = north;
        this.off = 0;
      } else if (north !== null) this.north = mod(this.north! + short(north - this.north!) * TRUST, 360);
    }
    this.sure = this.north !== null;
    this.first?.();
    this.heard();
  };
}
