import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The dome, the lamps on the columns straight and off the walls, the one over the paper, the ones over the rockets, and the sun on the table. */
const EVEN = [0.8, 1.05, 0.9, 1.05, 1.05, 1.1];

/** What everything in the planetarium is made of, and the light in it. */
export const { air, made } = materials(plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
