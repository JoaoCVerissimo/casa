import type { APIRoute } from 'astro';
import { icon } from '../lib/icon';

/** For the home screen of a phone, which cuts the corners itself, so there is wood right into them. */
export const GET: APIRoute = async () => new Response(new Uint8Array(await icon(180, '#3b2415')), { headers: { 'Content-Type': 'image/png' } });
