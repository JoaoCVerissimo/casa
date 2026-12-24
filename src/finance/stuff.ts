import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The windows in the east, straight and off the walls. The same for the globes, and for the small lamps on the desks and over the board. */
const EVEN = [1, 0.88, 1.1, 0.95, 1.1, 0.95];

/** What everything in the finance room is made of, and the light in it. */
export const { air, made } = materials(plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
