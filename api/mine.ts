import { answer } from '../src/mine/service.ts';
import { lineOf } from '../src/server/line.ts';
import { houseOf } from '../src/server/lock.ts';

/** What whoever lives here takes along to their other devices, at `/api/mine/`. It is locked before it gets there. */
const line = lineOf(process.env);
const house = houseOf(process.env);
export default { fetch: (request: Request): Promise<Response> => answer(request, line, house) };
