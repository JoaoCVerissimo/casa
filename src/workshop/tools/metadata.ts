import type { Desk } from '../desk';

export function mount({ body }: Desk<never>): void {
  body.textContent = 'Not yet.';
}
