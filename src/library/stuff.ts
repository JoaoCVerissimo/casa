import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** Sky, straight and off the walls. Lamps, straight. The desk, the television, and lamps off the walls. */
const EVEN = [1, 0.92, 1.4, 1, 0.85, 1.25];

/** What everything in the library is made of, and the light in it. */
export const { air, made } = materials('library', plan, OPENINGS, EVEN);

export const probe = (name: keyof typeof measured.probes): number[][] => probeOf(measured, EVEN, name);
