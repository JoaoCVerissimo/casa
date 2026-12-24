import * as THREE from 'three';
import { sleeve } from '../crate/cards';
import { kraft } from '../patterns';
import type { Album } from '../records';

/** The pictures on the sleeves. Each is only sent for once, and only when somebody is about to see it. */
const known = new Map<string, Promise<HTMLImageElement>>();

function fetched(url: string): Promise<HTMLImageElement> {
  let it = known.get(url);
  if (!it) {
    const picture = new Image();
    picture.src = url;
    it = picture.decode().then(() => picture);
    known.set(url, it);
    it.catch(() => known.delete(url));
  }
  return it;
}

type Picture = HTMLImageElement | HTMLCanvasElement;

/** Whoever has no picture gets one drawn. */
const drawn = new WeakMap<Album, Promise<Picture>>();
function given(album: Album, url: string): Promise<Picture> {
  if (url) return fetched(url);
  if (!drawn.has(album)) drawn.set(album, sleeve(album, 800));
  return drawn.get(album)!;
}

export const coverOf = (album: Album): Promise<Picture> => given(album, album.cover);

/** Where it is on the list of all records, see `Music.astro`. What somebody has brought along is not on it. */
const listed = ({ id }: Album) => document.querySelector<HTMLElement>(`[data-record="${CSS.escape(id)}"]`);

/** The same picture, but small. */
export const smallOf = (album: Album): Promise<Picture> => given(album, listed(album)?.querySelector('img')?.src ?? album.cover);

/** The colour along its upper edge, which is all somebody sees of most of the records in a crate. */
export function edgeOf(album: Album): string | undefined {
  if (!edges.has(album)) edges.set(album, listed(album)?.dataset.edge ?? (album.cover ? undefined : '#ece2cc'));
  return edges.get(album);
}
const edges = new WeakMap<Album, string | undefined>();

type Paint = (g: CanvasRenderingContext2D, size: number) => void;

/** What is on a sleeve. It can become something else. Until a picture has arrived, it is plain brown card. */
export class Cover {
  readonly map: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D;
  private name = '';
  private sharp = false;

  /** `changed` gets called whenever there is something new to see. */
  constructor(private changed: () => void, private size = 640) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    this.g = canvas.getContext('2d')!;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    kraft(this.g, 0, 0, size, 3);
  }

  private paint(paint: Paint): void {
    this.g.save();
    paint(this.g, this.size);
    this.g.restore();
    this.map.needsUpdate = true;
    this.changed();
  }

  /** Something that gets drawn here. As long as its name is the same, it is not drawn again. */
  draw(name: string, paint: Paint): void {
    if (name === this.name) return;
    this.name = name;
    this.paint(paint);
  }

  /** The cover of a record: the small picture of it at first, and then the good one, if somebody is close enough to see the difference. */
  async show(album: Album, sharp = true): Promise<void> {
    const name = `${album.id} ${album.cover}`;
    const same = name === this.name;
    if (same && (this.sharp || !sharp)) return;
    this.name = name;
    this.sharp = sharp;
    const put = (picture: Picture) => this.name === name && this.paint((g, size) => g.drawImage(picture, 0, 0, size, size));
    if (!same) {
      const small = smallOf(album).catch(() => null);
      // Whatever is here already never gets to be brown.
      const quick = await Promise.race([small, new Promise<null>((done) => setTimeout(done, 40, null))]);
      if (this.name !== name) return;
      if (!quick) this.paint((g, size) => kraft(g, 0, 0, size, 3));
      const picture = quick ?? (await small);
      if (picture) put(picture);
    }
    if (!sharp) return;
    const fine = await coverOf(album).catch(() => null);
    if (fine) put(fine);
  }
}
