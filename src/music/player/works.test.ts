import { describe, expect, it } from 'vitest';
import { cut, DISC, reachOf, REST, swingAt } from './groove.ts';
import { idle, still, wanted, Works, type State } from './works.ts';

const lp = () => cut([180, 200], 33);

/** A record player with a record on it, and some time to go by. */
function player(side = lp()) {
  const works = new Works();
  works.do({ do: 'side', side });
  const go = (seconds: number, each?: (s: State) => void) => {
    for (let t = 0; t < seconds; t += 0.004) {
      works.step(0.004);
      each?.(works.state);
    }
    return works.state;
  };
  const until = (done: (s: State) => boolean, most = 30) => {
    let t = 0;
    for (; !done(works.state); t += 0.004) {
      if (t > most) throw new Error(`Nothing after ${most} seconds: ${JSON.stringify(works.state)}`);
      works.step(0.004);
    }
    return t;
  };
  return { works, go, until, s: works.state };
}

describe('playing a record', () => {
  it('starts the motor, finds the first groove, and plays at the right speed', () => {
    const { works, go, until, s } = player();
    works.do({ do: 'play' });
    expect(until(({ down }) => down)).toBeLessThan(4);
    expect(s.at).toBeLessThan(0);
    expect(reachOf(s.swing)).toBeGreaterThan(DISC.first);
    go(3);
    expect(works.rate).toBeCloseTo(1, 4);
    const from = s.at;
    go(20);
    expect(s.at - from).toBeCloseTo(20, 2);
    expect(s.record * 60 / (100 / 3)).toBeGreaterThan(20);
  });

  it('does what the buttons and the slide say', () => {
    const { works, go } = player();
    works.do({ do: 'play' });
    go(5);
    works.do({ do: 'rpm', rpm: 45 });
    go(3);
    expect(works.rate).toBeCloseTo(1.35, 4);
    works.do({ do: 'pitch', pitch: -4 });
    go(2);
    expect(works.rate).toBeCloseTo(1.35 * 0.96, 4);
    works.do({ do: 'pitch', pitch: 50 });
    expect(works.state.pitch).toBe(8);
    expect(wanted({ rpm: 33, pitch: 8 })).toBeCloseTo((100 / 3 / 60) * 1.08, 9);
  });

  it('slows down with the needle in the groove, and goes on from there', () => {
    const { works, go, s } = player();
    works.do({ do: 'play', at: 60 });
    go(8);
    works.do({ do: 'stop' });
    const rates: number[] = [];
    go(3, () => rates.push(works.rate));
    // Down it goes, without a jump, and never backwards.
    rates.forEach((r, i) => i && expect(r).toBeLessThanOrEqual(rates[i - 1]! + 1e-9));
    expect(works.rate).toBe(0);
    expect(s.down).toBe(true);
    expect(idle(s)).toBe(true);
    const at = s.at;
    works.do({ do: 'play' });
    go(4);
    expect(s.at).toBeGreaterThan(at + 2);
    expect(s.at).toBeLessThan(at + 4);
  });

  it('goes home at the end, and switches itself off', () => {
    const { works, go, until, s } = player();
    works.do({ do: 'play', at: lp().end - 3 });
    until(({ down }) => down);
    let last = false;
    until((now) => {
      last ||= now.last;
      return idle(now);
    }, 40);
    expect(last).toBe(true);
    expect(s.on).toBe(false);
    expect(s.swing).toBe(REST);
    go(2);
    expect(idle(s)).toBe(true);
  });

  it('does not play anything without a record', () => {
    const works = new Works();
    works.do({ do: 'play' });
    works.do({ do: 'lower' });
    expect(works.state).toEqual(still());
  });

  it('waits with the needle up until the music is there', () => {
    const { works, go, until, s } = player();
    let here = false;
    works.ready = () => here;
    works.do({ do: 'play' });
    go(5);
    expect(s).toMatchObject({ waiting: true, down: false, lift: 1 });
    here = true;
    until(({ down }) => down, 2);
    expect(s.waiting).toBe(false);
  });
});

describe('a hand on it', () => {
  it('puts the needle down wherever it lets go of it', () => {
    const { works, go, until, s } = player();
    works.do({ do: 'start' });
    works.do({ do: 'carry', swing: swingAt(0.11) });
    go(1);
    expect(s.lift).toBe(1);
    works.do({ do: 'drop' });
    until(({ down }) => down, 3);
    expect(reachOf(s.swing)).toBeCloseTo(0.11, 4);
  });

  it('brings the arm home when it lets go of it next to the record', () => {
    const { works, go, s } = player();
    works.do({ do: 'carry', swing: swingAt(0.158) });
    works.do({ do: 'drop' });
    go(3);
    expect(s).toMatchObject({ swing: REST, down: false, carried: false });
  });

  it('holds the record while the platter goes on underneath', () => {
    const { works, go, s } = player();
    works.do({ do: 'play', at: 30 });
    go(6);
    works.do({ do: 'hold' });
    go(1);
    const { record, platter, at } = { ...s };
    go(2);
    expect(s.record).toBeCloseTo(record, 4);
    expect(s.platter - platter).toBeCloseTo((2 * 100) / 3 / 60, 2);
    // Turned back by hand, the music goes backwards.
    works.do({ do: 'turn', by: -0.5 });
    go(0.5);
    expect(s.at - at).toBeCloseTo(-0.9, 2);
    works.do({ do: 'let go' });
    go(2);
    expect(works.rate).toBeCloseTo(1, 3);
  });

  it('cannot leave the arm in the air', () => {
    const { works, go, s } = player();
    works.do({ do: 'play', at: 100 });
    go(1);
    works.do({ do: 'home' });
    works.do({ do: 'stop' });
    go(8);
    expect(idle(s)).toBe(true);
    expect(s.swing).toBe(REST);
  });
});
