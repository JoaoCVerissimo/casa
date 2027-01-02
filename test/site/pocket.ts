import type { Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { neighbours } from '../../src/data/neighbours';
import { expect, land, PATIENT, test as plain, type Answers } from './kit';
import { world } from './world';

/**
 * A copy of the house that belongs to one test, with a server of its own. So a test can cut the line to it, and even
 * rebuild it. A browser that only pretends to be offline still lets some of them through.
 */
export class Copy {
  private server: ChildProcess | null = null;
  readonly folder = join(mkdtempSync(join(tmpdir(), 'casa-')), 'dist');
  constructor(readonly port: number) {
    cpSync(fileURLToPath(new URL('../../dist', import.meta.url)), this.folder, { recursive: true });
  }
  get address(): string {
    return `http://127.0.0.1:${this.port}`;
  }
  async connect(): Promise<void> {
    if (this.server) return;
    const it = spawn(process.execPath, [fileURLToPath(new URL('../../scripts/serve.ts', import.meta.url)), String(this.port), this.folder], { stdio: ['ignore', 'pipe', 'inherit'] });
    this.server = it;
    await new Promise<void>((done, fail) => {
      it.stdout!.once('data', () => done());
      it.once('exit', () => fail(new Error('The server did not start.')));
    });
  }
  /** From now on, nobody answers. */
  async cut(): Promise<void> {
    const it = this.server;
    this.server = null;
    if (!it) return;
    const over = new Promise((done) => it.once('exit', done));
    // Whoever has been told to hold still does not hear anything softer.
    it.kill('SIGKILL');
    await over;
  }
  /** Somebody still picks up, but never says a word. That is what a very bad connection is like. */
  hold(): void {
    this.server!.kill('SIGSTOP');
  }
  /** Puts something else into a file. */
  change(file: string, from: string, to: string): void {
    const text = readFileSync(join(this.folder, file), 'utf8');
    if (!text.includes(from)) throw new Error(`There is no “${from}” in ${file}.`);
    writeFileSync(join(this.folder, file), text.replaceAll(from, to));
  }
  /** Builds the house once more, with other words in it. */
  rebuild(file: string, from: string, to: string): void {
    this.change(file, from, to);
    const { version } = JSON.parse(readFileSync(join(this.folder, 'pocket.json'), 'utf8')) as { version: string };
    for (const list of ['pocket.json', 'sw.js']) this.change(list, version, 'the-next-one');
  }
  async close(): Promise<void> {
    await this.cut();
    rmSync(join(this.folder, '..'), { recursive: true });
  }
}
const free = () => new Promise<number>((done) => {
  const it = createServer().listen(0, '127.0.0.1', () => {
    const { port } = it.address() as { port: number };
    it.close(() => done(port));
  });
});

export const test = plain.extend<{ copy: Copy }>({
  copy: async ({}, use) => {
    const it = new Copy(await free());
    await it.connect();
    await use(it);
    await it.close();
  },
  // `visit` and everything else goes there.
  baseURL: async ({ copy }, use) => use(copy.address),
  // Once there is a keeper, Safari on Linux no longer asks the test whether it may go somewhere, and a round on GitHub has
  // really talked to Binance. So there, the way to everybody else leads to a door that nobody opens.
  proxy: async ({ browserName }, use) => use(browserName === 'webkit' ? { server: 'http://127.0.0.1:9', bypass: '127.0.0.1' } : undefined),
});

/** Without the internet, none of the neighbours answers either. */
export const nobody: Answers = Object.fromEntries([...Object.keys(world), ...neighbours.flatMap((it) => it.answers ?? []).map((at) => new URL(at).host)].map((host) => [host, () => null]));
/** What browsers say when there is nobody at the other end. Here that is the idea. */
export const QUIET = /ERR_CONNECTION_REFUSED|ERR_FAILED|Failed to load resource|Failed to fetch|Could not connect|access control checks|Fetch API cannot load|CORS request did not succeed|Module source URI is not allowed|Loading failed for the|NetworkError|Load failed|An unknown error occurred when fetching the script|A ServiceWorker intercepted the request and encountered an unexpected error/;

export const sheet = (page: Page) => page.locator('[data-key] .sheet');
/** Takes the key, and waits until the whole house has come along. */
export async function takes(page: Page): Promise<void> {
  await land(page, 'key');
  await sheet(page).getByRole('button', { name: 'Take it' }).click();
  await expect(sheet(page)).toContainText('You have the key.', { timeout: 60_000 * PATIENT });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { message: 'the keeper should be at work' }).toBe(true);
}
