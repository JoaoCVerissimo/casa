import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The windows in the west, straight and off the walls. The same for the east. Lamps, straight and off the walls. */
const EVEN = [1, 0.88, 1, 0.88, 1.12, 0.95];

/** What everything in the gym is made of, and the light in it. */
export const { air, made } = materials('gym', plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
