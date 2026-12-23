import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import type { Vec } from '../../casa/plan';
import type { Probe } from '../../casa/probe';
import { bent, cushion, rod, turned } from '../../casa/shapes';
import { decal, lettering } from '../../casa/shell';
import type { Skin } from '../../casa/skins';
import type { Album } from '../records';
import { CREAM, DECK, EASEL, plan, PLAYER, SATIN, SLEEVE, STROBE } from '../plan';
import { sleeve } from '../sleeves';
import { made } from '../stuff';
import { Cover } from './covers';
import { TAKES, type Change, type Deck } from './deck';
import { ARM, PIVOT, PLATTER, REST } from './groove.ts';
import { THICK, Vinyl } from './vinyl';

/** How high the top of a record is above the deck, and the tube of the arm where it turns. */
export const SURFACE = 0.0206;
const HIGH = 0.0335;
/** How far the needle comes up, and how much of that is left when the arm rests. */
const [RISE, RESTING] = [0.0115, 0.0045];
/** The slide for the speed: where it is, and how far it goes to each side of the middle. */
export const FADER = { x: 0.203, z: 0.058, half: 0.054 } as const;
/** What can be pressed: where, and how large. */
export const KEYS = {
  start: { at: [-0.1985, 0.1485], size: [0.034, 0.034] },
  33: { at: [-0.1525, 0.1575], size: [0.021, 0.0105] },
  45: { at: [-0.1245, 0.1625], size: [0.021, 0.0105] },
} as const;
type Key = keyof typeof KEYS;
/** The small lever that lifts the arm. */
export const LEVER = { x: 0.187, z: -0.073 } as const;

const EBONY: Skin = { colour: '#191412', grain: 'mottled', depth: 0.08, gloss: 0.6 };
const RUBBER: Skin = { colour: '#141212', grain: 'mottled', depth: 0.12, gloss: 0.1 };
const IVORY: Skin = { colour: '#e9dcbd', grain: 'mottled', depth: 0.04, gloss: 0.5 };

const TURN = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1 while `t` goes from `a` to `b`, slowly at both ends. */
const soft = (t: number, a = 0, b = 1) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/* What is printed on the deck ------------------------------------------------------------------ */

/** Pixels per metre, and how large the deck is. */
const FINE = 3000;
const [WIDE, DEEP] = [PLAYER.wide - 0.024, PLAYER.deep - 0.024];

function print(): THREE.Texture {
  return lettering(WIDE * FINE, DEEP * FINE, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, WIDE * FINE, DEEP * FINE);
    // From here on in metres, from the middle of the player.
    g.scale(FINE, FINE);
    g.translate(WIDE / 2, DEEP / 2);
    // Seen from above, a picture that lies on something begins at the far end on the right.
    g.rotate(Math.PI);
    const ink = '#4b3322';
    const text = (t: string, x: number, y: number, size: number, style = '600') => {
      g.save();
      g.translate(x, y);
      // Letters do not come in thousandths of a metre.
      g.scale(size / 100, size / 100);
      g.font = `${style} 100px "EB Garamond Variable", Georgia, serif`;
      g.fillText(t, 0, 0);
      g.restore();
    };
    g.strokeStyle = g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const [inset, wide] of [[0.0062, 0.0008], [0.0078, 0.0003]] as const) {
      g.lineWidth = wide;
      g.beginPath();
      g.roundRect(-WIDE / 2 + inset, -DEEP / 2 + inset, WIDE - inset * 2, DEEP - inset * 2, 0.008);
      g.stroke();
    }
    // It is a little darker right next to the platter.
    const shade = g.createRadialGradient(PLATTER.x, PLATTER.z, PLATTER.r - 0.004, PLATTER.x, PLATTER.z, PLATTER.r + 0.02);
    shade.addColorStop(0, 'rgb(52 34 22 / 0.95)');
    shade.addColorStop(0.22, 'rgb(62 42 28 / 0.6)');
    shade.addColorStop(1, 'rgb(90 66 44 / 0)');
    g.fillStyle = shade;
    g.fillRect(-WIDE / 2, -DEEP / 2, WIDE, DEEP);
    for (const [x, z, r] of [[PIVOT.x, PIVOT.z, 0.029], [STROBE.x, STROBE.z, 0.0092], [-0.196, -0.143, 0.0191], [LEVER.x, LEVER.z, 0.005]] as const) {
      const under = g.createRadialGradient(x, z, r * 0.8, x, z, r + 0.007);
      under.addColorStop(0, 'rgb(60 40 26 / 0.75)');
      under.addColorStop(1, 'rgb(60 40 26 / 0)');
      g.fillStyle = under;
      g.fillRect(x - r - 0.01, z - r - 0.01, r * 2 + 0.02, r * 2 + 0.02);
    }
    // The slide, and by how many per cent it is off.
    g.fillStyle = '#1a1310';
    const { x, z, half } = FADER;
    g.beginPath();
    g.roundRect(x - 0.0016, z - half - 0.006, 0.0032, half * 2 + 0.012, 0.0016);
    g.fill();
    g.fillStyle = ink;
    for (let k = -8; k <= 8; k++) {
      const long = k % 4 ? 0.0032 : 0.0055;
      g.fillRect(x - 0.0112 - long, z + (k / 8) * half - 0.00025, long, 0.0005);
    }
    for (const [k, t] of [[-8, '−8'], [0, '0'], [8, '+8']] as const) text(t, x - 0.0225, z + (k / 8) * half, 0.0068);
    text('casa', 0.123, 0.1525, 0.026, 'italic 500');
    g.lineWidth = 0.0009;
    g.lineJoin = 'round';
    g.beginPath();
    for (const [dx, dy] of [[-5, 0], [0, -4.4], [5, 0], [3.7, 0], [3.7, 5], [-3.7, 5], [-3.7, 0], [-5, 0]] as const) g.lineTo(0.0865 + dx / 1000, 0.1525 + dy / 1000);
    g.stroke();
  });
}

