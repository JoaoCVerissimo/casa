import { answer } from '../src/backroom/sueca/service.ts';
import { lineOf } from '../src/server/line.ts';

/** Shuffles, deals, and plays for the house at the table for Sueca. Vercel starts it when somebody asks for `/api/sueca/`, see "What needs a server" in the README. */
const line = lineOf(process.env);
export default { fetch: (request: Request): Promise<Response> => answer(request, line) };
