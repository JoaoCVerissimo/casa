import * as THREE from 'three';

/** How a picture is framed: a place to stand, a way to look, and a lens. */
export interface Pose {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  /** Half the height of the picture, one metre away. */
  lens: number;
  /** Where straight ahead ends up in the picture, from -1 to 1. Keeps walls upright. */
  shift: [x: number, y: number];
  /** How much light gets in. Eyes adjust to whatever they are looking at. */
  exposure: number;
}

export const NEAR = 0.1;
export const FAR = 80;

/** Points a camera the way a pose says. `scale` is for worlds measured in other units than metres. */
export function aim(camera: THREE.PerspectiveCamera, pose: Pose, aspect: number, scale = 1): void {
  camera.position.copy(pose.at);
  camera.quaternion.copy(pose.turn);
  camera.updateMatrixWorld();
  camera.near = NEAR * scale;
  camera.far = FAR * scale;
  const high = camera.near * pose.lens;
  const wide = high * aspect;
  const [x, y] = pose.shift;
  camera.projectionMatrix.makePerspective(-wide * (1 + x), wide * (1 - x), high * (1 - y), -high * (1 + y), camera.near, camera.far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

/** Whether both show exactly the same. */
export const alike = (a: Pose, b: Pose): boolean =>
  a.at.equals(b.at) && a.turn.equals(b.turn) && a.lens === b.lens && a.shift[0] === b.shift[0] && a.shift[1] === b.shift[1] && a.exposure === b.exposure;

/**
 * From one way to look to another. Whoever turns around looks to the side on the way, and not over their shoulder: the
 * shortest way would tilt their head.
 */
function turning(a: THREE.Quaternion, b: THREE.Quaternion, t: number): THREE.Quaternion {
  const [p, q] = [a, b].map((it) => new THREE.Euler().setFromQuaternion(it, 'YXZ')) as [THREE.Euler, THREE.Euler];
  if (Math.abs(p.z) + Math.abs(q.z) > 1e-3) return a.clone().slerp(b, t);
  const side = THREE.MathUtils.euclideanModulo(q.y - p.y + Math.PI, Math.PI * 2) - Math.PI;
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(p.x + (q.x - p.x) * t, p.y + side * t, 0, 'YXZ'));
}

export function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    at: a.at.clone().lerp(b.at, t),
    turn: turning(a.turn, b.turn, t),
    lens: Math.exp(Math.log(a.lens) * (1 - t) + Math.log(b.lens) * t),
    shift: [a.shift[0] + (b.shift[0] - a.shift[0]) * t, a.shift[1] + (b.shift[1] - a.shift[1]) * t],
    exposure: a.exposure + (b.exposure - a.exposure) * t,
  };
}

/** Where a point ends up in the picture, from -1 to 1 each way, or null when it is behind you. */
function seen(pose: Pose, point: THREE.Vector3, aspect: number): [x: number, y: number] | null {
  const v = point.clone().sub(pose.at).applyQuaternion(pose.turn.clone().invert());
  if (v.z > -0.05) return null;
  return [v.x / -v.z / (pose.lens * aspect) + pose.shift[0], v.y / -v.z / pose.lens + pose.shift[1]];
}

/**
 * On the way from one pose to another without losing sight of something. It moves through the
 * picture in a straight line, and the camera turns however it has to.
 */
export function travel(a: Pose, b: Pose, eye: THREE.Vector3, aspect: number, t: number): Pose {
  const pose = blend(a, b, t);
  const from = seen(a, eye, aspect);
  const to = seen(b, eye, aspect);
  if (!from || !to) return pose;
  const [x, y] = from.map((v, i) => v + (to[i]! - v) * t) as [number, number];
  // The way the point has to lie from the camera, and the way it lies in the room. No tilting of the head.
  const c = new THREE.Vector3((x - pose.shift[0]) * pose.lens * aspect, (y - pose.shift[1]) * pose.lens, -1).normalize();
  const d = eye.clone().sub(pose.at).normalize();
  const reach = Math.hypot(c.y, c.z);
  const nod = Math.atan2(-c.z, c.y) - Math.acos(Math.min(1, Math.max(-1, d.y / reach)));
  c.applyAxisAngle(new THREE.Vector3(1, 0, 0), nod);
  pose.turn.setFromEuler(new THREE.Euler(nod, Math.atan2(d.x, d.z) - Math.atan2(c.x, c.z), 0, 'YXZ'));
  return pose;
}

/** Where to stand to see a whole room. */
export interface Stand {
  /** In metres. `eye` is how high. */
  x: number;
  eye: number;
  z: number;
  /** What has to be in the picture at any size: how far up and down it goes for every metre away. */
  up: number;
  down: number;
  /** How far the far wall is, and how much there is to see to each side of the middle. */
  far: number;
  half: number;
  /** So much of that wall is in the picture to each side, even in a window that is narrow. */
  least?: number;
}

/** Pixels per metre at one metre away, and where the horizon is, for a window of which the words take `low`. */
export function framed({ up, down, far, least }: Stand, width: number, height: number, low: number): { focal: number; horizon: number } {
  const high = Math.max(260, height - low);
  const focal = Math.min((high * 0.97) / (up + down), least ? ((width / 2) * far) / least : Infinity);
  // A narrow window steps back for that, and most of what it gains is floor.
  const spare = high * 0.97 - focal * (up + down);
  return { focal, horizon: high * 0.03 + focal * up + spare * 0.3 };
}

/**
 * The view of a whole room. `low` is how much of the picture belongs to the words at the bottom.
 * `across` and `up` are small steps away from the middle, in metres.
 */
export function overlook(stand: Stand, width: number, height: number, low: number, across = 0, up = 0): Pose {
  const { focal, horizon } = framed(stand, width, height, low);
  return {
    at: new THREE.Vector3(stand.x + across, stand.eye + up, stand.z),
    turn: new THREE.Quaternion(),
    lens: height / 2 / focal,
    shift: [0, 1 - (2 * horizon) / height],
    exposure: 1,
  };
}

/** How far you can walk to each side before there is nothing more to see, in metres. */
export function aside(stand: Stand, width: number, height: number, low: number): number {
  return Math.max(0, stand.half - (width / 2 / framed(stand, width, height, low).focal) * stand.far);
}

/**
 * The view onto something from close by: `middle` ends up at a point in the window, at so many pixels
 * per metre. `nod` is how far down you look, in radians. Flat things are best looked at straight.
 */
export function facing(middle: THREE.Vector3, turn: number, scale: number, lens: number, width: number, height: number, x = width / 2, y = height / 2, nod = 0): Pose {
  const away = height / 2 / lens / scale;
  const way = new THREE.Quaternion().setFromEuler(new THREE.Euler(-nod, turn, 0, 'YXZ'));
  return {
    at: new THREE.Vector3(0, 0, away).applyQuaternion(way).add(middle),
    turn: way,
    lens,
    shift: [(x / width) * 2 - 1, 1 - (y / height) * 2],
    exposure: 1,
  };
}