/** What is written on something to press. */
const written = (size: readonly [number, number], ground: Skin, words: string[]) => lettering(size[0] * 12000, size[1] * 12000, (g) => {
  const [w, h] = [g.canvas.width, g.canvas.height];
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = ground === IVORY ? '#2c1d13' : '#4a3010';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = words.length > 1 ? 'italic 600 100px "EB Garamond Variable", Georgia, serif' : '600 118px "EB Garamond Variable", Georgia, serif';
  words.forEach((word, i) => g.fillText(word, w / 2, h * (0.53 + (i - (words.length - 1) / 2) * 0.27)));
});

/* The dots on the platter ---------------------------------------------------------------------- */

/** How many dots there are in each row, and how often the lamp lights up in a second. Right at the right speed, the next dot is where the last one was. */
const DOTS = { 33: 180, 45: 133 } as const;
const FLASH = 100;

const RIM = /* glsl */ `
{
  float around = atan(vWorld.x - uCentre.x, vWorld.z - uCentre.y) / 6.28318, up = vUp * 2.;
  bool top = up > 1.;
  float many = top ? ${DOTS[33].toFixed(1)} : ${DOTS[45].toFixed(1)}, turn = top ? uDots.x : uDots.y;
  float wide = 6.28318 * ${PLATTER.r.toFixed(4)} / many, high = uCentre.z * .5;
  vec2 p = vec2((fract(around * many + turn) - .5) * wide, (fract(up) - .5) * high);
  float apart = fwidth(p.y) + fwidth(vWorld.x) + fwidth(vWorld.z);
  float dot_ = calm(length(p), .0015, max(apart, 1e-5));
  // Without the lamp they are a blur as soon as it turns.
  vec3 toLamp = vec3(uLamp.x - vWorld.x, 0., uLamp.y - vWorld.z);
  float near = uDots.w * exp(-dot(toLamp, toLamp) * 900.);
  float seen = mix(dot_, .42, uDots.z * (1. - .85 * clamp(near * 2., 0., 1.)));
  diffuseColor.rgb *= mix(.5, 1.12, seen);
  lamp = vec3(1.9, .42, .1) * near * (.12 + .88 * dot_);
}`;

/* Everything --------------------------------------------------------------------------------- */

