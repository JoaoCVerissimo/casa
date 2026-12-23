import { dice } from '../lib/dice';

/** The country around Samora Correia: a river, a field, and a cork oak. Painted from memory, by a computer. */
export function landscape(g: CanvasRenderingContext2D, W: number, H: number): void {
  const wash = (from: number, to: number, stops: [number, string][]) => {
    const paint = g.createLinearGradient(0, from * H, 0, to * H);
    for (const [at, c] of stops) paint.addColorStop(at, c);
    return paint;
  };
  g.save();
  g.fillStyle = wash(0, 0.6, [[0, '#4f7fa8'], [0.45, '#a9c3c4'], [0.8, '#f0d6a0'], [1, '#f3c078']]);
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fbeebf';
  g.beginPath();
  g.arc(W * 0.69, H * 0.4, H * 0.052, 0, 7);
  g.fill();
  const hill = (base: number, size: number, long: number, shift: number, paint: string | CanvasGradient) => {
    g.fillStyle = paint;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) g.lineTo(x, H * (base - size * Math.sin((x / W) * long + shift)));
    g.lineTo(W, H);
    g.fill();
  };
  hill(0.55, 0.032, 5, 0.6, '#8d9da0');
  hill(0.58, 0.02, 8, 2.2, '#7d8c74');
  g.fillStyle = wash(0.58, 0.72, [[0, '#f0cf93'], [0.4, '#b7c4b8'], [1, '#6d93a3']]);
  g.fillRect(0, H * 0.585, W, H * 0.15);
  g.fillStyle = 'rgb(253 238 190 / .7)';
  for (let i = 0; i < 24; i++) {
    const w = W * (0.02 + ((i * 7) % 5) * 0.012);
    g.fillRect(W * 0.69 - w / 2 + Math.sin(i * 2.1) * W * 0.012, H * (0.592 + i * 0.0055), w, H * 0.0022);
  }
  hill(0.725, 0.022, 4, 3.4, wash(0.68, 1, [[0, '#b39a4a'], [0.4, '#a07c33'], [1, '#6b4a20']]));
  g.strokeStyle = 'rgb(70 45 15 / .28)';
  g.lineWidth = H * 0.004;
  for (let i = -14; i < 30; i++) {
    g.beginPath();
    g.moveTo(W * (0.42 + i * 0.012), H * 0.735);
    g.lineTo(W * (0.42 + i * 0.085), H);
    g.stroke();
  }
  // The tree.
  g.fillStyle = g.strokeStyle = '#3d2716';
  g.lineCap = 'round';
  const limb = (x: number, y: number, turn: number, long: number, thick: number) => {
    const [a, b] = [x + Math.cos(turn) * long, y - Math.sin(turn) * long];
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.stroke();
    if (thick > H * 0.007) for (const d of [-0.55, 0.42]) limb(a, b, turn + d, long * 0.72, thick * 0.62);
  };
  limb(W * 0.24, H * 0.84, 1.5, H * 0.16, H * 0.036);
  const random = dice(12);
  // Leaves in clouds: dark ones first, and light ones on the side of the sun.
  const clouds = [[0, 0, 1], [-0.095, 0.025, 0.82], [0.1, 0.03, 0.8], [-0.05, -0.065, 0.78], [0.055, -0.06, 0.8], [0.145, 0.075, 0.5], [-0.145, 0.08, 0.5]] as const;
  for (const [tone, many, shift] of [['#26341a', 300, 0.014], ['#3b4a22', 330, 0.004], ['#56642d', 260, -0.01], ['#7f8840', 150, -0.024], ['#b0a452', 46, -0.034]] as const) {
    g.fillStyle = tone;
    for (let i = 0; i < many; i++) {
      const [x, y, size] = clouds[i % clouds.length]!;
      const a = random() * 7;
      const r = Math.sqrt(random()) * 0.078 * size * (1 + shift * 6);
      g.beginPath();
      g.ellipse(W * (0.24 + x * 0.9 - shift * 0.55) + Math.cos(a) * r * W * 0.95, H * (0.47 + y + shift) + Math.sin(a) * r * H * 0.92, W * (0.006 + random() * 0.008), H * (0.005 + random() * 0.007), random() * 3, 0, 7);
      g.fill();
    }
  }
  g.restore();
}
