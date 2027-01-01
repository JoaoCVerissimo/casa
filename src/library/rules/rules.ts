import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { tick } from '../../casa/dom';
import { Picture, Spring, type Gadget } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import type { Place } from '../../casa/room';
import { ball, bent, rod, turned } from '../../casa/shapes';
import type { Stage } from '../../casa/stage';
import { toolPlace } from '../../casa/tool';
import { NOTICE } from '../plan';
import { made, probe } from '../stuff';
import { RULES } from './list';

/** The paper in the frame, and how wide the frame around it is. In metres. */
const [WIDE, HIGH, RIM] = [0.35, 0.46, 0.02];
/** How far it leans back, and how far once somebody reaches for it. */
const [LEANS, SHOWS] = [0.5, 0.3];

/** What the paper says. From across the room only the first line can be read, and that is enough. */
function notice(g: CanvasRenderingContext2D, w: number, h: number): void {
  const face = (weight: number, size: number) => (g.font = `${weight} ${size}px "EB Garamond Variable"`);
  g.fillStyle = '#efe2c4';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = g.fillStyle = '#3a2415';
  for (const [inset, wide] of [[34, 7], [49, 2.5]] as const) {
    g.lineWidth = wide;
    g.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
  }
  g.textAlign = 'center';
  face(500, 124);
  g.fillText('House', w / 2, 196);
  g.fillText('rules', w / 2, 302);
  // A rule in the other sense of the word: thick in the middle, with a diamond on it.
  g.beginPath();
  g.moveTo(w / 2 - 190, 356);
  g.quadraticCurveTo(w / 2, 344, w / 2 + 190, 356);
  g.quadraticCurveTo(w / 2, 368, w / 2 - 190, 356);
  g.moveTo(w / 2, 336);
  g.lineTo(w / 2 + 20, 356);
  g.lineTo(w / 2, 376);
  g.lineTo(w / 2 - 20, 356);
  g.fill();
  RULES.forEach((rule, i) => {
    const y = 462 + i * 94;
    g.textAlign = 'right';
    face(500, 54);
    g.fillText(String(i + 1), 130, y);
    g.textAlign = 'left';
    face(400, 47);
    g.fillText(rule, 158, y);
  });
}

function stand(): Gadget {
  const group = new THREE.Group();
  const lit = probe('rules');
  const [x, y] = [WIDE / 2, HIGH / 2];
  const parts = new Parts();
  // A thin board behind the paper. Around it a round bar on a flat one, and a thin one on the inside, for the light to run along.
  parts.box([-x, -y, -0.012], [x, y, -0.002], 'walnut');
  const mid = RIM / 2;
  for (const s of [-1, 1]) {
    parts.box([s * (x - 0.004), -y - RIM, -0.014], [s * (x + RIM), y + RIM, 0.001], 'brass').box([-x, s * (y - 0.004), -0.014], [x, s * (y + RIM), 0.001], 'brass');
    for (const [out, r] of [[mid + 0.001, 0.0078], [-0.002, 0.0026]] as const) {
      parts.add(rod([s * (x + out), -y - out, 0.001], [s * (x + out), y + out, 0.001], r, 14), 'brass').add(rod([-x - out, s * (y + out), 0.001], [x + out, s * (y + out), 0.001], r, 14), 'brass', 0);
    }
    for (const t of [-1, 1]) parts.add(ball(0.0115, 16, 12).translate(s * (x + mid + 0.001), t * (y + mid + 0.001), 0.002), 'brass');
  }
  // Something on top, as every notice in an old museum has.
  const top = y + RIM;
  for (const s of [-1, 1]) parts.add(bent([[s * 0.095, top, 0], [s * 0.06, top + 0.012, 0], [s * 0.03, top + 0.036, 0], [s * 0.012, top + 0.03, 0], [0, top + 0.022, 0]], 0.005, 16, 8), 'brass');
  parts.add(turned([[0.008, 0], [0.012, 0.01], [0.006, 0.022], [0.011, 0.034], [0.007, 0.046], [0, 0.05]], 16).translate(0, top + 0.012, 0), 'brass');
  // The knuckle it turns on.
  parts.add(new THREE.CylinderGeometry(0.015, 0.015, 0.05, 18).rotateZ(Math.PI / 2).translate(0, -y - RIM - 0.004, -0.004), 'brass');
  for (const s of [-1, 1]) parts.add(ball(0.0165, 14, 10).scale(0.5, 1, 1).translate(s * 0.026, -y - RIM - 0.004, -0.004), 'brass');

  const frame = new THREE.Group();
  const paper = new Picture(820, 1078, notice);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), made({ map: paper.map, colour: '#ffffff', lit }));
  sheet.receiveShadow = true;
  frame.add(parts.mesh(made({ lit })), sheet);
  // It turns around the knuckle, and not around its middle.
  frame.position.y = y + RIM + 0.004;
  const joint = new THREE.Group();
  joint.position.y = NOTICE.y + 0.012;
  joint.add(frame);
  group.add(joint);

  const lean = new Spring(46, 8);
  lean.at = lean.goal = LEANS;
  joint.rotation.x = -LEANS;
  return {
    group,
    look: { at: [0, NOTICE.y + 0.235, -0.1], wide: 0.6, high: 0.66, nod: 0.34 },
    reach: (on) => void (lean.goal = on ? SHOWS : LEANS),
    update(_, dt) {
      const moves = lean.step(dt);
      if (moves) joint.rotation.x = -lean.at;
      return moves;
    },
  };
}

/** The house rules: a notice on a brass stand, and next to it what they mean. */
export function rules(casa: Casa, stage: Stage): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-rules]')!;
  // Whoever has told their computer already does not have to say it again.
  const eyes = tick('Close my eyes on the way', casa.still || casa.eyes.shut, (on) => (casa.eyes.shut = on));
  eyes.box.disabled = casa.still;
  root.querySelector('.eyes')!.append(eyes.el);

  // Whoever wants to know how well the house runs has to have one that runs.
  const pace = root.querySelector<HTMLElement>('.pace')!;
  const [go, says, out] = [pace.querySelector('button')!, pace.querySelector<HTMLElement>('.says')!, pace.querySelector<HTMLElement>('.out')!];
  pace.hidden = false;
  const show = () => {
    pace.scrollIntoView();
    pace.focus({ preventScroll: true });
  };
  go.addEventListener('click', async () => {
    go.disabled = true;
    says.textContent = '';
    out.replaceChildren();
    try {
      await (await import('./pace')).pace(casa, says, out);
      go.textContent = 'Once more';
    } catch {
      says.textContent = 'That did not arrive. Are you online?';
    }
    go.disabled = false;
    if (casa.heading === 'rules') show();
  });
  const asked = () => casa.here === 'rules' && location.hash === '#pace' && show();
  addEventListener('hashchange', asked);

  const place = toolPlace(casa, stage, {
    id: 'rules',
    root,
    spot: { at: [NOTICE.x, 0, NOTICE.z], turn: NOTICE.turn, size: [0.46, 1.52, 0.34] },
    gadget: stand(),
    // Nothing on this sheet changes anything on the stand.
    listen: () => undefined,
    pickUp: () => undefined,
    putDown: () => undefined,
  });
  return { ...place, arrive: () => void asked() };
}
