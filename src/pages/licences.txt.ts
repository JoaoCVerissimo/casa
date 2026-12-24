import type { APIRoute } from 'astro';
import { licencePage } from '../lib/licences';

export const GET: APIRoute = () => new Response(licencePage(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
