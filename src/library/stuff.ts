import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OPENINGS, plan } from './plan';

/** The sky, straight and off the walls. The same for the lamps up there, and for the ones on the table. */
const EVEN = [1, 0.92, 1.4, 1.25, 1, 1];

/** What everything in the library is made of, and the light in it. */
export const { air, made } = materials(plan, OPENINGS, EVEN);

export const probe = (name: keyof typeof measured.probes): number[][] => probeOf(measured, EVEN, name);
