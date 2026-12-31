import type { CanvasTexture } from 'three';
import { back, faces } from '../../games/patience/faces';
import { frame, soft } from '../../games/patience/paper';

let all: Record<'faces' | 'back' | 'soft' | 'frame', CanvasTexture> | undefined;
/** What is printed on the cards, and what lies under and around them. It is the same pack at every table, so it only gets drawn once. */
export const pictures = (small: boolean): NonNullable<typeof all> => (all ??= { faces: faces(small), back: back(), soft: soft(), frame: frame() });
