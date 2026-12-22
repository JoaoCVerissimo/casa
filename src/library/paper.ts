import { cardboard, type Even } from '../casa/material';
import { probeOf } from '../casa/shell';
import measured from './light.json';
import { OCULUS, plan } from './plan';

const EVEN: Even = [0.72, 2.3, 0.9, 0.85];

/** The card everything in the library is made of, and the light in it. */
export const { air, paper } = cardboard('library', plan, {
  outside: `length(q - vec2(${OCULUS.x.toFixed(3)}, ${OCULUS.z.toFixed(3)})) - ${OCULUS.r.toFixed(3)}`,
  area: Math.PI * OCULUS.r ** 2,
}, EVEN);

export const probe = (name: keyof typeof measured.probes): number[][] => probeOf(measured, EVEN, name);
