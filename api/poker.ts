import { answer } from '../src/backroom/poker/service.ts';
import { lineOf } from '../src/server/line.ts';

/** Shuffles and deals in the back room. Vercel starts it when somebody asks for `/api/poker/`, see "What needs a server" in the README. */
const line = lineOf(process.env);
export default { fetch: (request: Request): Promise<Response> => answer(request, line) };
