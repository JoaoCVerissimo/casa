import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The grey sky in the window, the lamps, and the fire, each of them straight and off the walls. */
const EVEN = [0.95, 0.82, 0.98, 0.8, 1, 0.8];

/** What everything in the reading room is made of, and the light in it. */
export const { air, made } = materials(plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
