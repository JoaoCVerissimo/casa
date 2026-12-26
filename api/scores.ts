import { answer } from '../src/games/scores/service.ts';
import { lineOf } from '../src/server/line.ts';

/** The lists of the best in the games room, at `/api/scores/`. */
const line = lineOf(process.env);
export default { fetch: (request: Request): Promise<Response> => answer(request, line) };
