import * as THREE from 'three';
import type { Pose } from '../../casa/pose';
import { c, circle, each, ellipse, line, pane, path, rect } from './paper';
import { cover, neurons, spreads, type Piece, type Scene } from './scenes';

/* Sizes in the units of the book. x runs across the spread, y is up, z comes towards the reader. */
const PAGE_W = 4.2;
const PAGE_D = 5;
const BOARD = 0.03;
const N = spreads.length;
/** What each folded spread adds to the pile. The book never gets thicker than ten of them. */
const SHEET = 0.038 * Math.min(1, 10 / N);
const SPINE_Y = 0.17;
/** The edge of the cover, which sticks out a little. */
const OVER = 0.13;
/** How far it leans back on its stand, in radians, and how deep the stand is. */
const LEAN = 1.06;
const STAND = 4.3;

export const SIZE = { wide: PAGE_W + OVER, deep: PAGE_D + OVER * 2, lean: LEAN } as const;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => x * x * (3 - 2 * x);
const ramp = (a: number, b: number, x: number) => smooth(clamp((x - a) / (b - a)));

/** The light on the book, and the colour of what it lies on. Colours are as strong as they need to be. */
export interface Mood {
  sun: THREE.Color;
  from: THREE.Vector3;
  sky: THREE.Color;
  ground: THREE.Color;
  table: THREE.Color;
}
export const mood = (): Mood => ({ sun: new THREE.Color(), from: new THREE.Vector3(0, 7, 4), sky: new THREE.Color(), ground: new THREE.Color(), table: new THREE.Color() });

const moods: Mood[] = [cover, ...spreads.map((s) => s.scene)].map((s, i) => {
  const { sun, fill } = i ? spreads[i - 1]!.scene : spreads[0]!.scene;
  return {
    sun: new THREE.Color(sun.color).multiplyScalar(sun.power),
    from: new THREE.Vector3(...sun.from),
    sky: new THREE.Color(fill.sky).multiplyScalar(fill.power),
    ground: new THREE.Color(fill.ground).multiplyScalar(fill.power),
    table: new THREE.Color(s.table),
  };
});
function blend(out: Mood, a: Mood, b: Mood, t: number): Mood {
  for (const k of ['sun', 'sky', 'ground', 'table'] as const) out[k].copy(a[k]).lerp(b[k], t);
  out.from.copy(a.from).lerp(b.from, t);
  return out;
}

/* ------------------------------------------------------------------ paper as texture */

/** Fibres and unevenness, laid over every printed surface so nothing looks like flat vector. */
const grain = (() => {
  let tile: HTMLCanvasElement | null = null;
  return () => {
    if (tile) return tile;
    tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const g = tile.getContext('2d')!;
    const px = g.createImageData(256, 256);
    for (let i = 0; i < px.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 0 : 255;
      px.data[i] = px.data[i + 1] = px.data[i + 2] = v;
      px.data[i + 3] = Math.random() ** 3 * 26;
    }
    g.putImageData(px, 0, 0);
    return tile;
  };
})();

const svg = (w: number, h: number, scale: number, box: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * scale)}" height="${Math.round(h * scale)}" viewBox="${box}">${body}</svg>`;

