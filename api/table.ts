import { answer } from '../src/games/together/service.ts';
import { lineOf } from '../src/server/line.ts';

/** Where two people play with each other. Vercel starts it when somebody asks for `/api/table/`, see "What needs a server" in the README. */
const line = lineOf(process.env);
export default { fetch: (request: Request): Promise<Response> => answer(request, line) };
