import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import { Parts } from '../../casa/parts';
import { ball, cushion, rod, turned } from '../../casa/shapes';
import { enamel, Picture, Spring, type Gadget } from '../../casa/gadget';
import { SCREEN, SPOTS } from '../plan';
import { air, made, probe } from '../stuff';

/** How far along it is, from 0 to 1. Null when there is nothing to do. */
export type ConvertNews = { done: number | null; picture?: { it: CanvasImageSource; w: number; h: number } };

const BODY = enamel('#3f4a42', 0.42);

/** A reel with holes in it, lying in x and y. */
export function reel(r: number): THREE.BufferGeometry {
  const shape = new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    shape.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.2, 0, Math.PI * 2));
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.0016, bevelEnabled: false, curveSegments: 40 });
}

/** The leader before a film: a circle, a cross, a number that counts down, and a hand that goes around. */
function leader(g: CanvasRenderingContext2D, w: number, h: number, done: number | null, seconds: number): void {
  g.fillStyle = '#efe3c4';
  g.fillRect(0, 0, w, h);
  const [x, y] = [w / 2, h / 2];
  const turn = done === null ? (seconds % 1) * Math.PI * 2 : done * Math.PI * 2;
  g.fillStyle = 'rgb(60 40 24 / .3)';
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, w, -Math.PI / 2, -Math.PI / 2 + turn);
  g.fill();
  g.strokeStyle = g.fillStyle = '#2a1b11';
  g.lineWidth = w * 0.005;
  g.beginPath();
  g.moveTo(0, y);
  g.lineTo(w, y);
  g.moveTo(x, 0);
  g.lineTo(x, h);
  g.stroke();
  for (const r of [0.36, 0.41]) {
    g.beginPath();
    g.arc(x, y, h * r, 0, 7);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${h * 0.56}px "EB Garamond Variable", Garamond, serif`;
  g.fillText(done === null ? String(3 - (Math.floor(seconds) % 3)) : String(Math.round(done * 100)), x, y + h * 0.03);
}

/** A film projector, and the little screen it throws its picture on. */
export function convert(): Gadget<ConvertNews> {
  const group = new THREE.Group();
  const lit = probe('convert');
  const skin = made({ lit });
  // The projector looks at its screen, and the screen at the visitor.
  const spot = SPOTS.convert;
  const local = new THREE.Vector3(SCREEN.at[0] - spot.at[0], 0, SCREEN.at[2] - spot.at[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), -spot.turn);
  const machine = new THREE.Group();
  machine.rotation.y = Math.atan2(local.z, -local.x);
  group.add(machine);

  const still = new Parts();
  still.add(cushion(0.3, 0.026, 0.17, 0.01, 3).translate(0, 0.021, 0), BODY);
  for (const x of [-0.12, 0.12]) for (const z of [-0.06, 0.06]) still.add(new THREE.CylinderGeometry(0.012, 0.014, 0.01, 14).translate(x, 0.004, z), 'iron');
  still.add(cushion(0.2, 0.2, 0.1, 0.016, 4).translate(0.012, 0.13, -0.012), BODY).add(cushion(0.1, 0.13, 0.12, 0.02, 4).translate(0.08, 0.13, -0.006), BODY);
  for (let i = 0; i < 6; i++) still.box([0.05, 0.085 + i * 0.016, 0.0535], [0.112, 0.091 + i * 0.016, 0.056], 'iron');
  // The lens, in three steps.
  still.add(turned([[0.026, 0], [0.026, 0.03], [0.022, 0.032], [0.022, 0.056], [0.027, 0.058], [0.027, 0.09], [0.021, 0.092]], 30).rotateZ(Math.PI / 2).translate(-0.085, 0.135, 0.012), 'brass');
  // Arms for the reels, rollers for the film, and knobs.
  const [front, back] = [[-0.115, 0.36], [0.115, 0.36]] as const;
  still.add(rod([-0.06, 0.215, -0.012], [front[0], front[1], -0.012], 0.009, 12), 'steel').add(rod([0.06, 0.215, -0.012], [back[0], back[1], -0.012], 0.009, 12), 'steel');
  for (const [x, y] of [[-0.052, 0.196], [-0.052, 0.076], [-0.02, 0.21]] as const) still.add(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 20).rotateX(Math.PI / 2).translate(x, y, 0.05), 'steel');
  still.add(turned([[0.02, 0], [0.022, 0.006], [0.018, 0.014], [0, 0.015]], 24).rotateX(Math.PI / 2).translate(0.0, 0.085, 0.038), 'brass').add(turned([[0.012, 0], [0.013, 0.006], [0, 0.012]], 18).rotateX(Math.PI / 2).translate(-0.022, 0.16, 0.038), 'oxblood');
  still.box([-0.075, 0.1, 0.038], [-0.03, 0.172, 0.05], 'steel');
  // Film, from one reel to the other past the lens.
  const film = enamel('#2a1d16', 0.6);
  const strip = (a: [number, number], b: [number, number]) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    still.add(new THREE.BoxGeometry(long, 0.0012, 0.016).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.05), film);
  };
  strip([front[0] + 0.062, front[1] - 0.02], [-0.04, 0.2]);
  strip([-0.064, 0.19], [-0.064, 0.08]);
  strip([-0.05, 0.065], [0.06, 0.24]);
  strip([0.06, 0.24], [back[0] - 0.05, back[1] - 0.05]);
  machine.add(still.mesh(skin));

  const reels = [front, back].map(([x, y], i) => {
    const it = new THREE.Group();
    it.position.set(x, y, 0.04);
    const r = 0.108;
    it.add(new Parts().add(reel(r).translate(0, 0, -0.001), 'steel').add(reel(r).rotateZ(0.2).translate(0, 0, 0.0185), 'steel').add(new THREE.CylinderGeometry(i ? 0.05 : 0.08, i ? 0.05 : 0.08, 0.016, 44).rotateX(Math.PI / 2).translate(0, 0, 0.0092), film).add(new THREE.CylinderGeometry(0.013, 0.013, 0.034, 20).rotateX(Math.PI / 2).translate(0, 0, 0.008), 'brass').add(ball(0.006, 10, 8).translate(0, 0, 0.027), 'brass').mesh(skin));
    machine.add(it);
    return it;
  });

  // The screen, on a stand of its own.
  const stand = new THREE.Group();
  stand.position.copy(local);
  stand.rotation.y = SCREEN.turn - spot.turn;
  const { wide, high, up } = SCREEN;
  const s = new Parts();
  s.add(rod([0, 0.02, -0.012], [0, up + high + 0.02, -0.012], 0.006, 12), 'brass').add(turned([[0.07, 0], [0.072, 0.006], [0.02, 0.014], [0.008, 0.024]], 26).translate(0, 0, -0.012), 'brass');
  s.add(rod([-wide / 2 - 0.02, up + high + 0.012, -0.004], [wide / 2 + 0.02, up + high + 0.012, -0.004], 0.009, 14), 'panel').add(rod([-wide / 2 - 0.012, up - 0.01, -0.002], [wide / 2 + 0.012, up - 0.01, -0.002], 0.007, 14), 'panel');
  s.box([-wide / 2, up, -0.003], [wide / 2, up + high, -0.001], 'paper');
  stand.add(s.mesh(skin));
  const shown = new Picture(640, 480, (g, w, h) => leader(g, w, h, null, 0));
  const light = new Bright({ map: shown.map, transparent: true, opacity: 0 });
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(wide - 0.05, high - 0.045).translate(0, up + high / 2, 0.0008), light);
  stand.add(picture);
  group.add(stand);

  // The beam in between: a pyramid of dusty light.
  const lens = new THREE.Vector3(-0.18, 0.135, 0.012).applyAxisAngle(new THREE.Vector3(0, 1, 0), machine.rotation.y);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector3((x! * (wide - 0.05)) / 2, up + high / 2 + (y! * (high - 0.045)) / 2, 0.002).applyAxisAngle(new THREE.Vector3(0, 1, 0), stand.rotation.y).add(stand.position));
  const beamShape = new THREE.BufferGeometry().setFromPoints(corners.flatMap((c, i) => [lens, c, corners[(i + 1) % 4]!]));
  beamShape.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap(() => [0, 0, 1, 0, 1, 1]), 2));
  const dust = new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uOn; varying vec2 vUv; void main() { gl_FragColor = vec4(vec3(1., .86, .6) * uOn * .11 * pow(1. - vUv.x * .86, 1.6), 1.); }',
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, transparent: true,
  });
  const beam = new THREE.Mesh(beamShape, dust);
  beam.renderOrder = 3;
  group.add(beam);
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.019, 24).rotateY(-Math.PI / 2).translate(-0.178, 0.135, 0.012), new Bright({ color: '#1a1410' }));
  machine.add(eye);

  const on = new Spring(30, 11);
  let done: number | null = null;
  let own = false;
  let speed = 0;
  let reached = false;
  let drawn = 0;
  let still_ = 0;
  return {
    group,
    look: { at: [local.x * 0.42, 0.27, local.z * 0.42], wide: 0.98, high: 0.62, nod: 0.12, turn: 0.1 },
    reach: (v) => (reached = v),
    hear(news) {
      done = news.done;
      if (news.picture) {
        const { it, w, h } = news.picture;
        shown.show(it, w, h, '#1d130c');
        own = true;
        still_ = 6;
      }
      if (done !== null) own = false;
    },
    update(seconds, dt) {
      still_ = Math.max(0, still_ - dt);
      const busy = done !== null;
      const running = busy || reached;
      on.goal = running || own ? 1 : 0;
      const moving = on.step(dt);
      speed += ((running ? 5.5 : 0) - speed) * Math.min(1, dt * 3);
      const turning = Math.abs(speed) > 0.03;
      reels.forEach((r, i) => (r.rotation.z += speed * dt * (i ? 1.5 : 1)));
      if (running && !own && seconds - drawn > 0.08) {
        drawn = seconds;
        shown.draw((g, w, h) => leader(g, w, h, done, seconds));
      }
      // Old bulbs are never quite steady.
      const glow = on.at * (turning ? 0.93 + 0.07 * Math.sin(seconds * 47) * Math.sin(seconds * 31) : 1);
      light.opacity = glow;
      light.color.setScalar(1.05 * glow);
      dust.uniforms.uOn!.value = glow;
      eye.material.color.setRGB(0.05 + 2.4 * glow, 0.04 + 2 * glow, 0.03 + 1.3 * glow);
      air.uLight.value[3]!.setRGB(0.95, 0.8, 0.55).multiplyScalar(glow * 0.8);
      return moving || turning || running;
    },
  };
}
