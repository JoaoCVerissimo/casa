import type { Response } from '@playwright/test';

/**
 * Somebody who asks for a lot in a short time looks like an attack. Then Vercel wants proof that there is a person, and a
 * test has none. That is not the fault of whatever it was about to try, so it should not say that this is broken.
 */
export function letIn(answer: Response | null): void {
  if (answer?.headers()['x-vercel-mitigated']) throw new Error('Vercel has taken these visits for an attack, and keeps this computer out for a while');
}
