import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The windows in the west, straight and off the walls. The bowls, straight. The lamps, the television, and the bowls off the walls. */
const EVEN = [1, 0.88, 1.2, 1, 0.85, 1.1];

/** What everything in the study is made of, and the light in it. */
export const { air, made } = materials(plan, OPENINGS, EVEN);

export type Probe = keyof typeof measured.probes;
export const probe = (name: Probe): number[][] => probeOf(measured, EVEN, name);
