import { answer } from '../src/games/together/service.ts';
import { upstash } from '../src/games/together/store.ts';

/**
 * The only thing in this house that needs a server: the tables where two people play with each other. Vercel starts it
 * when somebody asks for `/api/table/`. The two names below come along with the database, once there is one, see "Playing
 * together" in the README. Until then, the sheet next to the board says that this does not work at the moment.
 */
const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env;
const store = url && token ? upstash(url, token) : null;

export default { fetch: (request: Request): Promise<Response> => answer(request, store) };
