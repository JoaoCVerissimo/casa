import type { Desk, Hand } from '../../casa/desk';

export function mount({ body }: Desk<never>): Hand {
  body.append('…');
  return {};
}
