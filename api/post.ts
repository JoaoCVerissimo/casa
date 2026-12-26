import { answer } from '../src/post/service.ts';
import { lineOf } from '../src/server/line.ts';
import { houseOf } from '../src/server/lock.ts';

/** The tube post, at `/api/post/`: notes that can be read once, and two devices that look for each other. */
const line = lineOf(process.env);
const house = houseOf(process.env);
export default { fetch: (request: Request): Promise<Response> => answer(request, line, house) };
