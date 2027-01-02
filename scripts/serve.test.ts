import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { connect, createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** The real one, in a process of its own, because that is what came to an end. */
let server: ChildProcess;
let port = 0;
/** One line, the way a browser would send it, and the first line of the answer. `fetch` tidies up an address before it asks. */
async function ask(address: string, how = 'GET'): Promise<string> {
  const line = connect(port, '127.0.0.1');
  line.end(`${how} ${address} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`);
  let said = '';
  for await (const part of line) said += String(part);
  return said.split('\r\n')[0]!;
}

beforeEach(async () => {
  const free = createServer().listen(0, '127.0.0.1');
  await once(free, 'listening');
  ({ port } = free.address() as AddressInfo);
  free.close();
  await once(free, 'close');
  // Nothing that gets asked for in here is in that folder. So this needs no `dist`.
  server = spawn(process.execPath, [fileURLToPath(new URL('serve.ts', import.meta.url)), String(port), tmpdir()], { stdio: ['ignore', 'pipe', 'ignore'] });
  await once(server.stdout!, 'data');
  // The computer may be busy with something else.
}, 30_000);
afterEach(() => void server.kill());

describe('the server at home', () => {
  it('goes on when somebody hangs up halfway', async () => {
    const line = connect(port, '127.0.0.1');
    await once(line, 'connect');
    line.write('POST /api/table/ HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\n\r\n{"do":');
    await new Promise((done) => setTimeout(done, 100));
    line.destroy();
    await new Promise((done) => setTimeout(done, 300));
    expect(server.exitCode).toBe(null);
    expect(await ask('/api/table/')).toMatch(/^HTTP\/1\.1 \d/);
  });

  it('says so when something goes wrong behind a door, and goes on', async () => {
    // No browser sends one of these, and what is behind the door can't be told about it.
    expect(await ask('/api/table/', 'TRACE')).toBe('HTTP/1.1 500 Internal Server Error');
    expect(await ask('/nobody.txt')).toBe('HTTP/1.1 404 Not Found');
  });

  it('says so when it cannot read an address, and goes on', async () => {
    expect(await ask('/%')).toBe('HTTP/1.1 400 Bad Request');
    expect(await ask('//')).toBe('HTTP/1.1 400 Bad Request');
    expect(await ask('/nobody.txt')).toBe('HTTP/1.1 404 Not Found');
  });
});