export class Turntable {
  readonly group = new THREE.Group();
  readonly vinyl: Vinyl;
  /** Somebody shows the record around: where it is, and which way up. */
  private pose = new THREE.Group();
  private spin = new THREE.Group();
  private arm = new THREE.Group();
  private keys = {} as Record<Key, THREE.Object3D>;
  /** How far each of them is pressed, from 0 to 1. */
  readonly pressed: Record<Key, number> = { start: 0, 33: 0, 45: 0 };
  private lever = new THREE.Group();
  private fader = new THREE.Group();
  private lights: Record<'33' | '45' | 'strobe', THREE.MeshBasicMaterial>;
  private dots = { value: new THREE.Vector4() };
  private card = new THREE.Group();
  private cover: Cover;
  /** Where the record is inside its sleeve, right above it, and on the platter. In between it takes a way through a few more points. */
  private way: THREE.CatmullRomCurve3;
  private upright = new THREE.Quaternion();
  private flat = new THREE.Quaternion();

  /** `changed` gets called when something has changed by itself, like a picture that took a while to arrive. */
  constructor(scene: THREE.Scene, private lit: Probe, easel: Probe, changed: () => void) {
    this.vinyl = new Vinyl(lit);
    this.cover = new Cover(changed);
    const { group } = this;
    group.position.set(PLAYER.x, DECK, PLAYER.z);
    scene.add(group);

    const deck = plan.boxes.findIndex((b) => b.tag === 'deck');
    const top = new THREE.Mesh(decal(plan, deck, 'Y', [0, 0, 1, 1], 0.0002), made({ skin: CREAM, map: print() }));
    top.receiveShadow = true;
    scene.add(top);

    group.add(this.platter());
    this.pose.add(this.spin.add(this.vinyl.group));
    group.add(this.pose);
    this.arm.position.set(PIVOT.x, HIGH, PIVOT.z);
    this.arm.rotation.order = 'YXZ';
    this.arm.add(this.tube());
    group.add(this.arm);
    this.lights = this.controls();

    // The sleeve on its stand. It turns around its middle, so what it stands on is half its height lower.
    const { card } = this;
    card.add(new THREE.Mesh(sleeve(), made({ map: this.cover.map, lit: easel })));
    card.children[0]!.castShadow = card.children[0]!.receiveShadow = true;
    card.position.set(EASEL.x - PLAYER.x, EASEL.y - DECK, EASEL.z - PLAYER.z);
    card.rotation.set(-EASEL.lean, EASEL.turn, 0, 'YXZ');
    group.add(card);
    card.updateMatrixWorld(true);
    const inside = (up: number) => new THREE.Vector3(0, SLEEVE / 2 + up, -0.00175).applyMatrix4(card.matrix);
    this.way = new THREE.CatmullRomCurve3([
      inside(0), inside(0.17), inside(0.33), new THREE.Vector3(-0.27, 0.37, -0.02), new THREE.Vector3(-0.08, 0.17, 0.02), new THREE.Vector3(PLATTER.x, 0.06, PLATTER.z), new THREE.Vector3(PLATTER.x, SURFACE - THICK / 2, PLATTER.z),
    ], false, 'centripetal');
    this.upright.copy(card.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  }

  private platter(): THREE.Object3D {
    const { lit } = this;
    const it = new THREE.Group();
    it.position.set(PLATTER.x, 0, PLATTER.z);
    const rings: [number, number][] = [];
    for (let r = 0.146; r > 0.058; r -= 0.0128) rings.push([r, 0.0189], [r - 0.0018, 0.0181], [r - 0.0042, 0.0181], [r - 0.006, 0.0189]);
    const [low, high] = [0.0034, 0.0144];
    const body = new Parts()
      .add(turned([[0.15, 0.0012], [0.1552, 0.0024], [PLATTER.r, low]], 128), 'steel')
      .add(turned([[PLATTER.r, high], [0.1553, 0.0156], [0.1518, 0.0163], [0.1512, 0.0161]], 128), 'steel')
      .add(turned([[0.1512, 0.0161], [0.1511, 0.0181], [0.1498, 0.0189], ...rings, [0.052, 0.0189], [0.0505, 0.0181], [0, 0.0181]], 96), RUBBER)
      .add(turned([[0.0034, 0.0181], [0.0034, 0.0268], [0.0026, 0.0286], [0.001, 0.0294], [0, 0.0295]], 18), 'steel')
      .mesh(made({ lit }));
    const rim = new THREE.CylinderGeometry(PLATTER.r, PLATTER.r, high - low, 160, 1, true).translate(0, (low + high) / 2, 0);
    const steel = made({ skin: 'steel', lit });
    const [before, key] = [steel.onBeforeCompile, steel.customProgramCacheKey];
    const place = {
      uCentre: { value: new THREE.Vector3(PLAYER.x + PLATTER.x, PLAYER.z + PLATTER.z, high - low) },
      uLamp: { value: new THREE.Vector2(PLAYER.x + STROBE.x, PLAYER.z + STROBE.z) },
      uDots: this.dots,
    };
    steel.onBeforeCompile = (shader, renderer) => {
      before.call(steel, shader, renderer);
      Object.assign(shader.uniforms, place);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <project_vertex>', '#include <project_vertex>\nvUp = uv.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vUp;\nuniform vec3 uCentre;\nuniform vec2 uLamp;\nuniform vec4 uDots;')
        .replace('vec4 made =', `vec3 lamp = vec3(0.);\n${RIM}\nvec4 made =`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse += lamp;');
    };
    steel.customProgramCacheKey = () => `${key.call(steel)} dots`;
    it.add(body, new THREE.Mesh(rim, steel));
    return it;
  }

  /** The arm. Its middle is what it turns around, and it points at the visitor. */
  private tube(): THREE.Object3D {
    const it = new Parts();
    // The shell at the end stands at an angle, so that the needle always lies along the groove.
    const askew = 0.41;
    const back: Vec = [Math.sin(askew) * 0.044, 0, ARM - Math.cos(askew) * 0.044];
    const head = (g: THREE.BufferGeometry) => g.rotateY(-askew).translate(0, 0, ARM);
    const down = SURFACE - HIGH;
    it.add(bent([[0, 0, 0.008], [0, 0, 0.05], [0.0022, 0, 0.09], [0.012, 0, 0.128], [0.0226, 0, 0.16], [0.0256, 0, 0.186], back], 0.0043, 52, 12), 'steel', 2);
    it.add(rod([0, 0, 0.01], [0, 0, 0.034], 0.0062, 18), 'steel', 2);
    it.add(rod([0, 0, 0.0335], [0, 0, 0.0352], 0.0068, 18), 'brass', 2);
    it.add(head(rod([0, 0, -0.049], [0, 0, -0.0375], 0.0056, 16)), 'steel', 2);
    it.add(head(rod([0, 0, -0.0385], [0, 0, -0.036], 0.0064, 16)), 'brass', 2);
    it.add(head(cushion(0.0182, 0.0032, 0.045, 0.0014, 2).translate(0, -0.0006, -0.0145)), EBONY, 2);
    it.add(head(cushion(0.0146, 0.0088, 0.0235, 0.0012, 2).translate(0, down + 0.0064, -0.0075)), 'brass', 2);
    it.add(head(rod([0, down + 0.0026, -0.0085], [0, down, 0], 0.0007, 6, 0.0003)), 'steel', 2);
    it.add(head(bent([[0.008, -0.0006, -0.004], [0.0125, -0.0004, -0.002], [0.0165, 0.0016, 0.002], [0.019, 0.0052, 0.005]], 0.0009, 12, 6)), 'steel', 2);
    // What holds it, and what weighs as much as all of that on the other side.
    it.add(rod([-0.0125, 0, 0], [0.0125, 0, 0], 0.0034, 14), 'steel', 0);
    for (const s of [-1, 1]) it.add(cushion(0.0044, 0.019, 0.0125, 0.0018, 2).translate(s * 0.0131, -0.0035, 0), 'steel', 1);
    it.add(turned([[0.0142, -0.0126], [0.0142, -0.0096], [0.0125, -0.0085], [0, -0.0085]], 24), EBONY);
    it.add(new THREE.SphereGeometry(0.0078, 18, 12), 'steel');
    it.add(rod([0, 0, 0], [0, 0, -0.066], 0.0039, 12), 'steel', 2);
    it.add(new THREE.LatheGeometry([[0.004, -0.0268], [0.0132, -0.0268], [0.0136, -0.0262], [0.0136, -0.0216], [0.0128, -0.021], [0.004, -0.021]].map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateX(Math.PI / 2), EBONY, 2);
    it.add(new THREE.LatheGeometry([[0.004, -0.0605], [0.0135, -0.0605], [0.0152, -0.059], [0.0156, -0.057], [0.0156, -0.031], [0.0148, -0.0288], [0.0132, -0.0274], [0.004, -0.0274]].map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateX(Math.PI / 2), 'steel', 2);
    return it.mesh(made({ lit: this.lit }));
  }

  /** Everything somebody can press or push, and the small lamps next to it. */
  private controls(): Record<'33' | '45' | 'strobe', THREE.MeshBasicMaterial> {
    const { group, lit } = this;
    const all = made({ lit });
    for (const [name, { at, size }] of Object.entries(KEYS)) {
      const large = name === 'start';
      const high = large ? 0.0075 : 0.0058;
      const key = new Parts().add(cushion(size[0], high * 2, size[1], large ? 0.0026 : 0.0018, 3), large ? SATIN : IVORY, 0).mesh(all);
      const skin = large ? SATIN : IVORY;
      const top = new THREE.Mesh(new THREE.PlaneGeometry(size[0] - 0.005, size[1] - 0.0034).rotateX(-Math.PI / 2).translate(0, high + 0.00012, 0), made({ skin, map: written([size[0] - 0.005, size[1] - 0.0034], skin, large ? ['start', 'stop'] : [name]), lit }));
      key.add(top);
      const it = new THREE.Group().add(key);
      it.position.set(at[0], 0, at[1]);
      // A dark gap all around it.
      const gap = new Parts().add(cushion(size[0] + 0.0022, 0.0012, size[1] + 0.0022, 0.0005, 2), EBONY, 0).mesh(all);
      gap.position.copy(it.position);
      this.keys[name as Key] = key;
      group.add(it, gap);
    }
    this.lever.position.set(LEVER.x, 0.012, LEVER.z);
    this.lever.add(new Parts().add(rod([0, 0, -0.004], [0, 0, 0.026], 0.0017, 10), 'steel', 2).add(rod([0, 0, 0.0245], [0, 0, 0.0365], 0.0032, 14), EBONY, 2).add(rod([-0.0035, 0, 0], [0.0035, 0, 0], 0.0034, 12), 'steel', 0).mesh(all));
    const foot = new Parts().add(turned([[0.0052, 0], [0.0052, 0.004], [0.004, 0.005], [0.004, 0.013], [0.003, 0.0142], [0, 0.0142]], 16), 'steel').mesh(all);
    foot.position.set(LEVER.x, 0, LEVER.z);
    this.fader.add(new Parts()
      .add(cushion(0.0205, 0.0085, 0.0115, 0.0022, 3).translate(0, 0.0058, 0), SATIN, 0)
      .box([-0.0085, 0.0099, -0.00055], [0.0085, 0.0103, 0.00055], EBONY).mesh(all));
    group.add(this.lever, foot, this.fader);
    const lights = {} as Record<'33' | '45' | 'strobe', THREE.MeshBasicMaterial>;
    const glow = (name: '33' | '45' | 'strobe', g: THREE.BufferGeometry, at: Vec) => {
      const it = new THREE.Mesh(g, (lights[name] = new THREE.MeshBasicMaterial()));
      it.position.set(...at);
      group.add(it);
    };
    for (const k of ['33', '45'] as const) glow(k, new THREE.SphereGeometry(0.0013, 10, 6), [KEYS[k].at[0], 0.0006, KEYS[k].at[1] + 0.0078]);
    // The strobe looks at the platter.
    const way = Math.atan2(PLATTER.x - STROBE.x, PLATTER.z - STROBE.z);
    glow('strobe', new THREE.CylinderGeometry(0.0079, 0.0079, 0.0068, 10, 1, true, way - 0.55, 1.1), [STROBE.x, 0.0108, STROBE.z]);
    return lights;
  }

  /** Where the record is on its way out of the sleeve: 0 is inside, and 1 is on the platter. */
  private fly(t: number, side: number): void {
    const { pose } = this;
    this.way.getPointAt(Math.min(1, Math.max(0, t)), pose.position);
    pose.quaternion.slerpQuaternions(this.upright, this.flat, soft(t, 0.42, 0.86));
    this.vinyl.group.rotation.x = side * Math.PI;
  }

  /** Where somebody who looks that way hits the sleeve: across from its middle, and up from its lower edge. */
  sleeveAt(from: THREE.Vector3, way: THREE.Vector3): THREE.Vector3 | null {
    if (!this.card.visible) return null;
    const back = new THREE.Matrix4().copy(this.card.matrixWorld).invert();
    const [p, q] = [from.clone().applyMatrix4(back), way.clone().transformDirection(back)];
    return q.z < 0 ? p.addScaledVector(q, -p.z / q.z) : null;
  }

  private exchange({ from, to, gone }: Change): void {
    if (from && to && from.album === to.album) {
      const t = gone / TAKES.over;
      this.fly(1, 0);
      this.pose.position.y += 0.2 * (soft(t, 0, 0.42) - soft(t, 0.6, 1));
      this.vinyl.group.rotation.x = (from.side + (to.side - from.side) * soft(t, 0.18, 0.82)) * Math.PI;
      return;
    }
    const back = from ? TAKES.back : 0;
    if (gone < back) return this.fly(1 - soft(gone / back), from!.side);
    // Somebody holds up the next one. While the sleeve is seen from its edge, it becomes another.
    const t = (gone - back) / TAKES.out;
    const card = Math.min(1, t / 0.28);
    if ((card >= 0.5 || !from) && to) this.show(to.album);
    this.card.rotation.y = EASEL.turn + (card < 0.5 ? soft(card * 2) : soft(card * 2 - 1) - 1) * (Math.PI / 2);
    this.card.visible = card < 0.5 ? !!from : !!to;
    if (to) this.fly(soft(t, 0.26, 1), to.side);
  }

  private show(album: Album): void {
    this.vinyl.dress(album);
    void this.cover.show(album);
  }

  /** Puts everything where it is at this moment. */
  set(deck: Deck, seconds: number, dt: number, near: number): void {
    const { state, change, disc } = deck;
    this.card.rotation.y = EASEL.turn;
    if (change) this.exchange(change);
    else if (disc) {
      this.show(disc.album);
      this.fly(1, disc.side);
    }
    this.pose.visible = !!(disc || (change && (change.from || change.to)));
    this.card.visible = this.pose.visible && this.card.visible;
    this.spin.rotation.y = -TURN * (state.record % 1);

    // When it rests, it lies a little lower than it has to be to clear the record.
    const up = state.lift * mix(RISE, RESTING, soft(REST + 0.12 - state.swing, 0, 0.12));
    this.arm.rotation.y = -state.swing;
    this.arm.rotation.x = -Math.asin(up / ARM);
    this.lever.rotation.x = -mix(-0.12, 0.42, state.down || state.lower ? state.lift : 1);

    for (const [name, key] of Object.entries(this.keys)) {
      const chosen = name === String(state.rpm);
      const goal = this.pressed[name as Key] || (chosen ? 0.45 : 0);
      key.position.y += (-goal * (name === 'start' ? 0.0028 : 0.0034) - key.position.y) * Math.min(1, dt * 26);
    }
    this.fader.position.set(FADER.x, 0, FADER.z + (state.pitch / 8) * FADER.half);

    const lamp = (it: THREE.MeshBasicMaterial, on: number, r: number, g: number, b: number) => it.color.setRGB(0.05 + r * on, 0.03 + g * on, 0.02 + b * on);
    lamp(this.lights[33], state.rpm === 33 ? 1 : 0, 2.6, 0.7, 0.14);
    lamp(this.lights[45], state.rpm === 45 ? 1 : 0, 2.6, 0.7, 0.14);
    const strobe = state.on ? 1 : Math.min(1, state.spin * 3);
    lamp(this.lights.strobe, strobe, 3.2, 0.72, 0.16);
    // While it turns slowly every dot can be seen, and later on only those in the light of the lamp.
    const fast = soft(state.spin, 0.02, 0.14);
    const flash = fast > 0.5 ? FLASH * seconds : 0;
    this.dots.value.set((DOTS[33] * state.platter - flash) % 1, (DOTS[45] * state.platter - flash * 0.9975) % 1, fast, strobe * (0.35 + 0.65 * near));
  }
}
