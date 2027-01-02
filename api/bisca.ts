import { answer } from '../src/backroom/bisca/service.ts';
import { lineOf } from '../src/server/line.ts';

/** Shuffles, deals, and plays for the house at the table for Bisca. Vercel starts it when somebody asks for `/api/bisca/`, see "What needs a server" in the README. */
const line = lineOf(process.env);
export default { fetch: (request: Request): Promise<Response> => answer(request, line) };
