import type { APIRoute, GetStaticPaths } from 'astro';
import { icon, shaped } from '../../lib/icon';
import { SIZES } from '../../pocket/shown';

/** The icons of the app: `door-…` the way it is in a tab, and `shaped-…` for phones that cut it themselves. */
export const getStaticPaths: GetStaticPaths = () => SIZES.flatMap((size) => [{ params: { icon: `door-${size}` }, props: { size, draw: icon } }, { params: { icon: `shaped-${size}` }, props: { size, draw: shaped } }]);

export const GET: APIRoute<{ size: number; draw(size: number): Promise<Buffer> }> = async ({ props: { size, draw } }) =>
  new Response(new Uint8Array(await draw(size)), { headers: { 'Content-Type': 'image/png' } });
