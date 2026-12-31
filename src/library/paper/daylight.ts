import { sunOver } from '../../lib/sun';
import { moment, there } from '../../lib/zones';

const RAD = Math.PI / 180;
/** Where its upper edge touches the horizon. The air lifts it by half a degree. */
const EDGE = -0.833 * RAD;
/** When it comes up and goes down in Lisbon, on the day of that moment. Good to about a minute, and there it does both every day. */
export function daylight(now: number): { up: number; down: number } {
  const { day } = there('Europe/Lisbon', now);
  const [from, noon, to] = [0, 750, 1440].map((minutes) => moment('Europe/Lisbon', day, minutes)) as [number, number, number];
  const between = (dark: number, light: number): number => {
    for (let i = 0; i < 24; i++) {
      const half = (dark + light) / 2;
      if (sunOver(new Date(half)).height > EDGE) light = half;
      else dark = half;
    }
    return light;
  };
  return { up: between(from, noon), down: between(to, noon) };
}
