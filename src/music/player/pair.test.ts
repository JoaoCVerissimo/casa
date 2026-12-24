import { describe, expect, it } from 'vitest';
import { cut, radiusAt, REST, swingAt } from './groove.ts';
import { Pair, type Screen } from './pair.ts';
import { Works } from './works.ts';

/** A film that behaves like one from YouTube: it takes a moment to begin, and people can do things to it. */
class Film implements Screen {
  id = 'a';
  at = 0;
  over = false;
  plays = false;
  pace = 1;
  /** Everything it was asked for. */
  asked: string[] = [];
  /** Seconds until it does what it was asked for. */
  slow = 0.3;
  private late = 0;
  private wants = false;
  constructor(private long: Record<string, number>) {}

  play(id: string, at: number): void {
    this.asked.push(`${id} ${at.toFixed(1)}`);
    if (id !== this.id || Math.abs(this.at - at) > 0.3) this.late = this.slow;
    [this.id, this.at, this.over, this.wants] = [id, at, false, true];
  }
  pause(): void {
    this.asked.push('pause');
    this.wants = this.plays = false;
  }
  rate(to: number): void {
    this.pace = to;
  }
  level(): void {}

  /** Somebody presses play in the film itself. */
  press(): void {
    this.wants = true;
  }
  pass(dt: number): void {
    this.late = Math.max(0, this.late - dt);
    this.plays = this.wants && !this.late && !this.over;
    if (!this.plays) return;
    this.at = Math.min(this.long[this.id]!, this.at + dt * this.pace);
    if (this.at === this.long[this.id]) [this.over, this.plays, this.wants] = [true, false, false];
  }
  stuck(seconds: number): void {
    this.late = seconds;
  }
}

function room(tracks = [240], films = ['a', 'b'].slice(0, tracks.length), rpm = 33) {
  const works = new Works();
  const side = cut(tracks, rpm);
  works.do({ do: 'side', side });
  works.do({ do: 'rpm', rpm: rpm as 33 | 45 });
  const film = new Film(Object.fromEntries(films.map((id, i) => [id, tracks[i]!])));
  const pair = new Pair(film, (order) => works.do(order));
  let now = 100;
  /** The least and the most the needle was up while time went by. */
  let highest = 0;
  /** On a slow computer, only a `share` of the time goes by for the record player. */
  const pass = (seconds: number, each = 1 / 60, share = 1) => {
    highest = 0;
    for (let left = seconds; left > 0.0001; left -= each) {
      now += each;
      film.pass(each);
      for (let part = each * share; part > 0.0001; part -= 0.004) works.step(Math.min(part, 0.004));
      pair.step(works.state, side, films, now);
      highest = Math.max(highest, works.state.lift);
    }
  };
  const mine = (order: Parameters<Works['do']>[0]) => {
    pair.touched();
    works.do(order);
  };
  return {
    works, side, film, pair, pass, mine, films,
    get lifted() { return highest; },
    /** How far the needle is from where the film is. */
    get off() { return Math.abs(works.state.at - side.tracks[films.indexOf(film.id)]!.from - film.at); },
    /** The film plays, and the needle is in the groove. */
    async plays(at?: number) {
      mine({ do: 'play', at });
      pass(8);
      expect(works.state.down).toBe(true);
      expect(film.plays).toBe(true);
      film.asked = [];
    },
  };
}

