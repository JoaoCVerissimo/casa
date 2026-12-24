import type { APIRoute } from 'astro';
import { ico, icon } from '../lib/icon';

export const GET: APIRoute = async () => {
  const pictures = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await icon(size) })));
  return new Response(new Uint8Array(ico(pictures)), { headers: { 'Content-Type': 'image/x-icon' } });
};
