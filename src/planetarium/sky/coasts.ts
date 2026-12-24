import coasts from './land.json';

type Point = [lon: number, lat: number];

/**
 * All the coasts, as places in degrees. Some of them go past the edge of the map, where 180 degrees east is the same as
 * 180 degrees west. They go on counting there, so nobody has to jump. Whoever draws them does it three times: here,
 * one map further to the left, and one further to the right.
 */
export const land: Point[][] = (coasts as number[][]).map((line) => {
  let [x, y] = [0, 0];
  let turn = 0;
  const points = Array.from({ length: line.length / 2 }, (_, i): Point => {
    const far = line[i * 2]!;
    x += far;
    y += line[i * 2 + 1]!;
    if (i && Math.abs(far) > 1800) turn -= Math.sign(far) * 360;
    return [x / 10 + turn, y / 10];
  });
  const [first, last] = [points[0]!, points.at(-1)!];
  // Antarctica goes all the way around. What is on its other side is the pole.
  if (Math.abs(last[0] - first[0]) > 180) points.push([last[0], Math.sign(last[1]) * 90], [first[0], Math.sign(last[1]) * 90]);
  return points;
});
/** By how much they have to be moved, for all of them to be on the map. */
export const TURNS = [-360, 0, 360] as const;
