import type { Page } from '@playwright/test';
import { Quaternion, Vector3 } from 'three';
import type { Pose } from '../../src/casa/pose';
import { seenAt } from '../../src/games/fit';
import { CHESS } from '../../src/games/plan';

/** Where something on a table is in the window, for whoever stands in front of it. */
export async function points(page: Page, id: string, room = 'games'): Promise<(x: number, y: number, z: number) => { x: number; y: number }> {
  const { at, turn, lens, shift, width, height } = await page.evaluate((id) => {
    const { at, turn, lens, shift } = (window.casa['things'].get(id) as unknown as { pose(w: number, h: number): Pose }).pose(innerWidth, innerHeight);
    return { at: at.toArray(), turn: turn.toArray(), lens, shift, width: innerWidth, height: innerHeight };
  }, `${room}/${id}`);
  const pose: Pose = { at: new Vector3(...at), turn: new Quaternion(...turn), lens, shift, exposure: 1 };
  return (x, y, z) => {
    const [a, b] = seenAt(pose, new Vector3(x, y, z), width, height);
    return { x: a, y: b };
  };
}

/** Where the middle of a square is on the chessboard, by its name. Whoever plays black sees all of it from the other side. */
export async function squares(page: Page, side: 1 | -1 = 1): Promise<(name: string) => { x: number; y: number }> {
  const at = await points(page, 'chess');
  return (name) => at(CHESS.x + (name.charCodeAt(0) - 100.5) * CHESS.square * side, CHESS.top, CHESS.z - (Number(name[1]) - 4.5) * CHESS.square * side);
}
