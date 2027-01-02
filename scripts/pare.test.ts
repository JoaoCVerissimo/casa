import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lacking, pare, pared, wishes } from './pare';

const three = readFileSync(new URL('../node_modules/three/build/three.module.js', import.meta.url), 'utf8');
const house = pare(three);
/** Every text that is still in there, by its name. */
const texts = new Map([.../^const ShaderChunk = \{\n([^}]*)\n\};$/m.exec(house.code)![1]!.matchAll(/^\t(\w+): ([\w$]+)/gm)].map(([, name, held]) => [name!, new RegExp(`^(?:var|const) ${held!.replaceAll('$', '\\$')} = (".*");$`, 'm').exec(house.code)?.[1]]));

describe('three.js without the shader texts that nobody needs', () => {
  it('still has every text that it asks for somewhere, and that those ask for', () => {
    const asked = [...house.code.matchAll(/#include +<([\w./]+)>/g)].map(([, name]) => name!);
    expect(asked.length).toBeGreaterThan(50);
    expect(asked.filter((name) => !texts.get(name))).toEqual([]);
    expect([...texts].filter(([, text]) => !text)).toEqual([]);
  });

  it('can still draw what it draws by itself: things without a material, shadows, and what is behind a scene', () => {
    for (const name of ['meshbasic', 'depth', 'distance', 'background', 'backgroundCube']) expect([texts.has(`${name}_vert`), texts.has(`${name}_frag`)], name).toEqual([true, true]);
    for (const name of ['MeshBasicMaterial', 'LineBasicMaterial', 'MeshDepthMaterial', 'MeshDistanceMaterial']) expect(house.materials, name).not.toContain(name);
    // Many copies of one thing, a bone in it, and the colours of a screen.
    for (const name of ['batching_vertex', 'color_vertex', 'skinning_vertex', 'project_vertex', 'tonemapping_pars_fragment', 'colorspace_pars_fragment', 'colorspace_fragment']) expect(texts.has(name), name).toBe(true);
  });

  it('is a good deal smaller, and nothing else has changed', () => {
    expect(three.length - house.code.length).toBeGreaterThan(100_000);
    const bare = (code: string) => code.split('\n').filter((line) => line.trim());
    const now = new Set(bare(house.code));
    const lost = bare(three).filter((line) => !now.has(line));
    expect(lost.filter((line) => !/^(?:var|const) [\w$]+ = ".*";$|^\t\w+: [\w$]+,?$/.test(line))).toEqual([]);
    expect(lost).toHaveLength(house.gone.size * 2);
  });

  it('complains when three.js is not what it was', () => {
    expect(() => pare(three.replace('const ShaderChunk = {', 'const Texts = {'))).toThrow(/has changed/);
    expect(() => pare(three.replace('const shaderIDs = {', 'const ids = {'))).toThrow(/has changed/);
    expect(() => pare(house.code)).toThrow(/has changed/);
  });
});

describe('a room that wants a shader text which is not there', () => {
  const file = (code: string, exports: string[] = [], id = '/home/casa/src/gym/gym.ts') => ({ id, wants: wishes(code), exports });
  const CORE = '/home/casa/node_modules/three/build/three.core.js';

  it('is told so when the house gets built, and by name', () => {
    expect(lacking(house, [file('const a = `\n#include <fog_fragment>\n#include <lights_pars_begin>`;')])).toEqual([expect.stringMatching(/^src\/gym\/gym\.ts asks three\.js for the shader text "lights_pars_begin"/)]);
    expect(lacking(house, [file('THREE.ShaderChunk.lights_pars_begin'), file("ShaderChunk['bsdfs']"), file('THREE.ShaderLib.standard.vertexShader'), file('`#include <${name}>`')])).toHaveLength(4);
    expect(lacking(house, [file('#include <colorspace_fragment>'), file('ShaderChunk.colorspace_pars_fragment += SCREEN'), file('THREE.ShaderLib.basic')])).toEqual([]);
  });

  it('also when it only uses a material of three.js', () => {
    expect(lacking(house, [file('', ['Mesh', 'MeshStandardMaterial', 'PointsMaterial'], CORE)])).toEqual([expect.stringMatching(/^Somebody uses MeshStandardMaterial/), expect.stringMatching(/^Somebody uses PointsMaterial/)]);
    expect(lacking(house, [file('', ['Mesh', 'MeshBasicMaterial', 'ShaderMaterial', 'RawShaderMaterial', 'MeshDepthMaterial'], CORE)])).toEqual([]);
  });

  it('stops the build', () => {
    const plugin = pared();
    const id = '/home/casa/src/gym/gym.ts';
    plugin.transform('#include <bsdfs>', id);
    const bundle = { 'shell.js': { modules: { [CORE]: { renderedExports: ['Mesh'] }, [id]: { renderedExports: [] } } } };
    expect(() => plugin.generateBundle(null, bundle)).toThrow(/has moved/);
    plugin.transform(three, CORE.replace('core', 'module'));
    expect(() => plugin.generateBundle(null, bundle)).toThrow(/"bsdfs"/);
    expect(() => plugin.generateBundle(null, { 'shell.js': { modules: { [CORE]: { renderedExports: ['Mesh'] } } } })).not.toThrow();
  });
});
