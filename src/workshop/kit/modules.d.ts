/** Two packages that do not say what is in them. */

declare module 'gifenc' {
  export type Palette = number[][];
  export function GIFEncoder(): {
    writeFrame(index: Uint8Array, width: number, height: number, how: { palette?: Palette; delay?: number; transparent?: boolean; repeat?: number }): void;
    finish(): void;
    bytes(): Uint8Array;
  };
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, colours: number, how?: { format?: 'rgb565' | 'rgb444' | 'rgba4444' }): Palette;
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette, format?: 'rgb565' | 'rgb444' | 'rgba4444'): Uint8Array;
}

declare module '@ffmpeg/core' {
  export interface Core {
    exec(...args: string[]): number;
    setLogger(hear: (line: { type: string; message: string }) => void): void;
    setProgress(hear: (at: { progress: number; time: number }) => void): void;
    FS: {
      filesystems: { WORKERFS: unknown };
      mkdir(path: string): void;
      mount(kind: unknown, options: { files: File[] }, path: string): void;
      readFile(path: string): Uint8Array;
      unlink(path: string): void;
    };
  }
  export default function start(how: { instantiateWasm(imports: WebAssembly.Imports, done: (it: WebAssembly.Instance) => void): object }): Promise<Core>;
}
declare module '@ffmpeg/core/wasm?url' {
  const url: string;
  export default url;
}
