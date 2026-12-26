import { h } from '../../casa/dom';
import type { Stage } from '../../casa/stage';
import { on, type DayId } from './calendar';
import type { Party } from './party';

/** What belongs to each day. The compiler complains about a day that has nothing. */
export const SETS: Record<DayId, () => Promise<{ set(party: Party): void }>> = {
  christmas: () => import('./christmas'),
  'new-year': () => import('./new-year'),
  easter: () => import('./easter'),
  carnations: () => import('./carnations'),
  cake: () => import('./cake'),
  saints: () => import('./saints'),
  pumpkins: () => import('./pumpkins'),
  chestnuts: () => import('./chestnuts'),
};

/**
 * Decorates the library for a day, if it is one. On all the others, nothing gets sent for. Whoever stays past midnight
 * sees the next one when they come back.
 */
export async function celebrate(stage: Stage, at: number, narrow: boolean, small: boolean, hall: HTMLElement): Promise<Party | null> {
  const today = on(at);
  if (!today.length) return null;
  try {
    const [{ Party }, ...sets] = await Promise.all([import('./party'), ...today.map(({ id }) => SETS[id]())]);
    const party = new Party(stage, narrow, small);
    for (const { set } of sets) set(party);
    stage.scene.add(party.group);
    hall.append(h('p', { class: 'aside today' }, today.map((it) => it.says).join(' ')));
    return party;
  } catch {
    // Nobody should have to do without the library because a wreath got lost on the way.
    return null;
  }
}
