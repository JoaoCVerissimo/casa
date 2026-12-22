/**
 * A geometric lathe: the machine that cuts the fine woven lines on banknotes.
 *
 * Every ornament is a set of bands. A band is a base line with a direction to swing in, and a
 * number of curves that swing across it, each a little out of step with the one before.
 */

export type RGB = [number, number, number];

export interface Band {
  /** Seven numbers per point: x, y, swing direction x and y, offset, reach, and 0..1 along the line. */
  points: Float32Array;
  curves: number;
  /** How many times each curve crosses the band from one end to the other. */
  waves: number;
  /** Bunches the curves into this many ribbons that weave over each other. */
  ribbons?: number;
  /** How far out of step each curve is with the last, inside a ribbon. */
  lag?: number;
  /** Bends the wave: 0 is a plain sine, towards 1 the crests get rounder and the crossings sharper. */
  bend?: number;
  /** Space between curves, for backgrounds of parallel lines. */
  spread?: number;
  /** Ink from left to right, like the split ink ducts of a banknote press. */
  ink: [RGB, RGB, RGB];
  strength?: number;
  /** What it does under ultraviolet. */
  glow: RGB;
  /** How strongly it reacts to being tilted. */
  sway?: number;
  /** Only show the part inside this box: x, y, width, height. */
  box?: [number, number, number, number];
  /** When it is drawn, as a slice of the whole animation. */
  from?: number;
  to?: number;
}

export interface View {
  width: number;
  height: number;
  scale: number;
  grown?: number;
  tilt?: number;
  uv?: boolean;
}

const TAU = Math.PI * 2;

export const rgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** A band that follows a circle, starting at the top and running clockwise. */
export function ring(cx: number, cy: number, radius: (u: number) => number, reach: (u: number) => number, steps: number) {
  const out = new Float32Array((steps + 1) * 7);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = u * TAU - Math.PI / 2;
    out.set([cx, cy, Math.cos(a), Math.sin(a), radius(u), reach(u), u], i * 7);
  }
  return out;
}

/** A band that runs left to right. */
export function strip(x0: number, x1: number, y: number, reach: (u: number) => number, steps: number) {
  const out = new Float32Array((steps + 1) * 7);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    out.set([x0 + (x1 - x0) * u, y, 0, 1, 0, reach(u), u], i * 7);
  }
  return out;
}

/** A band that follows the edge of a sheet with rounded corners. */
export function border(width: number, height: number, inset: number, corner: number, reach: number, step = 2) {
  const w = width - inset * 2;
  const h = height - inset * 2;
  const arc = (Math.PI / 2) * corner;
  const sides = [w - corner * 2, h - corner * 2, w - corner * 2, h - corner * 2];
  const total = sides.reduce((a, b) => a + b, 0) + arc * 4;
  const steps = Math.ceil(total / step);
  const out = new Float32Array((steps + 1) * 7);
  const starts: [number, number][] = [
    [inset + corner, inset],
    [inset + w, inset + corner],
    [inset + w - corner, inset + h],
    [inset, inset + h - corner],
  ];
  for (let i = 0; i <= steps; i++) {
    let d = (i / steps) * total;
    let side = 0;
    while (side < 3 && d > sides[side]! + arc) d -= sides[side++]! + arc;
    const heading = (side * Math.PI) / 2;
    let [x, y] = starts[side]!;
    let turn = 0;
    const run = Math.min(d, sides[side]!);
    x += Math.cos(heading) * run;
    y += Math.sin(heading) * run;
    if (d > sides[side]!) {
      turn = (d - sides[side]!) / corner;
      const cx = x - Math.sin(heading) * corner;
      const cy = y + Math.cos(heading) * corner;
      x = cx + Math.sin(heading + turn) * corner;
      y = cy - Math.cos(heading + turn) * corner;
    }
    const a = heading + turn;
    out.set([x, y, -Math.sin(a), Math.cos(a), 0, reach, i / steps], i * 7);
  }
  return { points: out, length: total };
}

const VERTEX = `#version 300 es
in vec4 line; in vec3 swing;
uniform vec2 size; uniform float curves, waves, lag, spread, lean, ribbons, bend;
uniform vec3 inkA, inkB, inkC;
out float u; out vec3 ink;
void main() {
  float i = float(gl_InstanceID);
  float each = curves / ribbons;
  float step = floor(i / each) / ribbons + (mod(i, each) - (each - 1.0) * 0.5) * lag;
  float a = 6.28318530718 * (waves * swing.z + step) + lean;
  float wave = sin(a);
  wave = mix(wave, sign(wave) * pow(abs(wave), 0.6), bend);
  float off = swing.x + spread * (i - (curves - 1.0) * 0.5) + swing.y * wave;
  vec2 p = line.xy + line.zw * off;
  u = swing.z;
  float t = clamp(p.x / size.x, 0.0, 1.0);
  ink = t < 0.5 ? mix(inkA, inkB, t * 2.0) : mix(inkB, inkC, t * 2.0 - 1.0);
  gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in float u; in vec3 ink; uniform float upto, strength; out vec4 colour;
void main() {
  if (u > upto) discard;
  colour = vec4(ink * strength, strength);
}`;

/**
 * Draws bands with WebGL. One lathe can serve a whole page by copying its work into ordinary canvases,
 * or it can be given a canvas of its own to draw on directly, which is quicker for something that moves.
 */
