/**
 * A real piano on a wire, over MIDI. The browser asks before it lets us near it, so that only happens when somebody
 * presses the key for it. Safari cannot do this at all.
 */
import { hub } from './hub';

export type News = { key: number; strength: number } | { foot: boolean };
/** What the three numbers mean that come through the wire. Everything else, such as the clock, is not for us. */
export function understood(data: ArrayLike<number>): News | null {
  const [what = 0, a = 0, b = 0] = [data[0], data[1], data[2]];
  const sort = what & 0xf0;
  if (sort === 0x90 || sort === 0x80) return a < 21 || a > 108 ? null : { key: a, strength: sort === 0x90 ? b / 127 : 0 };
  // 64 is the pedal on the right, and from the middle on it counts as down.
  return sort === 0xb0 && a === 64 ? { foot: b >= 64 } : null;
}

export const wired = (): boolean => 'requestMIDIAccess' in navigator;

/** Listens to every piano there is, also to those that somebody plugs in later. Gives back how to stop. */
export async function connect(own: () => boolean, foot: (down: boolean) => void, tell: (names: string[]) => void): Promise<() => void> {
  const access = await navigator.requestMIDIAccess();
  const look = () => {
    const there = [...access.inputs.values()].filter((it) => it.state === 'connected');
    for (const input of there) input.onmidimessage = ({ data, timeStamp }) => {
      const it = data && understood(data);
      if (!it) return;
      if ('foot' in it) foot(it.foot);
      else if (it.strength) hub.press(it.key, it.strength, own() ? 'wire' : 'hand', timeStamp || performance.now());
      else hub.release(it.key);
    };
    tell(there.map((it) => it.name ?? 'A piano'));
  };
  access.onstatechange = look;
  look();
  return () => {
    access.onstatechange = null;
    for (const input of access.inputs.values()) {
      input.onmidimessage = null;
      void input.close();
    }
  };
}
