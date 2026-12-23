import { materials } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OCULUS, plan } from './plan';

/** Sky, straight and off the walls. Lamps, straight. The desk, the television, and lamps off the walls. */
const EVEN = [1, 0.92, 1.4, 1, 0.85, 1.25];

/** What everything in the library is made of, and the light in it. */
export const { air, made } = materials('library', plan, {
  outside: `length(q - vec2(${OCULUS.x.toFixed(3)}, ${OCULUS.z.toFixed(3)})) - ${OCULUS.r.toFixed(3)}`,
  area: Math.PI * OCULUS.r ** 2,
}, EVEN);

export const probe = (name: keyof typeof measured.probes): number[][] => probeOf(measured, EVEN, name);
