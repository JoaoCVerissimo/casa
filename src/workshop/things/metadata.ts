import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { plain } from '../../casa/screen';
import { casts } from '../../casa/shadow';
import { ball, bent, ring, rod, turned } from '../../casa/shapes';
import { glass, Picture, Spring, type Gadget } from '../../casa/gadget';
import { landscape } from '../landscape';
import { air, made, probe } from '../stuff';

/** The picture to look at. */
export type MetadataNews = { picture: { it: CanvasImageSource; w: number; h: number } };

const [W, H] = [0.3, 0.225];
const LENS = 0.074;
const TILT = 0.62;

/** Roughly how bright it is on the bench. */
function brightness(from: number[]): number {
  const l = air.uLight.value;
  return Math.min(1.15, [0, 1, 2, 4].reduce((sum, i) => sum + l[i]!.g * from[i]!, 0));
}

/** A magnifying glass on a stand, over a photo. It really magnifies. */
export function metadata(): Gadget<MetadataNews> {
  const group = new THREE.Group();
  const lit = probe('metadata');
  const skin = made({ lit });
  const still = new Parts();
  // A desk to lay pictures on, leaning towards whoever looks.
  still.add(new THREE.BoxGeometry(0.42, 0.018, 0.31).rotateX(0.2).translate(-0.02, 0.054, 0.02), 'panel', 0);
  still.box([-0.22, 0, -0.12], [-0.19, 0.075, -0.09], 'walnut').box([0.15, 0, -0.12], [0.18, 0.075, -0.09], 'walnut').box([-0.22, 0, 0.12], [-0.19, 0.028, 0.15], 'walnut').box([0.15, 0, 0.12], [0.18, 0.028, 0.15], 'walnut');
  still.add(new THREE.BoxGeometry(0.42, 0.014, 0.012).rotateX(0.2).translate(-0.02, 0.037, 0.169), 'brass', 0);
  still.add(turned([[0.056, 0], [0.058, 0.008], [0.044, 0.016], [0.016, 0.022], [0.01, 0.03], [0.0085, 0.2], [0.012, 0.206], [0.012, 0.226], [0.004, 0.236]], 28).translate(0.225, 0, -0.06), 'brass');
  group.add(still.mesh(skin));

  const picture = new Picture(1024, 768, landscape);
  const photo = new THREE.Group();
  photo.position.set(-0.02, 0.0645, 0.022);
  photo.rotation.x = -Math.PI / 2 + 0.2;
  photo.add(new THREE.Mesh(new THREE.PlaneGeometry(W + 0.024, H + 0.024), made({ skin: 'paper', lit })));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, 0, 0.0008), made({ map: picture.map, lit }));
  photo.add(face);
  group.add(photo);
  for (const it of photo.children as THREE.Mesh[]) it.receiveShadow = true;

  // The glass hangs from an arm, and the arm turns on the post.
  const arm = new THREE.Group();
  arm.position.set(0.225, 0.216, -0.06);
  const lens = new THREE.Group();
  lens.position.set(-0.272, -0.062, 0.102);
  lens.rotation.x = -Math.PI / 2 + TILT;
  arm.add(new Parts().add(bent([[0, 0, 0], [-0.04, 0.016, 0.012], [-0.13, 0.012, 0.046], [-0.196, -0.036, 0.08]], 0.0055, 24, 10), 'brass').add(ball(0.011, 14, 10).translate(-0.196, -0.036, 0.08), 'brass').add(ball(0.0125, 14, 10), 'brass').mesh(skin));
  const rim = new THREE.Mesh(ring(LENS, 0.0055, 56, 12), made({ skin: 'brass', lit }));
  lens.add(casts(rim));
  arm.add(lens);
  group.add(arm);

  // What the lens shows: the part of the photo that the eye would hit behind it, but larger.
  const [origin, across, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const uniforms = { uMap: { value: picture.map }, uOrigin: { value: origin }, uAcross: { value: across }, uUp: { value: up }, uCentre: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const through = new THREE.ShaderMaterial({
    uniforms,
    defines: plain,
    vertexShader: 'varying vec3 vWorld; varying vec2 vAt; void main() { vAt = position.xy; vWorld = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.); }',
    fragmentShader: `
uniform sampler2D uMap;
uniform vec3 uOrigin, uAcross, uUp, uCentre, uTint;
varying vec3 vWorld;
varying vec2 vAt;
/** Where the look from the eye through a point lands on the photo, from 0 to 1. */
vec2 land(vec3 p) {
  vec3 n = normalize(cross(uAcross, uUp)), d = p - cameraPosition;
  vec3 q = p + d * (dot(uOrigin - p, n) / dot(d, n)) - uOrigin;
  return vec2(dot(q, uAcross) / dot(uAcross, uAcross), dot(q, uUp) / dot(uUp, uUp));
}
void main() {
  float r = length(vAt) / ${LENS.toFixed(4)};
  vec2 c = land(uCentre), at = c + (land(vWorld) - c) * (.42 + .16 * r * r);
  vec2 inside = step(vec2(0.), at) * step(at, vec2(1.));
  vec3 colour = mix(vec3(.72, .62, .45), texture2D(uMap, at).rgb, inside.x * inside.y);
  gl_FragColor = vec4(colour * uTint * (1. - .35 * pow(r, 6.)), 1.);
  #include <colorspace_fragment>
}`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(LENS - 0.002, 48), through);
  const shine = new THREE.Mesh(new THREE.CircleGeometry(LENS - 0.002, 48).translate(0, 0, 0.0015), glass(made, probe('metadata')));
  shine.renderOrder = 2;
  lens.add(disc, shine);

  // Another glass lies next to it, for a second opinion.
  const loupe = new Parts().add(ring(0.032, 0.0035, 36, 10).rotateX(Math.PI / 2).translate(0, 0.0045, 0), 'brass').add(rod([0.034, 0.0055, 0], [0.05, 0.0055, 0], 0.003, 8), 'brass').add(turned([[0.004, 0], [0.0075, 0.01], [0.006, 0.05], [0.008, 0.07], [0, 0.076]], 14).rotateZ(-Math.PI / 2).translate(0.048, 0.0075, 0), 'oxblood').mesh(skin);
  loupe.position.set(0.19, 0, 0.12);
  loupe.rotation.y = 0.5;
  group.add(loupe);

  const swing = new Spring(9, 4.2);
  const place = () => {
    arm.rotation.y = swing.at;
    // The glass stays level while its arm turns.
    group.updateWorldMatrix(true, true);
    const m = face.matrixWorld;
    origin.set(-W / 2, -H / 2, 0).applyMatrix4(m);
    across.set(W / 2, -H / 2, 0).applyMatrix4(m).sub(origin);
    up.set(-W / 2, H / 2, 0).applyMatrix4(m).sub(origin);
    disc.getWorldPosition(uniforms.uCentre.value);
  };
  let awake = false;
  let ready = false;
  return {
    group,
    look: { at: [0, 0.12, 0.02], wide: 0.56, high: 0.4, nod: 0.72, turn: 0 },
    reach: (on) => (awake = on),
    hear({ picture: p }) {
      picture.show(p.it, p.w, p.h);
      swing.speed += 2.2;
    },
    update(seconds, dt, near) {
      swing.goal = awake ? 0.2 + 0.24 * Math.sin(seconds * 1.7) : near > 0.5 ? -0.02 : 0.1;
      // Nobody has moved it so far.
      if (!ready) swing.at = swing.goal;
      const moving = swing.step(dt);
      if (moving || !ready) place();
      ready = true;
      // It is as bright as everything around it.
      const l = brightness(lit[3]!);
      uniforms.uTint.value.setRGB(l, l * 0.96, l * 0.88);
      return moving || awake;
    },
  };
}
