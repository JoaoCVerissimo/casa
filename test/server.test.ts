import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { afterAll, beforeAll, expect, it } from 'vitest';

/*
 * Vercel does not run what is in `api/` as it stands here. It makes JavaScript of each file, with the settings in
 * `tsconfig.json`, and starts that. This does the same (`packages/node/src/typescript.ts` in vercel/vercel), because
 * whatever goes wrong there would otherwise only show once it is online.
 */
const root = resolve(import.meta.dirname, '..');
const doors = readdirSync(join(root, 'api'));
let out = '';

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'casa-api-'));
  const { config } = ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile);
  const settings = { ...config, files: [], include: [], compilerOptions: { ...config.compilerOptions, noEmit: false } };
  const { options } = ts.parseJsonConfigFileContent(settings, ts.sys, root);
  const done = new Set<string>();
  const make = (file: string) => {
    if (done.has(file)) return;
    done.add(file);
    const code = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file, compilerOptions: options }).outputText;
    const to = join(out, relative(root, file)).replace(/\.ts$/, '.js');
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, code);
    for (const { fileName } of ts.preProcessFile(code).importedFiles) {
      if (fileName.startsWith('.')) make(resolve(dirname(file), fileName.replace(/\.js$/, '.ts')));
    }
  };
  for (const file of doors) make(join(root, 'api', file));
  writeFileSync(join(out, 'package.json'), '{ "type": "module" }');
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

it.each(doors)('%s answers when it runs the way it does at Vercel', (file) => {
  const ask = `
    const { default: door } = await import('./api/${file.replace(/\.ts$/, '.js')}');
    const it = await door.fetch(new Request('https://casa.test/api/', { method: 'POST', body: '{}' }));
    console.log(it.status, await it.text());`;
  // Nothing from here goes along, so there is no database either.
  const said = execFileSync(process.execPath, ['--input-type=module', '-e', ask], { cwd: out, env: {}, encoding: 'utf8' });
  expect(said.trim()).toBe('200 {"why":"closed"}');
});
