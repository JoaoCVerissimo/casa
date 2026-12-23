import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** Sky, straight and off the walls. Lamps, straight. The projector's screen, and lamps off the walls. */
const EVEN = [1, 0.9, 1.2, 1, 1.15, 1];

/** What everything in the workshop is made of, and the light in it. */
export const { air, made } = materials('workshop', plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
