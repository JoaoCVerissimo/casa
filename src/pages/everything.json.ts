import type { APIRoute } from 'astro';
import { EVERYTHING } from '../casa/everything';

/** What the search looks through. */
export const GET: APIRoute = () => Response.json(EVERYTHING);
