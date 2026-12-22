import * as THREE from 'three';
import { book } from '../library/book/book';
import { Library } from '../library/library';
import sheetUrl from '../library/light.webp?url';
import { taken } from '../library/shelf/layout';
import { shelf } from '../library/shelf/shelf';
import { tv } from '../library/tv/tv';
import { Casa } from './casa';
import { sheetFrom } from './shell';

const root = document.querySelector<HTMLElement>('.casa')!;

/** The room needs WebGL. Without it, what is left is a page to read, which is fine too. */
function renderer(): THREE.WebGLRenderer | null {
  try {
    const it = new THREE.WebGLRenderer({
      canvas: root.querySelector<HTMLCanvasElement>('.scene')!,
      antialias: true,
      powerPreference: 'high-performance',
    });
    it.shadowMap.enabled = true;
    it.shadowMap.type = THREE.PCFShadowMap;
    it.toneMapping = THREE.NeutralToneMapping;
    it.autoClear = true;
    return it;
  } catch {
    return null;
  }
}

async function open(): Promise<void> {
  const gl = renderer();
  if (!gl) return document.documentElement.classList.remove('live', 'dusk');
  const [sheet] = await Promise.all([
    sheetFrom(sheetUrl),
    ...['500 100px "EB Garamond Variable"', 'italic 400 60px "EB Garamond Variable"', '800 30px "Archivo Variable"'].map((f) => document.fonts.load(f, 'João')),
  ]);
  const library = new Library(sheet, taken, Math.min(screen.width, screen.height) < 620);
  const casa = new Casa(root, gl, library, root.dataset.base!);
  for (const place of [shelf, book, tv]) casa.add(place(casa));
  casa.start(root.dataset.at!);
}
void open();