export class Lathe {
  private readonly gl: WebGL2RenderingContext | null;
  private readonly at: Record<string, WebGLUniformLocation | null> = {};
  private readonly stored = new WeakMap<Float32Array, WebGLVertexArrayObject>();
  private program: WebGLProgram | null = null;

  constructor(private readonly canvas = document.createElement('canvas')) {
    this.gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    const gl = this.gl;
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'line');
    gl.bindAttribLocation(program, 1, 'swing');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      this.gl = null;
      return;
    }
    this.program = program;
    for (const name of ['size', 'curves', 'waves', 'lag', 'spread', 'lean', 'ribbons', 'bend', 'inkA', 'inkB', 'inkC', 'upto', 'strength']) {
      this.at[name] = gl.getUniformLocation(program, name);
    }
    gl.enable(gl.BLEND);
  }

  draw(target: HTMLCanvasElement, bands: Band[], view: View): void {
    const width = Math.round(view.width * view.scale);
    const height = Math.round(view.height * view.scale);
    if (width === 0 || height === 0) return;
    if (target.width !== width || target.height !== height) Object.assign(target, { width, height });
    const direct = target === this.canvas && this.gl !== null;
    const out = direct ? null : target.getContext('2d')!;
    out?.clearRect(0, 0, width, height);
    if (!this.gl) {
      if (out) this.byHand(out, bands, view);
      return;
    }
    const gl = this.gl;
    if (this.canvas.width < width || this.canvas.height < height) {
      this.canvas.width = Math.max(this.canvas.width, width);
      this.canvas.height = Math.max(this.canvas.height, height);
    }
    // Drawn into the top left corner, because that is where the copy starts.
    gl.viewport(0, this.canvas.height - height, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, view.uv ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);
    gl.uniform2f(this.at.size!, view.width, view.height);
    for (const band of bands) {
      const upto = progress(band, view);
      if (upto <= 0) continue;
      gl.bindVertexArray(this.store(band.points));
      const ink = view.uv ? [band.glow, band.glow, band.glow] : band.ink;
      gl.uniform3fv(this.at.inkA!, ink[0]!);
      gl.uniform3fv(this.at.inkB!, ink[1]!);
      gl.uniform3fv(this.at.inkC!, ink[2]!);
      gl.uniform1f(this.at.curves!, band.curves);
      gl.uniform1f(this.at.waves!, band.waves);
      gl.uniform1f(this.at.lag!, band.lag ?? 1 / band.curves);
      gl.uniform1f(this.at.ribbons!, band.ribbons ?? 1);
      gl.uniform1f(this.at.bend!, band.bend ?? 0);
      gl.uniform1f(this.at.spread!, band.spread ?? 0);
      gl.uniform1f(this.at.lean!, (view.tilt ?? 0) * (band.sway ?? 0));
      gl.uniform1f(this.at.upto!, upto);
      gl.uniform1f(this.at.strength!, band.strength ?? 0.85);
      if (band.box) {
        const [x, y, w, h] = band.box.map((v) => Math.round(v * view.scale)) as [number, number, number, number];
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x, this.canvas.height - y - h, w, h);
      }
      gl.drawArraysInstanced(gl.LINE_STRIP, 0, band.points.length / 7, band.curves);
      gl.disable(gl.SCISSOR_TEST);
    }
    out?.drawImage(this.canvas, 0, 0, width, height, 0, 0, width, height);
  }

  private store(points: Float32Array): WebGLVertexArrayObject {
    const known = this.stored.get(points);
    if (known) return known;
    const gl = this.gl!;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    this.stored.set(points, vao);
    return vao;
  }

  /** The same curves without a graphics card. Slower and a little coarser. */
  private byHand(out: CanvasRenderingContext2D, bands: Band[], view: View): void {
    out.save();
    out.scale(view.scale, view.scale);
    out.lineWidth = 0.6;
    out.globalCompositeOperation = view.uv ? 'lighter' : 'source-over';
    for (const b of bands) {
      const upto = progress(b, view);
      const css = (c: RGB) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')} / ${b.strength ?? 0.85})`;
      const across = out.createLinearGradient(0, 0, view.width, 0);
      const ink = view.uv ? [b.glow, b.glow, b.glow] : b.ink;
      ink.forEach((c, i) => across.addColorStop(i / 2, css(c)));
      out.strokeStyle = across;
      const each = b.curves / (b.ribbons ?? 1);
      out.save();
      if (b.box) {
        out.beginPath();
        out.rect(...b.box);
        out.clip();
      }
      for (let i = 0; i < b.curves; i++) {
        const step = Math.floor(i / each) / (b.ribbons ?? 1) + ((i % each) - (each - 1) / 2) * (b.lag ?? 1 / b.curves);
        out.beginPath();
        for (let p = 0; p < b.points.length; p += 14) {
          const [x, y, dx, dy, offset, reach, u] = b.points.subarray(p, p + 7) as unknown as number[];
          if (u! > upto) break;
          const a = TAU * (b.waves * u! + step) + (view.tilt ?? 0) * (b.sway ?? 0);
          const off = offset! + (b.spread ?? 0) * (i - (b.curves - 1) / 2) + reach! * Math.sin(a);
          out.lineTo(x! + dx! * off, y! + dy! * off);
        }
        out.stroke();
      }
      out.restore();
    }
    out.restore();
  }
}

function progress(band: Band, view: View): number {
  const from = band.from ?? 0;
  const to = band.to ?? 1;
  const t = Math.min(1, Math.max(0, ((view.grown ?? 1) - from) / (to - from)));
  return t >= 1 ? 1.001 : t;
}
