import type { KindId } from './magick';

/** Formats that can be written again without losing anything, once the notes are gone. */
export const AGAIN: readonly KindId[] = ['tiff', 'gif', 'bmp'];
