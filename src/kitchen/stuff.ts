import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The windows in the west, the lamps over the table, and the fire: each of them straight, and off the walls. */
const EVEN = [1, 0.9, 1, 0.95, 1, 0.8];

/** What everything in the kitchen is made of, and the light in it. */
export const { air, made } = materials(plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
