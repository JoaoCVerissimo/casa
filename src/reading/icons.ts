import { svg } from '../casa/dom';

/** The signs on the buttons of everything that reads aloud. */
export const icon = (path: string): SVGSVGElement => svg('svg', { viewBox: '0 0 24 24', width: 24, height: 24, 'aria-hidden': 'true' }, svg('path', { d: path }));
export const PLAY = 'M7 4.5v15l13-7.5z';
export const PAUSE = 'M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z';
/** One line back, or on. */
export const BACK = 'M6 5h2.6v14H6zM19 5v14l-9.5-7z';
export const ON = 'M15.4 5H18v14h-2.6zM5 5v14l9.5-7z';
/** A whole chapter. */
export const FAR_BACK = 'M2.5 5h2.4v14H2.5zM13.4 5v14l-8-7zM22 5v14l-8-7z';
export const FAR_ON = 'M19.1 5h2.4v14h-2.4zM10.6 5v14l8-7zM2 5v14l8-7z';