/** The rim of bare card you get when you cut a printed shape out. */
const rim = (px: number) =>
  `<filter id="rim" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${px * 0.62}"/><feComponentTransfer result="fat"><feFuncA type="linear" slope="26" intercept="-1.6"/></feComponentTransfer><feFlood flood-color="${c.paper}"/><feComposite in2="fat" operator="in" result="card"/><feMerge><feMergeNode in="card"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

async function draw(source: string, after?: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const g = canvas.getContext('2d')!;
  g.drawImage(img, 0, 0);
  after?.(g, canvas.width, canvas.height);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = g.createPattern(grain(), 'repeat')!;
  g.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

const FACE = '"Besley Variable", "Rockwell", serif';

/** Shrinks lettering until it fits the space it was given. */
function letter(g: CanvasRenderingContext2D, text: string, size: number, weight: number, room: number) {
  let px = size;
  do {
    g.font = `${weight} ${px}px ${FACE}`;
    px -= 2;
  } while (g.measureText(text).width > room && px > 10);
}

/* ------------------------------------------------------------------ the book */

interface Fold {
  piece: Piece;
  left: THREE.Mesh;
  right: THREE.Mesh;
  map: THREE.CanvasTexture;
}

interface Built {
  scene: Scene;
  folds: Fold[];
  /** Parts that move on their own once the page is open. */
  live?: (time: number, open: number) => void;
  group: THREE.Group;
}

/** The pop-up book. It has a world of its own, drawn after the room, because it brings its own light. */
export class PopUp {
  readonly world = new THREE.Scene();
  /** How the light is in the room, where the book lies. */
  readonly room = mood();
  /** 0 is the light of the room, 1 is the light of the page. */
  share = 0;
  /** 1 leans on its stand, 0 lies flat on the table. */
  lean = 1;
  /** Ajar: somebody is about to open it. */
  peek = false;
  readonly now = mood();
  private page = mood();
  private sun = new THREE.DirectionalLight('#ffffff', 1);
  private fill = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  private spot = new THREE.SpotLight('#ffe9c0', 0, 20, 0.32, 0.5, 0);
  private rest = new THREE.Group();
  private book = new THREE.Group();
  private stand: THREE.Mesh;
  private lip: THREE.Mesh;
  private boards: { hinge: THREE.Group; front: THREE.Mesh; back: THREE.Mesh }[] = [];
  private spine: THREE.Mesh;
  private cloth = new THREE.MeshLambertMaterial({ color: cover.cloth });
  /** How far up the cover is printed. */
  private inked = { value: 1.1 };
  private built = new Map<number, Built>();
  private building = new Set<number>();
  private target = 0;
  shown = 0;
  private look = { x: 0, y: 0, tx: 0, ty: 0 };
  private scale: number;
  private phone = false;
  /** How many pixels at the bottom belong to the words, for the cover and then every spread. */
  private lifts: number[] = [0];
  private side = 0;

  constructor(
    private still: boolean,
    small: boolean,
    private anisotropy: number,
  ) {
    this.scale = small ? 1.15 : 1.9;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 30 });
    // It leans on its near edge, so that is where it turns.
    const edge = SIZE.deep / 2;
    this.rest.position.z = edge;
    this.book.position.z = -edge;
    this.rest.add(this.book);
    this.world.add(this.sun, this.sun.target, this.fill, this.spot, this.spot.target, this.rest);

    const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.26, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    table.rotation.x = -Math.PI / 2;
    table.position.y = 0.004;
    table.receiveShadow = true;
    this.world.add(table);

    // The stand is a wedge of white card, as high as the book needs it. Flat, there is nothing left of it.
    const card = new THREE.MeshLambertMaterial({ color: '#efece6' });
    const wedge = new THREE.BufferGeometry();
    const w = 1.5;
    const corners = [[-w, 0, 0], [-w, 0, -1], [-w, 1, -1], [w, 0, 0], [w, 0, -1], [w, 1, -1]] as const;
    const faces = [[0, 2, 1], [3, 4, 5], [1, 2, 5], [1, 5, 4], [0, 3, 5], [0, 5, 2]] as const;
    wedge.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap((f) => f.flatMap((i) => [...corners[i]!])), 3));
    wedge.computeVertexNormals();
    this.stand = new THREE.Mesh(wedge, card);
    this.stand.position.z = edge;
    this.lip = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 0.09).translate(0, 0.5, 0), card);
    this.lip.position.z = edge + 0.1;
    for (const m of [this.stand, this.lip]) {
      m.castShadow = m.receiveShadow = true;
      this.world.add(m);
    }

    // Boards: 0 is the front cover, N the back cover, and spread k lives between k-1 and k.
    const sheet = new THREE.MeshLambertMaterial({ color: '#f4efe4' });
    for (let j = 0; j <= N; j++) {
      const isCover = j === 0 || j === N;
      const hinge = new THREE.Group();
      const w = PAGE_W + (isCover ? OVER : 0);
      const d = PAGE_D + (isCover ? OVER * 2 : 0);
      const board = new THREE.Mesh(new THREE.BoxGeometry(w, BOARD, d), isCover ? this.cloth : sheet);
      board.position.x = w / 2;
      board.castShadow = board.receiveShadow = true;

      const facing = () => new THREE.MeshLambertMaterial({ color: '#fbf8f1' });
      const up = new THREE.PlaneGeometry(PAGE_W, PAGE_D).rotateX(-Math.PI / 2);
      const down = new THREE.PlaneGeometry(PAGE_W, PAGE_D).rotateX(Math.PI / 2).rotateY(Math.PI);
      const front = new THREE.Mesh(up, facing());
      const back = new THREE.Mesh(down, facing());
      front.position.set(PAGE_W / 2, BOARD / 2 + 0.002, 0);
      back.position.set(PAGE_W / 2, -BOARD / 2 - 0.002, 0);
      front.receiveShadow = back.receiveShadow = true;
      hinge.add(board, front, back);
      this.book.add(hinge);
      this.boards.push({ hinge, front, back });
    }
    this.boards[N]!.back.visible = false;

    this.spine = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1, SIZE.deep), this.cloth);
    this.spine.castShadow = true;
    this.book.add(this.spine);
  }

  /** Prints the cover. */
  async start(): Promise<void> {
    await Promise.all([700, 850].map((w) => document.fonts.load(`${w} 60px "Besley Variable"`, 'João')));
    const k = this.scale * 1.15;
    const art = await draw(svg(420, 500, k, '0 0 420 500', cover.art), (g, w) => {
      g.scale(w / 420, w / 420);
      g.fillStyle = '#fff6e2';
      g.textAlign = 'left';
      letter(g, 'Veríssimo', 72, 850, 310);
      g.fillText('João', 64, 104);
      g.fillText('Veríssimo', 64, 168);
      g.fillStyle = '#ffd49a';
      letter(g, 'A pop-up history, 2018 to now', 22, 700, 308);
      g.fillText('A pop-up history, 2018 to now', 66, 206);
    });
    const front = this.boards[0]!.front;
    // The cloth itself is printed, so the picture covers the whole board.
    front.scale.set((PAGE_W + OVER) / PAGE_W, 1, (PAGE_D + OVER * 2) / PAGE_D);
    front.position.x = (PAGE_W + OVER) / 2;
    this.print(front, art);
    (front.material as THREE.Material).onBeforeCompile = (shader) => {
      shader.uniforms.uInked = this.inked;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uInked;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(vec3(.9), diffuseColor.rgb, smoothstep(0., .04, uInked - vMapUv.y));');
    };
  }

  /** Cuts out a spread before anybody asks for it, so that nobody has to wait. */
  prepare(k: number): Promise<void> {
    return this.build(k);
  }

  /** From blank, 0, to all its colours, 1. */
  ink(t: number): void {
    this.inked.value = t * 1.1;
    this.cloth.color.set('#e9e6e0').lerp(new THREE.Color(cover.cloth), t);
  }

  /** 0 is shut, k is open at spread k, and anything between is a page in the air. */
  set progress(p: number) {
    this.target = clamp(p, 0, N);
    if (this.still) this.target = Math.round(this.target);
  }

  point(x: number, y: number): void {
    this.look.tx = x;
    this.look.ty = y;
  }

  /**
   * `lifts` is how many pixels at the bottom belong to the words of the cover and of every spread.
   * Where there is no height to spare the words stand beside it instead, and take `side` pixels.
   */
  resize(width: number, lifts: number[], side = 0): void {
    // On a phone they differ a lot, so every picture sits above its own words. On a desk they barely
    // do, and one height for all of them keeps the camera still while a page turns.
    const most = Math.max(...lifts.slice(1));
    this.phone = width < 820;
    this.side = side;
    this.lifts = side ? lifts.map(() => 0) : this.phone ? lifts : lifts.map(() => most);
  }

  /* ---------------------------------------------------------------- building */

  private texture(canvas: HTMLCanvasElement) {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = this.anisotropy;
    return map;
  }

  private print(mesh: THREE.Mesh, canvas: HTMLCanvasElement) {
    const material = mesh.material as THREE.MeshLambertMaterial;
    material.map?.dispose();
    material.map = this.texture(canvas);
    material.color.set('#ffffff');
    material.needsUpdate = true;
  }

  /** A sheet of card with a printed cut-out, `half` picking which side of the crease it is. */
  private card(map: THREE.Texture, w: number, h: number, half?: 'left' | 'right', glow = 0) {
    const geometry = new THREE.PlaneGeometry(half ? w : w * 2, h);
    geometry.translate(half === 'left' ? -w / 2 : half === 'right' ? w / 2 : 0, h / 2, 0);
    if (half) {
      const uv = geometry.attributes.uv!;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (half === 'right' ? 0.5 : 0));
    }
    const material = new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, alphaToCoverage: true });
    if (glow) material.setValues({ emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  private async cut(piece: Pick<Piece, 'art' | 'w' | 'h' | 'edge' | 'words'>) {
    const w = piece.w * 200;
    const h = piece.h * 100;
    const edge = piece.edge ?? 5;
    const body = edge ? `<defs>${rim(edge)}</defs><g filter="url(#rim)">${piece.art}</g>` : piece.art;
    return draw(svg(w, h, this.scale, `${-w / 2} ${-h} ${w} ${h}`, body), (g, px) => {
      const k = px / w;
      g.textAlign = 'center';
      for (const word of piece.words ?? []) {
        g.font = `700 ${word.size * k}px ${FACE}`;
        g.fillStyle = word.fill;
        g.fillText(word.text, (word.x + w / 2) * k, (word.y + h) * k);
      }
    });
  }

  private async build(k: number) {
    if (k < 1 || k > N || this.built.has(k) || this.building.has(k)) return;
    this.building.add(k);
    const { scene } = spreads[k - 1]!;
    const page = (body: string, text: string, side: 'left' | 'right') =>
      draw(svg(420, 500, this.scale, '0 0 420 500', body), (g, w) => {
        g.scale(w / 420, w / 420);
        g.fillStyle = scene.print.ink;
        letter(g, text, side === 'left' ? 62 : 44, 850, 366);
        g.textAlign = side;
        g.fillText(text, side === 'left' ? 28 : 392, 474);
      });

    const group = new THREE.Group();
    const [left, right, ...cuts] = await Promise.all([
      page(scene.left, scene.print.left, 'left'),
      page(scene.right, scene.print.right, 'right'),
      ...scene.pieces.map((p) => this.cut(p)),
    ]);
    this.print(this.boards[k - 1]!.back, left!);
    this.print(this.boards[k]!.front, right!);

    const folds = scene.pieces.map((piece, i): Fold => {
      const map = this.texture(cuts[i]!);
      if (piece.roll) map.wrapS = THREE.RepeatWrapping;
      const pair = (['left', 'right'] as const).map((half) => {
        const mesh = this.card(map, piece.w, piece.h, half, scene.glow);
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
        return mesh;
      });
      return { piece, map, left: pair[0]!, right: pair[1]! };
    });
    const built: Built = { scene, folds, group };
    built.live = await this.animate(spreads[k - 1]!.id, built);
    group.visible = false;
    this.book.add(group);
    this.built.set(k, built);
    this.building.delete(k);
  }

  /** The things that move by themselves, scene by scene. */
  private async animate(id: string, built: Built): Promise<Built['live']> {
    const { group, folds } = built;
    /** A loose card that stands on the page and lies down when the page shuts. */
    const stand = async (art: string, w: number, h: number, more?: Partial<Piece>) => {
      const mesh = this.card(this.texture(await this.cut({ art, w, h, ...more })), w, h, undefined, built.scene.glow);
      const foot = new THREE.Group();
      foot.add(mesh);
      group.add(foot);
      return { foot, mesh };
    };
    const settle = (foot: THREE.Group, open: number) => {
      const up = ramp(0.86, 1, open);
      foot.visible = up > 0.01;
      foot.rotation.x = (1 - up) * 1.5;
      foot.scale.setScalar(mix(0.6, 1, up));
    };

    if (id === 'shop') {
      const ball = await stand(
        circle(0, -26, 21, c.paper) + path('M0 -36L9 -29L6 -18H-6L-9 -29Z', c.ink) + line('M0 -36V-46M9 -29L19 -33M6 -18L12 -9M-6 -18L-12 -9M-9 -29L-19 -33', c.ink, 3), 0.3, 0.52);
      return (t, open) => {
        settle(ball.foot, open);
        const beat = (t * 0.8) % 1;
        ball.foot.position.set(-1.9 + Math.sin(t * 0.4) * 0.5, SPINE_Y + 0.02 + 4 * beat * (1 - beat) * 0.75, 0.72);
      };
    }

    if (id === 'tomar') {
      // The Mouchão wheel, which has been lifting the Nabão for a few centuries.
      const wheel = await stand(
        each(12, (i) => `<g transform="translate(0 -84) rotate(${i * 30})">${rect(-3, -76, 6, 76, '#8a5a34')}${rect(-13, -83, 26, 12, '#6e4630')}</g>`) +
        circle(0, -84, 64, 'none', { stroke: '#a5713f', 'stroke-width': 9 }) + circle(0, -84, 13, '#6e4630'), 0.9, 1.7);
      wheel.mesh.geometry.translate(0, -0.84, 0);
      const axle = new THREE.Group();
      axle.position.y = 0.8;
      wheel.foot.remove(wheel.mesh);
      axle.add(wheel.mesh);
      wheel.foot.add(axle);
      return (t, open) => {
        settle(wheel.foot, open);
        wheel.foot.position.set(-1.75, SPINE_Y - 0.02, 0.86);
        wheel.mesh.rotation.z = -t * 0.45;
      };
    }

    if (id === 'rowing') {
      const hull = path('M-190 -22C-120 -8 120 -8 190 -22L150 -6C90 4 -90 4 -150 -6Z', c.tomato) + line('M-186 -21C-120 -9 120 -9 186 -21', c.paper, 4);
      const boat = await stand(hull + line('M8 -20L52 -34L84 -14', '#2b2440', 13) + ellipse(88, -18, 9, 6, c.sun), 2, 0.5);
      const body = await stand(line('M0 -6L-8 -58', c.sun, 24) + circle(-8, -86, 15, '#c98d62') + path('M-24 -88A16 16 0 0 1 8 -90C2 -98 -16 -98 -24 -88Z', '#2b2440') + line('M-6 -56L40 -42', '#c98d62', 9), 0.6, 1.1);
      const oar = await stand(line('M-14 0L120 0', c.paper, 5) + path('M112 -8H158Q164 0 158 8H112Z', c.tomato), 1.7, 0.2);
      oar.mesh.geometry.translate(0, -0.1, 0);
      const crew = new THREE.Group();
      group.remove(boat.foot, body.foot, oar.foot);
      crew.add(boat.foot, body.foot, oar.foot);
      group.add(crew);
      return (t, open) => {
        settle(crew, open);
        // One stroke: a quick drive, a slow recovery.
        const beat = (t * 0.42) % 1;
        const drive = beat < 0.36 ? smooth(beat / 0.36) : 1 - smooth((beat - 0.36) / 0.64);
        crew.position.set(-0.5 + Math.sin(t * 0.21) * 1.2 + drive * 0.14, SPINE_Y + 0.5 + Math.sin(t * 1.3) * 0.04, 0.12);
        crew.rotation.z = Math.sin(t * 1.3 + 0.6) * 0.018;
        body.foot.position.set(-0.02 - drive * 0.12, 0.13, 0.012);
        body.mesh.rotation.z = mix(-0.32, 0.42, drive);
        oar.foot.position.set(0.32 - drive * 0.2, 0.42, 0.03);
        oar.mesh.rotation.z = mix(-0.62, -2.5, drive) + (beat > 0.36 ? 0.16 : 0);
      };
    }

    if (id === 'paper') return this.wire(built);

    if (id === 'platform') {
      const load = this.card(this.texture(await this.cut({ w: 0.36, h: 0.95, edge: 4, art: line('M0 -95V-52', c.ink, 3) + pane(-30, -56, 60, 54, c.sun, c.paper, 0) })), 0.36, 0.95);
      load.position.set(3.4, 2.5, 0.03);
      folds[0]!.right.add(load);
      return (t) => {
        load.position.y = 2.55 + Math.sin(t * 0.5) * 0.22;
        load.position.x = 3.35 + Math.sin(t * 0.33) * 0.35;
        load.rotation.z = Math.sin(t * 1.1) * 0.05;
      };
    }

    if (id === 'stage') {
      const drape = await this.cut({
        w: 1.5, h: 2.9, edge: 0,
        art: rect(-150, -290, 300, 286, '#c12a43') + each(8, (i) => rect(-150 + i * 38, -290, 17, 286, '#9e1c33')) + rect(-150, -16, 300, 12, c.sun),
      });
      const map = this.texture(drape);
      const sides = ([-1, 1] as const).map((side) => {
        const mesh = this.card(map, 1.5, 2.9);
        folds[2]![side < 0 ? 'left' : 'right'].add(mesh);
        return { side, mesh };
      });
      const cone = new THREE.ConeGeometry(2.3, 17, 48, 16, true).translate(0, -8.5, 0);
      const depth = cone.attributes.position!;
      // Vertex colours fade the light out along its length, so it has no hard end.
      cone.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: depth.count }, (_, i) => Array(3).fill((1 + depth.getY(i) / 17) ** 1.2 * 0.9 + 0.05)).flat(), 3));
      const beam = new THREE.Mesh(
        cone,
        new THREE.MeshBasicMaterial({ color: '#ffd98a', vertexColors: true, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      group.add(beam);
      return (t, open) => {
        const parted = ramp(0.985, 1, open);
        for (const { side, mesh } of sides) {
          mesh.scale.x = mix(0.92, 0.22, parted);
          mesh.position.set(side * mix(1.36, 2.52, parted), 0, -0.03);
        }
        const x = Math.sin(t * 0.55) * 1.25;
        beam.visible = parted > 0.05;
        beam.position.set(x * 0.2 + 0.8, 16, 3.4);
        beam.lookAt(x, 0.1, -1.5);
        beam.rotateX(-Math.PI / 2);
        (beam.material as THREE.MeshBasicMaterial).opacity = 0.17 * parted;
        this.spot.position.set(x * 0.25, 5.4, 2.4);
        this.spot.target.position.set(x, 0.6, -1.6);
        this.spot.intensity = 3.6 * parted;
      };
    }

    if (id === 'now') {
      const ferry = await stand(
        path('M-120 -34H120L98 -4H-96Z', c.tomato) + rect(-120, -40, 240, 8, c.paper) + rect(-88, -70, 170, 32, c.paper) + each(8, (i) => rect(-80 + i * 20, -62, 12, 13, '#ffd35c')) + rect(-40, -92, 76, 24, c.paper) + rect(-32, -86, 60, 9, '#ffd35c') + rect(-8, -112, 16, 22, c.tomato), 1.3, 1.2);
      const tram = await stand(
        rect(-74, -92, 148, 78, c.sun, { rx: 9 }) + rect(-74, -46, 148, 7, c.paper) + rect(-80, -98, 160, 9, '#d9971a', { rx: 4 }) + each(5, (i) => rect(-64 + i * 26, -82, 20, 28, '#fff0bd', { rx: 3 })) + line('M-6 -98L16 -126', c.ink, 4) + each(2, (i) => circle(-40 + i * 80, -12, 12, c.ink) + circle(-40 + i * 80, -12, 5, '#8d93b3')) + circle(66, -32, 6, '#fff6d8'), 0.95, 1.35);
      return (t, open) => {
        settle(ferry.foot, open);
        settle(tram.foot, open);
        const cross = Math.sin(t * 0.13);
        ferry.foot.position.set(cross * 2.4, SPINE_Y - 0.03 + Math.sin(t * 1.1) * 0.03, 0.25);
        ferry.mesh.scale.x = Math.cos(t * 0.13) >= 0 ? 1 : -1;
        ferry.mesh.rotation.z = Math.sin(t * 0.9) * 0.02;
        tram.foot.position.set(-Math.sin(t * 0.19 + 1) * 2.7, SPINE_Y + 0.0, 0.98);
        tram.mesh.scale.x = Math.cos(t * 0.19 + 1) >= 0 ? -1 : 1;
      };
    }

    if (id === 'bench') {
      // Undertone, playing.
      const bars = Array.from({ length: 17 }, (_, i) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1, 0.05).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: i % 2 ? '#f3a79c' : '#fffdf8' }));
        bar.castShadow = true;
        bar.position.set((i - 8) * 0.27, SPINE_Y - 0.03, 0.42);
        group.add(bar);
        return bar;
      });
      return (t, open) => {
        const up = ramp(0.88, 1, open);
        bars.forEach((bar, i) => {
          const wave = Math.abs(Math.sin(t * 2.1 + i * 0.7) * Math.sin(t * 1.3 + i * 1.9));
          bar.scale.y = Math.max(0.001, up * (0.16 + (0.5 + 0.8 * wave) * Math.cos(((i - 8) / 8) * 1.2)));
          bar.visible = up > 0.01;
        });
      };
    }

    if (id === 'next') {
      // Nothing is printed yet, so let the light do the work.
      return (t, open) => {
        if (open > 0.5) this.sun.position.set(Math.cos(t * 0.12 + 2.4) * 7, 5.4, 4.6);
      };
    }
    return undefined;
  }

  /** Threads between the paper neurons, with packets running along them. */
  private wire({ folds, group }: Built): Built['live'] {
    const rows = neurons.map((row, i) => ({ row, fold: folds[i + 1]! }));
    const links: [number, number, number, number][] = [];
    for (let r = 0; r < rows.length - 1; r++) {
      rows[r]!.row.at.forEach((a, i) =>
        rows[r + 1]!.row.at.forEach((b, j) => {
          if (Math.abs(a[0] - b[0]) < 260) links.push([r, i, r + 1, j]);
        }));
    }
    const threads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 5), new THREE.MeshBasicMaterial({ color: '#8f8bd6' }), links.length);
    const packets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.062, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 26);
    threads.frustumCulled = packets.frustumCulled = false;
    group.add(threads, packets);

    const spot = (r: number, i: number, out: THREE.Vector3) => {
      const { row, fold } = rows[r]!;
      const [x, y] = row.at[i]!;
      return out.set(x / 100, -y / 100, 0).applyMatrix4(x < 0 ? fold.left.matrix : fold.right.matrix);
    };
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const size = new THREE.Vector3();
    const red = new THREE.Color(c.tomato);
    const calm = new THREE.Color('#ffffff');
    const first = links.filter(([r]) => r === 0);
    const trips = Array.from({ length: 26 }, (_, i) => {
      // Each packet walks a fixed route from the input row to an answer.
      const start = first[(i * 7) % first.length]!;
      const second = links.filter(([r, k]) => r === 1 && k === start[3]);
      const mid = second[(i * 5) % second.length]!;
      const third = links.filter(([r, k]) => r === 2 && k === mid[3]);
      return { path: [start, mid, third[i % third.length]!], shift: i / 26, attack: i % 9 === 4 };
    });
    trips.forEach((trip, i) => packets.setColorAt(i, trip.attack ? red : calm));

    return (t, open) => {
      threads.visible = packets.visible = open > 0.9;
      if (open <= 0.9) return;
      links.forEach(([r, i, r2, j], n) => {
        spot(r, i, a);
        spot(r2, j, b);
        const length = a.distanceTo(b);
        q.setFromUnitVectors(up, b.clone().sub(a).normalize());
        m.compose(a.add(b).multiplyScalar(0.5), q, size.set(1, length, 1));
        threads.setMatrixAt(n, m);
      });
      threads.instanceMatrix.needsUpdate = true;
      trips.forEach((trip, n) => {
        const go = ((t * 0.16 + trip.shift) % 1) * 3;
        const leg = Math.min(2, Math.floor(go));
        const [r, i, r2, j] = trip.path[leg]!;
        spot(r, i, a).lerp(spot(r2, j, b), smooth(go - leg));
        m.compose(a, q.identity(), size.setScalar(trip.attack ? 1.7 : 1));
        packets.setMatrixAt(n, m);
      });
      packets.instanceMatrix.needsUpdate = true;
    };
  }

  /* ---------------------------------------------------------------- moving */

  private angle(j: number, p: number, opened: number) {
    const right = (opened * ((N - j) * SHEET - SPINE_Y)) / PAGE_W;
    const left = Math.PI - (j * SHEET - SPINE_Y) / PAGE_W;
    return mix(right, left, smooth(clamp(p - j)));
  }

  private pose(p: number, time: number) {
    const opened = ramp(0, 0.9, p);
    this.boards.forEach(({ hinge }, j) => {
      hinge.rotation.z = this.angle(j, p, opened);
      hinge.position.y = mix((N - j) * SHEET + BOARD, SPINE_Y, opened);
    });
    const height = (N + 1) * SHEET;
    this.spine.scale.y = mix(height, 0.02, opened);
    this.spine.position.set(-0.03, mix(height / 2, SPINE_Y - BOARD, opened), 0);
    this.book.position.x = (-PAGE_W / 2) * (1 - opened);

    const s = new THREE.Vector3(0, 0, -1);
    const X = new THREE.Vector3();
    const Y = new THREE.Vector3();
    const Z = new THREE.Vector3();
    const bis = new THREE.Vector3();
    for (const [k, built] of this.built) {
      const right = this.angle(k, p, opened);
      const left = this.angle(k - 1, p, opened);
      const rest = this.angle(k - 1, k, 1) - this.angle(k, k, 1);
      const open = clamp((left - right) / rest);
      built.group.visible = open > 0.025;
      if (!built.group.visible) continue;

      const half = (open * Math.PI) / 2;
      const mid = (left + right) / 2;
      bis.set(Math.cos(mid), Math.sin(mid), 0);
      for (const { piece, left: l, right: r, map } of built.folds) {
        const a = THREE.MathUtils.degToRad(piece.angle);
        // The crease has to stay square to both glue lines. That one condition is the whole
        // mechanism: it stands up at 180 degrees and lies flat towards the reader at 0.
        const along = -Math.sin(a) * Math.cos(half);
        const above = Math.cos(a);
        const n = Math.hypot(along, above);
        Y.copy(s).multiplyScalar(along / n).addScaledVector(bis, above / n);
        for (const [mesh, theta, sign] of [[r, right, 1], [l, left, -1]] as const) {
          X.set(Math.cos(theta), Math.sin(theta), 0).multiplyScalar(Math.sin(a)).addScaledVector(s, Math.cos(a)).multiplyScalar(sign);
          Z.crossVectors(X, Y).normalize();
          mesh.matrix.makeBasis(X, Y, Z).setPosition(0, SPINE_Y + BOARD / 2, piece.z);
          mesh.matrixWorldNeedsUpdate = true;
        }
        if (piece.roll && !this.still) map.offset.x = (time * piece.roll * 0.35) % 1;
      }
      built.live?.(this.still ? 1.2 : time, open);
    }
  }

  /** Where to stand to see it, in the units of the book. */
  view(width: number, height: number, time: number): Pose {
    const p = this.shown;
    const fov = THREE.MathUtils.degToRad(13);
    const opened = ramp(0, 1, p);
    // Shut, it lies at an angle, and the corners need the room.
    const across = mix(6.5, PAGE_W * 2 + 0.7, opened);
    const tall = mix(5.2, 5.75, opened);
    const lift = mix(this.lifts[Math.floor(p)]!, this.lifts[Math.ceil(p)]!, smooth(p - Math.floor(p)));
    const free = Math.max(0.3, (height - lift - (this.phone ? 40 : 0)) / height);
    const room = width - this.side;
    const distance = Math.max(across / 2 / (Math.tan(fov) * (room / height)), tall / 2 / (Math.tan(fov) * free)) + 1.6;
    const idle = this.still ? 0 : Math.sin(time * 0.35) * 0.02;
    const turn = mix(-0.32, 0, opened) + this.look.x * 0.13 + idle;
    const rise = mix(0.98, 0.56, opened) + this.look.y * 0.06;
    const aim = mix(0.1, 1.05, opened);
    const at = new THREE.Vector3(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)).multiplyScalar(distance);
    at.y += aim;
    return {
      at,
      turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(-rise, turn, 0, 'YXZ')),
      lens: Math.tan(fov),
      shift: [room / width - 1, (lift - (this.side ? 0 : this.phone ? 40 : 88)) / height],
      exposure: 1,
    };
  }

  /** Moves everything along. True means it has not come to rest. `live` is for when somebody is reading. */
  update(time: number, dt: number, live: boolean): boolean {
    const goal = !live && this.peek ? 0.24 : this.target;
    const before = this.shown;
    this.shown = this.still ? goal : before + (goal - before) * (1 - Math.exp(-dt * 6.5));
    if (Math.abs(goal - this.shown) < 0.0005) this.shown = goal;
    this.look.x += (this.look.tx - this.look.x) * (1 - Math.exp(-dt * 4));
    this.look.y += (this.look.ty - this.look.y) * (1 - Math.exp(-dt * 4));

    if (live) {
      const here = Math.round(this.shown);
      for (const k of [here, here + 1, here - 1]) void this.build(k);
    }
    const lean = this.lean * LEAN;
    this.rest.rotation.x = lean;
    this.stand.visible = this.lip.visible = lean > 0.01;
    this.stand.scale.set(1, Math.max(0.001, STAND * Math.sin(lean)), Math.max(0.001, STAND * Math.cos(lean)));
    this.lip.scale.y = Math.max(0.001, 0.42 * this.lean);
    this.light();
    this.pose(this.shown, time);
    return this.shown !== before;
  }

  private light(): void {
    const p = this.shown;
    const page = blend(this.page, moods[Math.floor(p)]!, moods[Math.ceil(p)]!, smooth(p - Math.floor(p)));
    const { sun, from, sky, ground } = blend(this.now, this.room, page, this.share);
    this.sun.color.copy(sun);
    this.sun.position.copy(from);
    this.fill.color.copy(sky);
    this.fill.groundColor.copy(ground);
    this.spot.intensity = 0;
    this.now.table.copy(page.table);
  }
}
