/** What is on the cards, drawn without any letters. The wallpaper has them too, and so does the back room. */

type Draw = CanvasRenderingContext2D;

export type Suit = 0 | 1 | 2 | 3;
/** Spades, hearts, diamonds and clubs, about as high as `size`, around a point. */
export function suit(g: Draw, which: Suit, x: number, y: number, size: number, upside = false): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 100, (upside ? -size : size) / 100);
  g.beginPath();
  if (which === 1) {
    g.moveTo(0, 48);
    g.bezierCurveTo(-14, 24, -44, 6, -44, -20);
    g.bezierCurveTo(-44, -52, -8, -56, 0, -26);
    g.bezierCurveTo(8, -56, 44, -52, 44, -20);
    g.bezierCurveTo(44, 6, 14, 24, 0, 48);
  } else if (which === 2) {
    g.moveTo(0, -50);
    g.quadraticCurveTo(14, -22, 37, 0);
    g.quadraticCurveTo(14, 22, 0, 50);
    g.quadraticCurveTo(-14, 22, -37, 0);
    g.quadraticCurveTo(-14, -22, 0, -50);
  } else {
    if (which === 0) {
      g.moveTo(0, -50);
      g.bezierCurveTo(12, -26, 44, -10, 44, 14);
      g.bezierCurveTo(44, 38, 14, 40, 4, 20);
      g.lineTo(-4, 20);
      g.bezierCurveTo(-14, 40, -44, 38, -44, 14);
      g.bezierCurveTo(-44, -10, -12, -26, 0, -50);
    } else for (const [a, b] of [[0, -27], [-23, 8], [23, 8]] as const) {
      g.moveTo(a + 21, b);
      g.arc(a, b, 21, 0, 7);
    }
    g.moveTo(-5, 4);
    g.quadraticCurveTo(-3, 38, -18, 48);
    g.lineTo(18, 48);
    g.quadraticCurveTo(3, 38, 5, 4);
  }
  g.fill();
  g.restore();
}
