import { HEIGHT, WIDTH } from './sheet';

/** How far the glass bulges, and how much black there is around the text. Shared with the pointer. */
const BEND = [0.03, 0.045] as const;
const MARGIN = 1.055;

const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D now, was;
uniform vec2 size, crop;
uniform float fade, power, snow, hiss, time, spill, line, stripe;
out vec4 colour;
const vec2 PAGE = vec2(${WIDTH}., ${HEIGHT}.);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 at = gl_FragCoord.xy / size * 2. - 1.;
  at.y = -at.y;
  vec2 p = at * (1. + vec2(${BEND[0]}, ${BEND[1]}) * at.yx * at.yx) * ${MARGIN};

  // Switching on is a line first and a picture second. Switching off is the same thing backwards.
  float wide = smoothstep(0., .3, power);
  p /= vec2(max(wide, .0001), mix(.005, 1., smoothstep(.28, .72, power)));

  // While a page is coming in, some of the lines arrive late.
  p.x += (hash(vec2(floor(p.y * 125.), time)) - .5) * .07 * snow * snow;

  vec2 q = p * .5 + .5;
  vec2 edge = step(0., q) * step(q, vec2(1.));
  float inside = max(edge.x * edge.y, spill * step(abs(p.x), 1.12) * step(abs(p.y), 1.12));
  vec2 t = vec2(q.x, crop.x + q.y * crop.y);

  // Between two dots the change is quick but not instant, the way a beam does it.
  vec2 dot = t * PAGE - .5;
  vec2 part = smoothstep(.16, .84, fract(dot));
  vec2 s = (floor(dot) + part + .5) / PAGE;

  // Towards the edges the three guns never quite agree.
  vec2 slip = vec2(.0009 * at.x, 0.);
  vec3 c = vec3(
    textureLod(now, s + slip, 0.).r,
    textureLod(now, s, 0.).g,
    textureLod(now, s - slip, 0.).b
  );
  c = max(c * (1. - .6 * fade), textureLod(was, s, 0.).rgb * fade);
  c *= inside;

  float bright = max(c.r, max(c.g, c.b));
  float beam = .5 - .5 * cos(6.28318 * q.y * ${HEIGHT / 2}.);
  c *= 1. - line * (1. - beam) * (1. - .45 * bright);
  float gun = mod(gl_FragCoord.x, 3.);
  c *= 1. + stripe * (3. * vec3(gun < 1., gun >= 1. && gun < 2., gun >= 2.) - 1.);

  vec3 haze = textureLod(now, t, 2.5).rgb * .2 + textureLod(now, t, 4.5).rgb * .2 + textureLod(now, t, 6.5).rgb * .22;
  c += haze * inside * (1. - .5 * bright);
  c += textureLod(now, vec2(.5), 9.).rgb * .05;

  c = mix(c, vec3(hash(gl_FragCoord.xy + time * 91.)) * inside, snow * .32);
  c = mix(vec3(1.4) * inside, c * (1. + 1.6 * (1. - smoothstep(.55, 1., power))), smoothstep(.24, .6, power));
  c *= step(.002, power);
  c = mix(c, vec3(.52, .6, .74) * (.25 + .9 * hash(floor(gl_FragCoord.xy / 4.) + time * 53.)), hiss);

  // Dark glass, the lamp behind you in it, and the shade towards the rim.
  c += vec3(.028, .026, .044);
  c += vec3(.5, .47, .6) * .1 * smoothstep(.62, 0., length((at - vec2(-.6, -.66)) * vec2(1., 1.25)));
  float rim = max(abs(at.x), abs(at.y));
  c *= 1. - .5 * pow(rim, 9.) - .14 * dot2(at);
  colour = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`.replace('void main', 'float dot2(vec2 v) { return v.x * v.x * v.y * v.y; }\n\nvoid main');

const NAMES = ['now', 'was', 'size', 'crop', 'fade', 'power', 'snow', 'hiss', 'time', 'spill', 'line', 'stripe'] as const;

export interface Beam {
  /** How much of the last page is still glowing. */
  fade: number;
  /** 0 is off, 1 is on. */
  power: number;
  /** Interference. */
  snow: number;
  /** Nothing but interference: a set that is warm, with no picture yet. */
  hiss: number;
  /** 1 lets the picture run to the edges of the glass. */
  spill: number;
  /** Which part of the page is on screen: where it starts and how much of it there is. */
  crop: readonly [top: number, height: number];
}

/** The picture tube. Without WebGL it is a plain, flat, perfectly readable screen. */
export class Tube {
  /** Whether there is anything behind the glass yet. */
  warm = false;
  private gl: WebGL2RenderingContext | null = null;
  private flat: CanvasRenderingContext2D | null = null;
  private page: ImageData | null = null;
  private textures: WebGLTexture[] = [];
  private at = {} as Record<(typeof NAMES)[number], WebGLUniformLocation | null>;

  constructor(private canvas: HTMLCanvasElement) {}

  /** Gets it going. The whole page has to wait for the graphics card while that happens, so it can wait until somebody comes near. */
  heat(): void {
    if (this.warm) return;
    this.warm = true;
    const { canvas } = this;
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (this.gl && !this.build(this.gl)) this.gl = null;
    if (!this.gl) {
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      this.flat = canvas.getContext('2d');
      canvas.classList.add('flat');
    }
    this.measure();
  }

  private build(gl: WebGL2RenderingContext): boolean {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    for (const n of NAMES) this.at[n] = gl.getUniformLocation(program, n);
    gl.uniform1i(this.at.now, 0);
    gl.uniform1i(this.at.was, 1);
    this.textures = [0, 1].map(() => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDTH, HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    });
    return true;
  }

  /** Matches the canvas to the size it is shown at. */
  measure(): void {
    if (!this.gl) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    const wide = Math.round(this.canvas.clientWidth * scale);
    const high = Math.round(this.canvas.clientHeight * scale);
    if (this.canvas.width === wide && this.canvas.height === high) return;
    this.canvas.width = wide;
    this.canvas.height = high;
  }

  /** The page on screen becomes the afterglow. */
  leave(): void {
    this.textures.reverse();
  }

  show(page: ImageData): void {
    this.page = page;
    if (!this.gl) return;
    this.gl.activeTexture(this.gl.TEXTURE0);
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.textures[0]!);
    this.gl.texSubImage2D(this.gl.TEXTURE_2D, 0, 0, 0, this.gl.RGBA, this.gl.UNSIGNED_BYTE, page);
    this.gl.generateMipmap(this.gl.TEXTURE_2D);
  }

  draw(beam: Beam): void {
    const { gl, at, canvas } = this;
    if (!gl) {
      if (this.flat && this.page) {
        this.flat.fillRect(0, 0, WIDTH, HEIGHT);
        if (beam.power > 0.5) {
          this.flat.putImageData(this.page, 0, 0);
          const [from, share] = beam.crop;
          this.flat.imageSmoothingEnabled = false;
          if (share < 1) this.flat.drawImage(canvas, 0, from * HEIGHT, WIDTH, share * HEIGHT, 0, 0, WIDTH, HEIGHT);
        }
      }
      return;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[0]!);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[1]!);
    gl.uniform2f(at.size, canvas.width, canvas.height);
    gl.uniform2f(at.crop, beam.crop[0], beam.crop[1]);
    gl.uniform1f(at.fade, beam.fade);
    gl.uniform1f(at.power, beam.power);
    gl.uniform1f(at.snow, beam.snow);
    gl.uniform1f(at.hiss, beam.hiss);
    gl.uniform1f(at.spill, beam.spill);
    gl.uniform1f(at.time, beam.snow > 0 || beam.hiss > 0 ? (performance.now() / 41) % 97 : 0);
    // Scan lines only where there are pixels enough to draw them. Any fewer and they turn to moiré.
    const lines = canvas.height / (HEIGHT / 2);
    gl.uniform1f(at.line, 0.34 * Math.min(1, Math.max(0, (lines - 2) / 1.6)));
    gl.uniform1f(at.stripe, canvas.height > 900 ? 0.1 : 0.05);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** True when there is no WebGL, and so no bulge either. */
  get plain(): boolean {
    return !this.gl;
  }

  /** Where on the page a point on the glass is, from 0 to 1 each way, or null for the black border. */
  static under(x: number, y: number, crop: Beam['crop'], plain = false): [number, number] | null {
    if (plain) return x >= 0 && x < 1 && y >= 0 && y < 1 ? [x, crop[0] + y * crop[1]] : null;
    const ax = x * 2 - 1;
    const ay = y * 2 - 1;
    const px = (ax * (1 + BEND[0] * ay * ay) * MARGIN) / 2 + 0.5;
    const py = (ay * (1 + BEND[1] * ax * ax) * MARGIN) / 2 + 0.5;
    if (px < 0 || px >= 1 || py < 0 || py >= 1) return null;
    return [px, crop[0] + py * crop[1]];
  }
}
