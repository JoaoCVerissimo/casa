import type { Desk, Hand } from '../desk';
import { choice, fill, h } from '../../casa/dom';
import { keep } from '../../casa/keep';
import type { DrawerNews } from '../things/drawer';
import { codes } from './drawer/codes';
import { compare } from './drawer/compare';
import { json } from './drawer/json';
import type { Part } from './drawer/paper';
import { prints } from './drawer/prints';
import { stamps } from './drawer/stamps';

/** What is in which drawer, from the top to the bottom. */
const PARTS = { json, compare, codes, prints, stamps };
type Name = keyof typeof PARTS;
const NAMES: readonly (readonly [Name, string])[] = [['json', 'JSON'], ['compare', 'Compare'], ['codes', 'Base64 and addresses'], ['prints', 'Fingerprints'], ['stamps', 'Unix time']];

export function mount({ body, tell }: Desk<DrawerNews>): Hand {
  // Only which drawer is open. What somebody puts into it is nobody's business, and is gone with the page.
  const my = keep('drawer', { open: 'json' as Name });
  if (!(my.open in PARTS)) my.open = 'json';
  const made = new Map<Name, Part>();
  const inside = h('div');
  const part = () => {
    let it = made.get(my.open);
    if (!it) made.set(my.open, (it = PARTS[my.open]()));
    return it;
  };
  const open = () => {
    // What was in the others stays there.
    inside.replaceChildren(part().el);
    tell({ open: NAMES.findIndex(([name]) => name === my.open) });
  };
  const which = choice<Name>('Which drawer', NAMES, my.open, (v) => {
    my.open = v;
    open();
  });
  which.el.classList.add('drawers');
  fill(body, which.el, inside);
  open();
  return { take: (files) => part().take?.(files) };
}