describe('a needle and a film', () => {
  it('begin together, with the first note and not before', () => {
    const it = room();
    it.mine({ do: 'play' });
    while (!it.works.state.down) it.pass(0.05);
    expect(it.film.asked).toEqual([]);
    expect(it.works.state.at).toBeLessThan(0);
    it.pass(5);
    expect(it.film.asked).toEqual(['a 0.0']);
    expect(it.off).toBeLessThan(0.2);
  });

  it('stay together until the last note, and then the arm goes home by itself', async () => {
    const it = room();
    await it.plays();
    for (let i = 0; i < 20; i++) {
      it.pass(10);
      expect(it.off).toBeLessThan(0.2);
      expect(it.lifted).toBe(0);
    }
    it.pass(60);
    expect(it.film.over).toBe(true);
    expect(it.works.state).toMatchObject({ on: false, swing: REST, down: false });
    // Nobody has asked it to do anything again.
    expect(it.film.asked).toEqual(['pause']);
  });

  it('wait for each other when the film does not arrive', async () => {
    const it = room();
    await it.plays();
    const { at } = it.film;
    it.film.stuck(12);
    it.pass(11);
    expect(it.film.at).toBe(at);
    expect(it.off).toBeLessThan(0.25);
    it.pass(4);
    expect(it.film.at).toBeGreaterThan(at + 2);
    expect(it.off).toBeLessThan(0.25);
    expect(it.film.asked).toEqual([]);
  });

  it('do not skip the beginning while the film is still on its way', () => {
    const it = room();
    it.film.at = 50;
    it.film.slow = 6;
    it.mine({ do: 'play' });
    it.pass(14);
    expect(it.film.at).toBeLessThan(6);
    expect(it.film.plays).toBe(true);
    expect(it.film.asked).toEqual(['a 0.0']);
  });

  it('stop and go on together', async () => {
    const it = room();
    await it.plays();
    it.mine({ do: 'stop' });
    it.pass(0.1);
    expect(it.film.asked).toEqual(['pause']);
    it.pass(5);
    const { at } = it.film;
    it.mine({ do: 'play' });
    it.pass(3);
    expect(it.film.plays).toBe(true);
    expect(it.film.at - at).toBeGreaterThan(1);
    expect(it.film.at - at).toBeLessThan(3.6);
    expect(it.off).toBeLessThan(0.2);
  });

  it('are quiet while the needle is up', async () => {
    const it = room();
    await it.plays();
    it.mine({ do: 'lift' });
    it.pass(3);
    expect(it.film.plays).toBe(false);
    it.mine({ do: 'lower' });
    it.pass(3);
    expect(it.film.plays).toBe(true);
    expect(it.off).toBeLessThan(0.2);
  });

  it('go wherever somebody puts the needle', async () => {
    const it = room();
    await it.plays();
    it.mine({ do: 'carry', swing: swingAt(radiusAt(it.side, 150)) });
    it.pass(1);
    expect(it.film.plays).toBe(false);
    it.mine({ do: 'drop' });
    it.pass(3);
    expect(it.film.asked).toEqual(['pause', 'a 150.0']);
    expect(it.film.plays).toBe(true);
    expect(it.off).toBeLessThan(0.2);
  });

  it('go wherever somebody sends the film, without a break', async () => {
    const it = room();
    await it.plays();
    it.film.at = 120;
    it.pass(0.5);
    expect(it.works.state.lift).toBeGreaterThan(0.5);
    expect(it.film.plays).toBe(true);
    it.pass(5);
    expect(it.film.asked).toEqual([]);
    expect(it.film.at).toBeCloseTo(125.5, 0);
    expect(it.works.state.down).toBe(true);
    expect(it.off).toBeLessThan(0.2);
    // Back to the beginning, for whoever lets a film play again and again.
    it.film.at = 0;
    it.pass(6);
    expect(it.film.asked).toEqual([]);
    expect(it.off).toBeLessThan(0.2);
  });

  it('meet as soon as the needle is down, even if a slow computer takes its time for that', async () => {
    const it = room();
    await it.plays();
    it.film.at = 100;
    it.pass(0.5, 1 / 60, 0.2);
    expect(it.works.state.down).toBe(false);
    while (!it.works.state.down) it.pass(0.1, 1 / 60, 0.2);
    // It has taken a lot longer than usual, and the film has gone on.
    expect(it.film.at).toBeGreaterThan(105);
    it.pass(0.1, 1 / 60, 0.2);
    expect(it.works.state.down).toBe(true);
    expect(it.off).toBeLessThan(0.2);
    it.pass(20, 1 / 60, 0.2);
    expect(it.lifted).toBe(0);
    expect(it.film.asked).toEqual([]);
    // But if somebody has sent the film far away in the meantime, it goes there.
    it.film.at = 20;
    it.pass(0.5);
    it.film.at = 180;
    it.pass(8);
    expect(it.works.state.down).toBe(true);
    expect(it.off).toBeLessThan(0.2);
  });

  it('do not make a fuss about a second or two', async () => {
    const it = room();
    await it.plays();
    it.film.at += 2;
    it.pass(1);
    expect(it.lifted).toBe(0);
    expect(it.off).toBeLessThan(0.2);
    expect(it.film.asked).toEqual([]);
  });

  it('start with whichever of them somebody starts', () => {
    const it = room();
    it.film.at = 60;
    it.film.press();
    it.pass(0.5);
    it.pair.started(it.works.state, it.side, it.films);
    it.pass(6);
    expect(it.works.state).toMatchObject({ on: true, down: true });
    expect(it.film.asked).toEqual([]);
    expect(it.film.at).toBeCloseTo(66.5, 0);
    expect(it.off).toBeLessThan(0.2);
  });

  it('stop with whichever of them somebody stops', async () => {
    const it = room();
    await it.plays();
    // YouTube has stopped it already by the time anybody hears of it.
    it.film.pause();
    it.film.asked = [];
    it.pair.stopped();
    it.pass(4);
    expect(it.works.state).toMatchObject({ on: false, down: true, speed: 0 });
    expect(it.film.asked).toEqual([]);
    // And on, from the film again. The needle is still in the groove.
    it.film.press();
    it.pair.started(it.works.state, it.side, it.films);
    it.pass(3);
    expect(it.lifted).toBe(0);
    expect(it.film.asked).toEqual([]);
    expect(it.works.state.on).toBe(true);
    expect(it.off).toBeLessThan(0.2);
  });

  it('listen to the hand on the record player, even while the needle hurries after the film', async () => {
    const it = room();
    await it.plays();
    it.film.at = 200;
    it.pass(0.4);
    it.mine({ do: 'play', at: 30 });
    it.pass(0.1);
    expect(it.film.plays).toBe(false);
    it.pass(6);
    expect(it.film.asked).toEqual(['pause', 'a 30.0']);
    expect(it.film.at).toBeGreaterThan(30);
    expect(it.film.at).toBeLessThan(37);
    expect(it.off).toBeLessThan(0.2);
  });

  it('are as fast as each other', async () => {
    const it = room();
    await it.plays();
    it.mine({ do: 'rpm', rpm: 45 });
    it.pass(3);
    expect(it.film.pace).toBe(1.35);
    expect(it.film.asked).toEqual([]);
    const { at } = it.film;
    it.pass(10);
    expect(it.film.at - at).toBeCloseTo(13.5, 1);
    expect(it.off).toBeLessThan(0.2);
    // A record that is made for 45 is just right at 45.
    const other = room([200], ['a'], 45);
    await other.plays();
    expect(other.film.pace).toBe(1);
  });

  it('stop when somebody holds the record, and go on from where it is let go', async () => {
    const it = room();
    await it.plays(100);
    it.mine({ do: 'hold' });
    it.pass(0.3);
    expect(it.film.plays).toBe(false);
    for (let i = 0; i < 20; i++) {
      it.mine({ do: 'turn', by: -0.1 });
      it.pass(0.05);
    }
    it.mine({ do: 'let go' });
    it.pass(2);
    expect(it.film.plays).toBe(true);
    // Two turns back are 3.6 seconds.
    expect(it.film.at).toBeLessThan(106);
    expect(it.off).toBeLessThan(0.2);
  });

  it('get along when there are several on one side', async () => {
    const it = room([30, 40]);
    await it.plays();
    it.pass(40);
    expect(it.film.asked).toEqual(['b 0.0']);
    expect(it.film.id).toBe('b');
    expect(it.off).toBeLessThan(0.2);
    // Somebody picks the first one again.
    it.mine({ do: 'play', at: 0 });
    it.pass(5);
    expect(it.film.asked).toEqual(['b 0.0', 'pause', 'a 0.0']);
  });

  it('meet again when nobody has looked for a while', async () => {
    const it = room();
    await it.plays();
    it.film.at += 90;
    it.pass(3, 1.2);
    expect(it.lifted).toBe(0);
    expect(it.off).toBeLessThan(1.3);
    expect(it.film.asked).toEqual([]);
  });
});
