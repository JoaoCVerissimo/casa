/** The part of Tesseract that I use. It comes as a program for browsers, and nobody has written down what is in it. */
declare module 'tesseract.js-core/tesseract-core-simd-lstm.js' {
  interface TessBaseAPI {
    Init(path: null, languages: string, engine: number): number;
    SetVariable(name: string, value: string): boolean;
    /** Reads `/input`. Zero if that is a picture. */
    SetImageFile(exif: number, angle: number): number;
    Recognize(monitor: null): number;
    GetJSONText(page: number): string;
    Clear(): void;
    End(): void;
  }
  export interface Tesseract {
    FS: { writeFile(name: string, data: Uint8Array): void; unlink(name: string): void };
    TessBaseAPI: new () => TessBaseAPI;
  }
  const make: (options: { wasmBinary: Uint8Array; TesseractProgress?: (percent: number) => void; print?: (line: string) => void; printErr?: (line: string) => void }) => Promise<Tesseract>;
  export default make;
}
