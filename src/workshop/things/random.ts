import * as THREE from 'three';
import { dice } from '../../lib/dice';
import { Parts } from '../../casa/parts';
import { ball, rod, turned } from '../../casa/shapes';
import { bump, ease, Picture, Run, Spring, type Gadget } from '../../casa/gadget';
import { made, probe } from '../stuff';

/** The number that came out. */
export type RandomNews = { drawn: string };

const R = 0.15;
const UP = 0.3;
const SMALL = 0.0185;
const MANY = 22;
const COLOURS = ['#f1e4c6', '#f1e4c6', '#c8452f', '#e0aa3e', '#3f6b57', '#2d5673'];

/** A drum full of balls, as they used to have it at the fair. */
export function random(): Gadget<RandomNews> {
  const group = new THREE.Group();
  const lit = probe('random');
  const skin = made({ lit });
  const still = new Parts();
  still.box([-0.23, 0, -0.13], [0.23, 0.02, 0.17], 'walnut').box([-0.22, 0.02, -0.12], [0.22, 0.032, 0.16], 'panel');
  for (const s of [-1, 1]) {
    still.add(turned([[0.03, 0], [0.032, 0.008], [0.018, 0.02], [0.014, 0.05], [0.017, 0.12], [0.012, 0.2], [0.018, 0.23], [0.02, 0.262], [0.014, 0.28], [0, 0.285]], 24).translate(s * 0.188, 0.032, 0), 'walnut');
    still.add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 20).rotateZ(Math.PI / 2).translate(s * 0.188, UP, 0), 'brass');
  }
  // The trough the winner rolls into.
  still.box([-0.06, 0.032, 0.075], [-0.052, 0.062, 0.155], 'walnut').box([0.052, 0.032, 0.075], [0.06, 0.062, 0.155], 'walnut').box([-0.06, 0.032, 0.147], [0.06, 0.058, 0.155], 'walnut').box([-0.06, 0.032, 0.075], [0.06, 0.05, 0.083], 'walnut');
  group.add(still.mesh(skin));

  const cage = new THREE.Group();
  cage.position.y = UP;
  const wires = new Parts();
  for (let i = 0; i < 9; i++) wires.add(new THREE.TorusGeometry(R, 0.0016, 6, 56).rotateX((i / 9) * Math.PI).rotateY(0), 'brass');
  for (const x of [-0.105, -0.055, 0, 0.055, 0.105]) wires.add(new THREE.TorusGeometry(Math.sqrt(R ** 2 - x ** 2), x ? 0.0014 : 0.0026, 6, 56).rotateY(Math.PI / 2).translate(x, 0, 0), 'brass');
  for (const s of [-1, 1]) wires.add(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 24).rotateZ(Math.PI / 2).translate(s * (R - 0.004), 0, 0), 'brass').add(rod([s * R, 0, 0], [s * 0.21, 0, 0], 0.006, 10), 'brass');
  // The crank.
  wires.add(rod([0.216, 0, 0], [0.216, -0.075, 0], 0.006, 10), 'brass').add(ball(0.01, 12, 8).translate(0.216, 0, 0), 'brass').add(rod([0.216, -0.075, 0], [0.232, -0.075, 0], 0.005, 10), 'brass');
  wires.add(turned([[0.008, 0], [0.0105, 0.004], [0.0125, 0.01], [0.0128, 0.016], [0.0118, 0.024], [0.0112, 0.03], [0.0118, 0.036], [0.0136, 0.042], [0.0142, 0.047], [0.013, 0.052], [0.009, 0.0552], [0, 0.0562]], 28).rotateZ(-Math.PI / 2).translate(0.23, -0.075, 0), 'oxblood');
  cage.add(wires.mesh(skin));
  group.add(cage);

  // The balls inside really fall, roll and bump into each other.
  const roll = dice(7);
  const at = Array.from({ length: MANY }, () => new THREE.Vector3((roll() - 0.5) * 0.12, -0.09 + roll() * 0.12, (roll() - 0.5) * 0.12));
  const go = at.map(() => new THREE.Vector3());
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(SMALL, 18, 12), made({ colour: '#ffffff', lit }), MANY);
  at.forEach((_, i) => balls.setColorAt(i, new THREE.Color(COLOURS[i % COLOURS.length]!)));
  balls.position.y = UP;
  balls.castShadow = balls.receiveShadow = true;
  balls.frustumCulled = false;
  group.add(balls);
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const wall = R - SMALL - 0.002;
  const fall = (dt: number, speed: number): boolean => {
    const steps = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      at.forEach((p, i) => {
        const u = go[i]!;
        u.y -= 9.8 * 0.6 * h;
        p.addScaledVector(u, h);
        const far = p.length();
        if (far > wall) {
          v.copy(p).divideScalar(far);
          p.copy(v).multiplyScalar(wall);
          const into = u.dot(v);
          if (into > 0) u.addScaledVector(v, -into * 1.35);
          // The wires take the balls along.
          v.set(0, -p.z * speed, p.y * speed);
          u.lerp(v, Math.min(1, h * 9));
        }
      });
      for (let i = 0; i < MANY; i++)
        for (let j = i + 1; j < MANY; j++) {
          v.subVectors(at[j]!, at[i]!);
          const near = v.length();
          if (near >= SMALL * 2 || near === 0) continue;
          v.divideScalar(near);
          const push = (SMALL * 2 - near) / 2;
          at[i]!.addScaledVector(v, -push);
          at[j]!.addScaledVector(v, push);
          const hit = (go[i]!.dot(v) - go[j]!.dot(v)) * 0.62;
          if (hit > 0) {
            go[i]!.addScaledVector(v, -hit);
            go[j]!.addScaledVector(v, hit);
          }
        }
      for (const u of go) u.multiplyScalar(1 - 1.4 * h);
    }
    at.forEach((p, i) => balls.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
    balls.instanceMatrix.needsUpdate = true;
    return go.some((u) => u.lengthSq() > 4e-4);
  };
  for (let i = 0; i < 90; i++) fall(0.016, 0);

  // The one that comes out, with the number on it.
  const face = new Picture(1024, 512, (g, w, h) => {
    g.fillStyle = '#f4e9cd';
    g.fillRect(0, 0, w, h);
  });
  const big = 0.046;
  const winner = new THREE.Mesh(new THREE.SphereGeometry(big, 40, 26), made({ map: face.map, lit }));
  winner.castShadow = winner.receiveShadow = true;
  winner.visible = false;
  group.add(winner);
  const draw = (text: string) =>
    face.draw((g, w, h) => {
      g.fillStyle = '#f4e9cd';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c8452f';
      g.fillRect(0, 0, w, h * 0.16);
      g.fillRect(0, h * 0.84, w, h * 0.16);
      g.fillStyle = '#23160d';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const size = Math.min(h * 0.46, (w * 0.62) / Math.max(1.6, text.length * 0.5));
      g.font = `600 ${size}px "EB Garamond Variable", Garamond, serif`;
      // The number is on the front, which is a quarter of the way around.
      for (const x of [0.25, 0.75]) g.fillText(text, w * x, h * 0.52);
    });
  const path = new THREE.CatmullRomCurve3([[0, UP - R + 0.05, 0.02], [0, UP - R - 0.02, 0.05], [0, 0.12, 0.085], [0, 0.05 + big, 0.112]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));

  const spin = new Spring(0, 0.9);
  const run = new Run(2.5);
  let awake = false;
  let rolling = false;
  return {
    group,
    look: { at: [0.01, 0.24, 0.02], wide: 0.56, high: 0.54, nod: 0.12 },
    reach: (on) => (awake = on),
    hear({ drawn }) {
      winner.visible = false;
      run.start();
      draw(drawn);
    },
    update(_, dt) {
      const running = run.step(dt);
      const goal = running && run.at < 0.62 ? 9 : awake ? 2.2 : 0;
      spin.speed += (goal - spin.speed) * Math.min(1, dt * 4);
      cage.rotation.x += spin.speed * dt;
      const turning = Math.abs(spin.speed) > 0.02;
      if (turning || rolling) rolling = fall(dt, spin.speed);
      if (running && run.at > 0.6) {
        const t = ease(Math.min(1, (run.at - 0.6) / 0.34));
        winner.visible = true;
        path.getPointAt(t, winner.position);
        winner.position.y += bump(run.at, 0.9, 1) * 0.004;
        winner.rotation.x = -(1 - t) * 7;
      }
      return running || turning || rolling;
    },
  };
}
