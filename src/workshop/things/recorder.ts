import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { ball, cushion, ring, rod, stepped, turned } from '../../casa/shapes';
import { enamel, Run, Spring, type Gadget } from '../../casa/gadget';
import { made, probe } from '../stuff';

/** Whether something is being recorded at the moment. */
export type RecorderNews = { on: 'recording' | 'paused' | 'off' };

const TIN = enamel('#1f1b18', 0.5);
/** The middle of the camera, and how high its lens is. */
const [X, UP] = [0.085, 0.162];
const MIC = -0.172;

/** A camera with a crank, and a microphone that hangs in springs. Its lamp is red as long as something is being recorded. */
export function recorder(): Gadget<RecorderNews> {
  const group = new THREE.Group();
  const lit = probe('recorder');
  const skin = made({ lit });
  const still = new Parts();
  // The camera: a box of wood with brass at its edges, on a plate.
  still.add(cushion(0.2, 0.016, 0.25, 0.005, 2).translate(X, 0.046, 0), 'iron');
  still.add(turned([[0.07, 0], [0.072, 0.006], [0.05, 0.012], [0.026, 0.018], [0.022, 0.04]], 40).translate(X, 0, 0), 'brass');
  still.add(cushion(0.164, 0.196, 0.214, 0.006, 2).translate(X, 0.152, 0), 'walnut', 1);
  for (const y of [0.0575, 0.2465]) for (const z of [-0.104, 0.104]) still.box([X - 0.084, y - 0.004, z - 0.004], [X + 0.084, y + 0.004, z + 0.004], 'brass', 0);
  for (const x of [-0.08, 0.08]) for (const z of [-0.104, 0.104]) still.box([X + x - 0.004, 0.056, z - 0.004], [X + x + 0.004, 0.25, z + 0.004], 'brass', 1);
  // The lens, with black inside, and a smaller one to look through above it.
  still.add(stepped([[0.052, 0], [0.052, 0.008], [0.042, 0.012], [0.042, 0.044], [0.047, 0.048], [0.047, 0.062], [0.04, 0.064], [0.037, 0.05], [0, 0.046]], 48).rotateX(Math.PI / 2).translate(X, UP, 0.108), 'brass');
  still.add(new THREE.CircleGeometry(0.0365, 40).translate(X, UP, 0.1605), { colour: '#0d1211', grain: 'mottled', depth: 0, gloss: 0.97 });
  still.add(stepped([[0.016, 0], [0.016, 0.02], [0.0125, 0.021], [0, 0.016]], 28).rotateX(Math.PI / 2).translate(X + 0.05, 0.226, 0.108), 'brass');
  // Two tins for the film, one behind the other.
  for (const [z, r] of [[-0.052, 0.064], [0.05, 0.058]] as const) {
    still.add(stepped([[0, -0.03], [r - 0.004, -0.03], [r, -0.026], [r, 0.026], [r - 0.004, 0.03], [0, 0.03]], 56).rotateZ(Math.PI / 2).translate(X, 0.252 + r, z), TIN);
    for (const s of [-1, 1]) still.add(ring(r * 0.7, 0.0022, 44, 6).rotateY(Math.PI / 2).translate(X + s * 0.0302, 0.252 + r, z), 'brass').add(new THREE.CylinderGeometry(0.009, 0.009, 0.066, 18).rotateZ(Math.PI / 2).translate(X, 0.252 + r, z), 'brass');
  }
  // Where the lamp sits.
  still.add(turned([[0.014, 0], [0.014, 0.008], [0.0095, 0.011], [0.0095, 0.016]], 24).translate(X - 0.056, 0.2495, 0.082), 'brass');

  // The microphone, on a foot of its own.
  still.add(turned([[0.058, 0], [0.06, 0.005], [0.056, 0.012], [0.026, 0.02], [0.012, 0.03], [0.0075, 0.05], [0.0068, 0.15], [0.011, 0.155], [0.011, 0.165], [0.006, 0.17]], 40).translate(MIC, 0, 0.03), 'brass');
  const mic = [MIC, 0.232, 0.03] as const;
  still.add(ring(0.062, 0.0052, 56, 12).translate(...mic), 'brass');
  still.add(stepped([[0, -0.016], [0.034, -0.016], [0.038, -0.012], [0.038, 0.012], [0.034, 0.016], [0, 0.016]], 48).rotateX(Math.PI / 2).translate(...mic), 'steel');
  for (const s of [-1, 1]) for (const r of [0.011, 0.02, 0.029]) still.add(ring(r, 0.0016, 36, 6).translate(mic[0], mic[1], mic[2] + s * 0.0165), TIN);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    still.add(rod([mic[0] + Math.cos(a) * 0.036, mic[1] + Math.sin(a) * 0.036, mic[2]], [mic[0] + Math.cos(a) * 0.06, mic[1] + Math.sin(a) * 0.06, mic[2]], 0.0021, 8), 'steel');
  }
  group.add(still.mesh(skin));

  const glow = made({ colour: '#7c1c12', lit });
  const bulb = new THREE.Mesh(turned([[0.0085, 0], [0.0105, 0.008], [0.0095, 0.018], [0.005, 0.024], [0, 0.0255]], 24).translate(X - 0.056, 0.2645, 0.082), glow);
  bulb.castShadow = true;
  group.add(bulb);

  // The crank, on the right.
  const crank = new THREE.Group();
  crank.position.set(X + 0.083, UP - 0.02, -0.02);
  crank.add(new Parts()
    .add(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 24).rotateZ(Math.PI / 2).translate(0.005, 0, 0), 'brass')
    .add(rod([0, 0, 0], [0.026, 0, 0], 0.0052, 12), 'brass').add(rod([0.024, 0.006, 0], [0.024, -0.062, 0], 0.0046, 12), 'brass').add(ball(0.0068, 16, 10).translate(0.024, -0.062, 0), 'brass')
    .add(turned([[0.005, 0], [0.008, 0.004], [0.0092, 0.016], [0.008, 0.032], [0.0092, 0.04], [0, 0.046]], 20).rotateZ(-Math.PI / 2).translate(0.026, -0.062, 0), 'oxblood')
    .mesh(skin));
  group.add(crank);

  const turn = new Spring(26, 7);
  /** Two turns to begin with. After that it takes care of itself, and the room can sleep while somebody records. */
  const run = new Run(2.4);
  let from = 0;
  return {
    group,
    look: { at: [0.01, 0.185, 0.03], wide: 0.5, high: 0.44, turn: 0.3, nod: 0.14 },
    reach: (on) => (turn.goal = on ? 0.5 : 0),
    hear({ on }) {
      if (on === 'recording') {
        from = run.on ? from : turn.at;
        run.start();
      }
      glow.emissive.setRGB(...(on === 'recording' ? [1.5, 0.12, 0.05] : on === 'paused' ? [0.28, 0.03, 0.015] : [0, 0, 0]) as [number, number, number]);
    },
    update(_, dt) {
      const running = run.step(dt);
      const moving = turn.step(dt);
      // Slowly at first, and slowly at the end.
      const t = run.at;
      crank.rotation.x = running ? from - (t - (Math.sin(t * Math.PI * 2) / (Math.PI * 2))) * Math.PI * 4 : turn.at;
      return running || moving;
    },
  };
}
