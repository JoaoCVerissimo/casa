/**
 * three.js brings the texts of all its shaders along, 141 of them, and the largest script of every room was full of them.
 * The house writes its own, see `src/casa/lit.ts`, and only borrows a few. So what nobody can ask for stays out.
 *
 * Without its text, a material only fails once it gets drawn for the first time, and that may be hours after somebody came
 * in. So whatever three.js takes without being told to is left in, and if somebody in the house wants one that is not
 * there, there is no house: the build stops, and says who it was. `pnpm dev` has all of them.
 */

/** What three.js draws with by itself: everything without a material of its own, shadows, and whatever is behind a scene. */
const ITSELF = ['basic', 'depth', 'distance', 'background', 'backgroundCube'];

export interface Pared {
  /** three.js, without the texts that are gone. */
  code: string;
  /** The names of all texts that are gone, and of the ones that are left. */
  gone: Set<string>;
  left: Set<string>;
  /** The materials that don't work without them, like `MeshStandardMaterial`, and what their shaders are called, like `standard`. */
  materials: Set<string>;
  shaders: Set<string>;
}

/** What a text asks for, the way three.js reads it. */
const asks = (text: string): string[] => [...text.matchAll(/#include +<([\w./]+)>/g)].map(([, name]) => name!);

/** Takes three.js apart. Whoever puts it together in another way one day has to have a look at this, so then it throws. */
export function pare(code: string): Pared {
  const find = (what: RegExp, name: string): RegExpExecArray => {
    const it = what.exec(code);
    if (!it) throw new Error(`three.js has changed: scripts/pare.ts finds no ${name} in it any more.`);
    return it;
  };
  const list = find(/^const ShaderChunk = \{\n([^}]*)\n\};$/m, 'list of shader texts');
  /** Every text, and the line it is in. */
  const texts = new Map<string, { text: string; line: string }>();
  for (const row of list[1]!.split('\n').filter((row) => row.trim())) {
    const [, name, held] = /^\t(\w+): ([\w$]+),?$/.exec(row) ?? [];
    const [line, text] = find(new RegExp(`^(?:var|const) ${(held ?? row).replaceAll('$', '\\$')} = (".*");$`, 'm'), `text for "${row.trim()}"`);
    texts.set(name!, { text: JSON.parse(text!) as string, line });
  }

  /** Which two texts a shader begins with. */
  const shaders = new Map<string, [string, string]>();
  const shelf = find(/^const ShaderLib = \{[^]*?^\};[^]*?^ShaderLib\.physical = \{[^]*?^\};$/m, 'list of shaders')[0];
  for (const [, name, vertex, fragment] of shelf.matchAll(/^(?:\t|ShaderLib\.)(\w+)(?::| =) \{$[^]*?vertexShader: ShaderChunk\.(\w+),\s+fragmentShader: ShaderChunk\.(\w+)$/gm)) shaders.set(name!, [vertex!, fragment!]);
  const kinds = [...find(/^\tconst shaderIDs = \{\n([^}]*)\n\t\};$/m, 'list of materials')[1]!.matchAll(/^\t\t(\w+): '(\w+)'/gm)].map(([, material, shader]) => [material!, shader!] as const);

  // Everything else in there may ask for some as well, for instance what turns a picture into the sides of a box.
  let rest = code.replace(list[0], '').replace(shelf, '');
  for (const { line } of texts.values()) rest = rest.replace(line, '');
  const left = new Set<string>();
  const keep = (name: string): void => {
    if (left.has(name)) return;
    const it = texts.get(name);
    if (!it) throw new Error(`three.js has changed: it asks for the shader text "${name}", and scripts/pare.ts does not find that.`);
    left.add(name);
    asks(it.text).forEach(keep);
  };
  for (const name of ITSELF) (shaders.get(name) ?? [name]).forEach(keep);
  asks(rest).forEach(keep);
  for (const [, name] of rest.matchAll(/\bShaderChunk(?:\.|\[ ')(\w+)/g)) keep(name!);
  // What gets written to the screen in the end. `src/casa/screen.ts` has its own version of that, and puts it in the same place.
  keep('colorspace_fragment');

  const gone = new Set([...texts.keys()].filter((name) => !left.has(name)));
  if (!gone.size) throw new Error('three.js has changed: scripts/pare.ts finds nothing to leave out any more.');
  let less = code;
  for (const name of gone) less = less.replace(texts.get(name)!.line, '');
  less = less.replace(list[0], () => list[0].split('\n').filter((row) => !gone.has(/^\t(\w+):/.exec(row)?.[1] ?? '')).join('\n'));

  const dead = new Set([...shaders].filter(([, both]) => both.some((name) => gone.has(name))).map(([name]) => name));
  return { code: less, gone, left, shaders: dead, materials: new Set(kinds.filter(([, shader]) => dead.has(shader)).map(([material]) => material)) };
}

/** What a file of the house wants from three.js, by name. */
export function wishes(code: string): string[] {
  // Also if the name only gets put in later. Nobody can look that up, so it counts as missing.
  const all = [...code.matchAll(/#include +<([^>]*)>/g)].map(([, name]) => name!);
  for (const [, name] of code.matchAll(/\bShaderChunk\s*(?:\.\s*|\[\s*['"`])(\w+)/g)) all.push(name!);
  for (const [, name] of code.matchAll(/\bShaderLib\s*(?:\.\s*|\[\s*['"`])(\w+)/g)) all.push(`ShaderLib.${name!}`);
  return all;
}

const named = (id: string): string => id.replace(/^.*\/(?=(?:src|node_modules)\/)/, '').replace(/\?.*$/, '');
const HOW = 'Either do without, or add it to ITSELF in scripts/pare.ts, and everybody gets it.';

/** What is in the finished scripts and would not work without a text that is gone, in words. */
export function lacking({ left, materials, shaders }: Pared, files: readonly { id: string; wants: readonly string[]; exports: readonly string[] }[]): string[] {
  return files.flatMap(({ id, wants, exports }) => [
    ...wants.filter((name) => (name.startsWith('ShaderLib.') ? shaders.has(name.slice(10)) : !left.has(name))).map((name) => `${named(id)} asks three.js for the shader text "${name}", and that one is not in the house. ${HOW}`),
    ...(/\/three\/build\//.test(id) ? exports.filter((name) => materials.has(name)).map((name) => `Somebody uses ${name} of three.js, perhaps because something has no material of its own, and the texts for it are not in the house. ${HOW}`) : []),
  ]);
}

interface Chunk {
  modules?: Record<string, { renderedExports: string[] }>;
}

/** Leaves them out of the finished site. */
export function pared() {
  let it: Pared | undefined;
  const wants = new Map<string, string[]>();
  return {
    name: 'pared',
    apply: 'build' as const,
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (/\/three\/build\/three\.module\.js$/.test(id)) {
        it = pare(code);
        return { code: it.code, map: null };
      }
      const all = /\/three\/build\//.test(id) ? [] : wishes(code);
      if (all.length) wants.set(id, all);
      return null;
    },
    generateBundle(_: unknown, bundle: Record<string, Chunk>) {
      const files = Object.values(bundle).flatMap(({ modules = {} }) => Object.entries(modules).map(([id, { renderedExports }]) => ({ id, wants: wants.get(id) ?? [], exports: renderedExports })));
      if (!files.some(({ id }) => /\/node_modules\/three\//.test(id))) return;
      if (!it) throw new Error('three.js has moved, and scripts/pare.ts does not find it any more.');
      const wrong = lacking(it, files);
      if (wrong.length) throw new Error(wrong.join('\n'));
    },
  };
}
