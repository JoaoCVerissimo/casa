import type { Answers, Ways } from './kit';
import { everybody } from './market';
import { space, NIGHT } from './space';

/** Everybody the house asks for anything by itself. */
export const world: Answers = { ...everybody, ...space() };

/** What it takes to visit a page: who answers, and the night that those answers are about, if there are any launches on it. */
export const ways = (id: string): Ways => ({ answers: world, ...(/^(planetarium|paper)/.test(id) && { at: NIGHT }) });
