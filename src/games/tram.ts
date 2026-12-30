/** The tram that is on the poster, on the pinball machine, and on the back of every card. */

type Draw = CanvasRenderingContext2D;

export const round = (g: Draw, x: number, y: number, r: number): void => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
export const shape = (g: Draw, points: readonly (readonly [number, number])[]): void => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};

/** The tram that has gone up and down these hills since long before anybody here was born, from the front. `s` is how wide it is. */
export function tram(g: Draw, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  const [yellow, cream, dark, glass, red] = ['#e2a526', '#f1e3bd', '#2c1a12', '#22303a', '#96281b'];
  const box = (a: number, b: number, w: number, h: number, c: string, r = 0) => {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(a, b, w, h, r);
    g.fill();
  };
  // Its arm on the wire.
  g.strokeStyle = dark;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(-10, -66);
  g.lineTo(2, -96);
  g.lineTo(14, -66);
  g.stroke();
  box(-12, -98, 28, 2.4, dark, 1);
  box(-38, -68, 76, 7, dark, 5);
  box(-46, -64, 92, 9, cream, 7);
  box(-48, -57, 96, 62, yellow, 5);
  box(-48, -57, 96, 39, cream, 5);
  for (const [a, w] of [[-42, 22], [-15.5, 31], [20, 22]] as const) {
    box(a - 1.4, -45, w + 2.8, 27, dark, 3);
    box(a, -43.6, w, 24.4, glass, 2.4);
    g.fillStyle = 'rgb(255 255 255 / .16)';
    shape(g, [[a + w * 0.2, -43.6], [a + w * 0.55, -43.6], [a + w * 0.25, -19.2], [a, -19.2], [a, -30]]);
  }
  box(-13, -56, 26, 9.4, dark, 2);
  g.fillStyle = '#ffd877';
  g.font = '600 9px "EB Garamond Variable", serif';
  g.textAlign = 'center';
  g.fillText('28', 0, -48.6);
  box(-48, -15, 96, 2, dark);
  box(-48, -10, 96, 1.4, red);
  box(-9, -6, 18, 9, cream, 1.5);
  g.fillStyle = dark;
  g.font = '600 8px "EB Garamond Variable", serif';
  g.fillText('576', 0, 1.2);
  g.fillStyle = dark;
  round(g, 0, -12.6, 5.4);
  g.fillStyle = '#fff1c0';
  round(g, 0, -12.6, 4);
  box(-44, 5, 88, 6, dark, 1);
  box(-51, 0, 102, 5, '#5b3a24', 2);
  for (const k of [-1, 1]) {
    g.fillStyle = '#4b4038';
    round(g, k * 27, 13, 6.5);
    g.fillStyle = red;
    round(g, k * 41, -5, 2.6);
  }
  g.restore();
}
