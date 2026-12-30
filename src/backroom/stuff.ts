import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The lamp over the table, straight and off the walls. The same for the ones on the walls, and for the bar. */
const EVEN = [1.05, 0.9, 1.1, 0.9, 1, 0.9];

/** What everything in the back room is made of, and the light in it. */
export const { air, made } = materials(plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
