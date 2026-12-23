import * as THREE from 'three';
import type { Make } from './material';
import type { Vec } from './plan';
import { lettering } from './shell';
import { sawn, turned } from './shapes';

/** A clock on a wall, seen from the front. It keeps the time of Lisbon. */
export class Clock {
  readonly group = new THREE.Group();
  readonly box = new THREE.Box3();
  readonly hands = new THREE.Group();
  private hour: THREE.Mesh;
  private minute: THREE.Mesh;
  private second: THREE.Mesh;

  constructor(made: Make, lit: number[][], r: number, at: Vec) {
    this.group.position.set(...at);
    this.box.setFromCenterAndSize(this.group.position, new THREE.Vector3(r * 2.2, r * 2.2, 0));
    const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.93, 72), made({
      lit,
      map: lettering(1024, 1024, (g) => {
        g.scale(2, 2);
        const old = g.createRadialGradient(256, 236, 40, 256, 256, 262);
        for (const [at, c] of [[0, '#fbf1d9'], [0.7, '#f3e4c3'], [1, '#d8bf8e']] as const) old.addColorStop(at, c);
        g.fillStyle = old;
        g.fillRect(0, 0, 512, 512);
        g.translate(256, 256);
        g.strokeStyle = g.fillStyle = '#21160f';
        g.lineWidth = 2.5;
        for (const circle of [246, 226]) {
          g.beginPath();
          g.arc(0, 0, circle, 0, 7);
          g.stroke();
        }
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '600 74px "EB Garamond Variable", Garamond, serif';
        g.letterSpacing = '-4px';
        for (let i = 0; i < 60; i++) {
          g.save();
          g.rotate((i / 60) * Math.PI * 2);
          if (i % 5) g.fillRect(-1.5, -246, 3, 20);
          else {
            g.fillRect(-5, -246, 10, 20);
            g.translate(-2, -184);
            g.scale(0.8, 1.06);
            g.fillText(['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i / 5]!, 0, 0);
          }
          g.restore();
        }
      }),
    }));
    const rim = new THREE.Mesh(
      turned([[r * 0.9, 0.034], [r * 0.93, 0.05], [r * 0.99, 0.064], [r * 1.06, 0.06], [r * 1.11, 0.04], [r * 1.13, 0.01], [r * 1.13, 0]], 72).rotateX(Math.PI / 2),
      made({ skin: 'brass', lit }),
    );
    rim.castShadow = rim.receiveShadow = true;
    face.position.z = 0.03;
    face.receiveShadow = true;

    const steel = made({ skin: { colour: '#241a17', grain: 'mottled', depth: 0.1, gloss: 0.4 }, lit });
    const hand = (outline: [number, number][], z: number) => {
      const both = [...outline, ...[...outline].reverse().map(([x, y]): [number, number] => [-x, y])];
      const m = new THREE.Mesh(sawn(both.map(([x, y]): [number, number] => [x * r, y * r]), 0.004), steel);
      m.position.z = z;
      m.castShadow = true;
      return m;
    };
    this.hour = hand([[0.02, -0.16], [0.045, -0.02], [0.03, 0.1], [0.035, 0.3], [0.085, 0.4], [0.03, 0.5], [0, 0.6]], 0.038);
    this.minute = hand([[0.018, -0.2], [0.036, -0.02], [0.022, 0.1], [0.024, 0.55], [0.055, 0.64], [0.018, 0.74], [0, 0.9]], 0.044);
    this.second = hand([[0.02, -0.26], [0.007, -0.1], [0.005, 0.86]], 0.05);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.05, r * 0.06, 0.012, 24).rotateX(Math.PI / 2), made({ skin: 'brass', lit }));
    cap.position.z = 0.054;
    this.hands.add(this.hour, this.minute, this.second);
    this.group.add(rim, face, this.hands, cap);
  }

  set(hours: number, ticking: boolean): void {
    this.hour.rotation.z = (-hours / 12) * Math.PI * 2;
    this.minute.rotation.z = -(hours % 1) * Math.PI * 2;
    this.second.rotation.z = -((hours * 60) % 1) * Math.PI * 2;
    this.second.visible = ticking;
  }
}
