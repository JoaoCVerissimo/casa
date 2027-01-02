/**
 * Hands out the finished site the way the real server does: with the headers and the redirects from `vercel.json`, packed, and in pieces
 * for whoever only wants a piece. So whatever would go wrong because of one of those goes wrong here first. The tests
 * use it, and so does `pnpm preview`. What needs a server is in here as well, and remembers everything until it stops.
 *
 * node scripts/serve.ts [port] [folder]
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { opens } from './doors.ts';

const [port = '4321', folder = fileURLToPath(new URL('../dist', import.meta.url))] = process.argv.slice(2);
const KINDS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/vnd.microsoft.icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.epub': 'application/epub+zip', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.opus': 'audio/ogg', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.wav': 'audio/wav',
  '.bin': 'application/octet-stream', '.gz': 'application/gzip',
};

interface Written {
  trailingSlash: boolean;
  redirects: { source: string; destination: string; permanent: boolean }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
}
const written = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as Written;
const rules = written.headers.map(({ source, headers }) => ({ fits: new RegExp(`^${source}$`), headers: Object.fromEntries(headers.map(({ key, value }) => [key.toLowerCase(), value])) }));

/** Where things have moved to. */
const moved = new Map(written.redirects.map((it) => [it.source, it]));

const packed = new Map<string, { of: number; data: Buffer }>();
/** What is written in letters gets packed once, and kept until there is a new one. */
function read(file: string, letters: boolean): Buffer {
  const of = statSync(file).mtimeMs;
  const before = packed.get(file);
  if (before?.of === of) return before.data;
  const raw = readFileSync(file);
  const data = letters ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : raw;
  packed.set(file, { of, data });
  return data;
}

/** What somebody asks for, or nothing if it can't be read, like `/%`. */
function asked(url = '/'): { pathname: string; search: string; path: string } | null {
  try {
    const { pathname, search } = new URL(url, 'http://localhost');
    return { pathname, search, path: normalize(decodeURIComponent(pathname)) };
  } catch {
    return null;
  }
}

createServer((ask, answer) => {
  if (opens(ask, answer)) return;
  const what = asked(ask.url);
  if (!what) return void answer.writeHead(400, { 'content-type': 'text/plain' }).end('Nobody can read this address.');
  const { pathname, search, path } = what;
  const headers: Record<string, string | number> = { 'cache-control': 'public, max-age=0, must-revalidate', 'access-control-allow-origin': '*', 'accept-ranges': 'bytes' };
  for (const rule of rules) if (rule.fits.test(path)) Object.assign(headers, rule.headers);

  // Whatever has no dot in it is a page, and those end with a slash, even if there is no such page.
  if (written.trailingSlash && /^\/(?:[^/]+\/)*[^/.]+$/.test(path)) return void answer.writeHead(308, { location: `${pathname}/${search}` }).end();
  const left = moved.get(path);
  if (left) return void answer.writeHead(left.permanent ? 308 : 307, { location: left.destination + search }).end();

  let status = 200;
  let file = join(folder, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    status = 404;
    file = join(folder, '404.html');
    if (!existsSync(file)) return void answer.writeHead(404, { 'content-type': 'text/plain' }).end('There is nothing here.');
  }

  const kind = KINDS[extname(file)];
  // A browser does not start a script that calls itself something else, so this should not go by unnoticed.
  if (!kind) return void answer.writeHead(500, { 'content-type': 'text/plain' }).end(`I do not know what a ${extname(file)} is. See scripts/serve.ts.`);
  const letters = /^text|json|svg/.test(kind);
  const data = read(file, letters);
  headers['content-type'] = kind;
  if (letters) headers['content-encoding'] = 'br';
  const body = (part: Buffer) => void answer.writeHead(status, { ...headers, 'content-length': part.length }).end(ask.method === 'HEAD' ? undefined : part);

  const [, from, to] = (!letters && /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? '')) || [];
  if (from === undefined) return body(data);
  const [a, b] = [Number(from), Math.min(data.length - 1, to ? Number(to) : Infinity)];
  if (a > b) return void answer.writeHead(416, { 'content-range': `bytes */${data.length}` }).end();
  status = 206;
  headers['content-range'] = `bytes ${a}-${b}/${data.length}`;
  body(data.subarray(a, b + 1));
}).listen(Number(port), '127.0.0.1', () => console.log(`http://localhost:${port}`));
