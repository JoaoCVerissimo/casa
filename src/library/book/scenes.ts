import { chapters, type Chapter } from '../../data/profile';
import { dice } from '../../lib/dice';
import { candles } from '../../lib/market';
import {
  arches, at, battlements, c, circle, cypress, each, ellipse, house, line, pane, path, pine, rect, star, times, tree, waves,
} from './paper';

/** A piece of card folded along the spine and glued to both pages. */
export interface Piece {
  /** SVG body in paper coordinates (see paper.ts). */
  art: string;
  /** Where its crease meets the spine: -2.5 is the far edge of the book, 2.5 the near one. */
  z: number;
  /** Half width and height, in world units. */
  w: number;
  h: number;
  /** Angle between the glue line and the spine. Below 90 the arms sweep away from the reader. */
  angle: number;
  /** Pages per second the art slides sideways. Only for art that repeats. */
  roll?: number;
  /** Outline of bare card around the cut. */
  edge?: number;
  /** Lettering, set in the page typeface after the art is drawn. */
  words?: { text: string; x: number; y: number; size: number; fill: string }[];
}

export interface Scene {
  id: string;
  /** The table, which is also the page background. */
  table: string;
  /** Text on the table. */
  ink: string;
  sun: { color: string; power: number; from: [number, number, number] };
  fill: { sky: string; ground: string; power: number };
  /** How much the print shines by itself, for scenes with lights on. */
  glow?: number;
  /** What is printed on the two pages. Same coordinates seen from above: 420 by 500, origin at the spine's far end. */
  left: string;
  right: string;
  print: { left: string; right: string; ink: string };
  pieces: Piece[];
}

const day = { color: '#fff4dc', power: 2.5, from: [-4.5, 7, 7.5] as [number, number, number] };
const open = { sky: '#ffffff', ground: '#f6e7d2', power: 1.75 };

/* ------------------------------------------------------------------ 1. Samora Correia */

const football = (x: number, y: number, r: number) =>
  circle(x, y, r, c.paper) +
  path(pentagon(x, y, r * 0.38), c.ink) +
  each(5, (i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    return line(`M${x + Math.cos(a) * r * 0.38} ${y + Math.sin(a) * r * 0.38}L${x + Math.cos(a) * r * 0.72} ${y + Math.sin(a) * r * 0.72}`, c.ink, 3) +
      path(`M${x + Math.cos(a - 0.36) * r * 0.99} ${y + Math.sin(a - 0.36) * r * 0.99}L${x + Math.cos(a) * r * 0.68} ${y + Math.sin(a) * r * 0.68}L${x + Math.cos(a + 0.36) * r * 0.99} ${y + Math.sin(a + 0.36) * r * 0.99}Q${px * 1.0} ${py * 1.0} ${x + Math.cos(a - 0.36) * r * 0.99} ${y + Math.sin(a - 0.36) * r * 0.99}Z`, c.ink);
  });

function pentagon(x: number, y: number, r: number) {
  return 'M' + times(5, (i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return `${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`;
  }).join('L') + 'Z';
}

const stork = (x: number, y: number) =>
  at(x, y,
    line('M-3 0V-26M7 0V-26', c.tomato, 4) +
    path('M-26 -40C-16 -58 16 -56 24 -38C14 -24 -10 -24 -26 -40Z', c.paper) +
    path('M-34 -38L-6 -48L-2 -34Z', c.ink) +
    line('M18 -44C30 -58 20 -66 28 -76', c.paper, 9) +
    circle(29, -79, 8, c.paper) +
    path('M34 -83L66 -76L34 -74Z', c.tomato) +
    circle(31, -81, 2, c.ink));

const shoe = (x: number, y: number, body: string, stripe: string) =>
  at(x, y,
    path('M0 -46C10 -40 20 -40 30 -46C40 -30 62 -22 84 -18C94 -16 96 -8 96 -4H-2C-6 -18 -4 -34 0 -46Z', body) +
    path('M-2 -8H97V-2Q97 0 94 0H0Q-3 0 -3 -4Z', c.paper) +
    line('M34 -36L26 -14M46 -30L38 -12M58 -25L50 -11', stripe, 6));

const shop: Scene = {
  id: 'shop',
  table: '#f6bf3f',
  ink: c.ink,
  sun: day,
  fill: open,
  left: rect(0, 0, 420, 500, '#a8c66c') + each(9, (i) => line(`M-20 ${20 + i * 34}C120 ${-10 + i * 40} 260 ${50 + i * 30} 440 ${10 + i * 40}`, '#94b559', 9)) + path('M0 330C160 300 300 360 420 330V500H0Z', c.sand),
  right: rect(0, 0, 420, 500, '#a8c66c') + each(9, (i) => line(`M-20 ${10 + i * 40}C120 ${50 + i * 34} 260 ${-10 + i * 42} 440 ${30 + i * 36}`, '#94b559', 9)) + path('M0 330C120 360 260 300 420 340V500H0Z', c.sand),
  print: { left: '2018', right: 'Samora Correia', ink: c.ink },
  pieces: [
    {
      z: -2.05, w: 4, h: 3.35, angle: 79,
      art:
        circle(96, -196, 118, c.tomato) +
        path('M-400 0V-112C-290 -168 -170 -150 -60 -122C60 -92 160 -150 270 -142C330 -138 370 -122 400 -108V0Z', c.green) +
        path('M-400 0V-62C-300 -96 -190 -104 -80 -70C40 -34 200 -100 400 -58V0Z', c.leaf) +
        pine(196, 182, 116) + pine(290, 142, 92) + pine(-122, 152, 92) +
        rect(-286, -262, 11, 262, '#6e4630') +
        path('M-330 -262H-230L-248 -240H-312Z', '#8a5a34') +
        line('M-326 -260L-234 -248M-322 -248L-240 -262', '#5f3d22', 5) +
        stork(-292, -260) + at(-250, -258, stork(0, 0), 'scale(-0.8 0.8)'),
    },
    {
      z: -1.05, w: 3.85, h: 2.45, angle: 82,
      art:
        house(-376, 104, 84, c.paper, '#2f74b5') + house(-262, 92, 108, c.pink, c.paper) + house(-160, 78, 80, c.paper, c.sun) +
        // the church
        rect(-74, -150, 66, 150, c.paper) + rect(-74, -150, 8, 150, c.sun) + rect(-16, -150, 8, 150, c.sun) + rect(-80, -156, 78, 9, c.sun) +
        path('M-72 -156L-41 -224L-10 -156Z', c.tomato) + path('M-41 -224L-10 -156H-41Z', c.brick) + line('M-41 -224V-240M-48 -234H-34', c.ink, 4) +
        path('M-54 -106V-126A13 13 0 0 1 -28 -126V-106Z', c.ink) + circle(-41, -110, 7, c.sun) + circle(-41, -78, 13, c.sun) + circle(-41, -78, 9, c.paper) + line('M-41 -78V-85M-41 -78H-36', c.ink, 2.5) +
        rect(-6, -92, 96, 92, c.paper) + path('M-10 -91L42 -128L94 -91Z', c.tomato) + path('M42 -128L94 -91H42Z', c.brick) + path('M30 0V-34A13 13 0 0 1 56 -34V0Z', c.sun) + circle(43, -66, 10, c.sky) +
        house(104, 88, 98, c.paper, c.teal) + house(202, 82, 78, c.sun, c.paper) + house(294, 84, 104, c.paper, '#2f74b5'),
    },
    {
      z: -0.02, w: 2.75, h: 1.95, angle: 84,
      art:
        rect(-256, -152, 512, 152, c.teal) + rect(-256, -152, 512, 12, '#17707a') +
        rect(-150, -188, 300, 48, c.ink, { rx: 5 }) +
        rect(-234, -92, 150, 80, '#cfe9ee') + rect(84, -92, 150, 80, '#cfe9ee') +
        rect(-52, -96, 104, 96, '#17707a') + rect(-44, -88, 42, 88, '#cfe9ee') + rect(2, -88, 42, 88, '#cfe9ee') + circle(-8, -40, 3.5, c.sun) + circle(8, -40, 3.5, c.sun) +
        football(-196, -36, 19) + line('M-118 -18L-150 -74', c.amber, 6) + ellipse(-152, -76, 15, 19, 'none', { stroke: c.amber, 'stroke-width': 5, transform: 'rotate(-30 -152 -76)' }) +
        path('M104 -80H142L150 -66L140 -60V-26H106V-60L96 -66Z', c.tomato) + path('M176 -80H214L222 -66L212 -60V-26H178V-60L168 -66Z', c.sun) +
        each(16, (i) => path(`M${-256 + i * 32} -140H${-224 + i * 32}V-108A16 13 0 0 1 ${-256 + i * 32} -108Z`, i % 2 ? c.paper : c.tomato)),
      words: [{ text: 'Desporto', x: 0, y: -153, size: 36, fill: c.sun }],
    },
    {
      z: 1.2, w: 2.9, h: 1.05, angle: 86,
      art:
        rect(-280, -14, 560, 14, c.paper) + each(28, (i) => rect(-280 + i * 20, i % 2 ? -14 : -7, 10, 7, c.ink)) +
        at(-250, -14, rect(0, -32, 92, 32, c.amber) + rect(-3, -40, 98, 11, c.brick) + rect(8, -66, 84, 27, '#2f74b5') + rect(5, -73, 90, 10, c.navy)) +
        shoe(-138, -14, c.tomato, c.paper) + football(38, -49, 35) + shoe(110, -14, c.navy, c.sun) + circle(238, -30, 16, '#cfe04a') + line('M226 -38C234 -32 234 -24 228 -18', c.paper, 3),
    },
  ],
};

/* ------------------------------------------------------------------ 2. Tomar */

const books = (x: number, y: number) =>
  at(x, y,
    rect(-58, -22, 116, 22, c.tomato) + rect(-50, -18, 106, 14, c.paper) + rect(-58, -22, 10, 22, c.tomato) +
    rect(-48, -42, 104, 20, c.teal) + rect(-40, -38, 94, 12, c.paper) + rect(-48, -42, 9, 20, c.teal) +
    rect(-56, -64, 98, 22, c.sun) + rect(-47, -60, 87, 14, c.paper) + rect(-56, -64, 9, 22, c.sun) +
    path('M-66 -78L-6 -100L54 -78L-6 -58Z', c.ink) + path('M-34 -72V-60C-20 -50 8 -50 22 -60V-72L-6 -60Z', '#2f2a45') + line('M54 -78V-58', c.sun, 3) + rect(50, -60, 8, 12, c.sun));

const tomar: Scene = {
  id: 'tomar',
  table: '#7fb56d',
  ink: '#12231a',
  sun: { ...day, from: [5, 7, 7] },
  fill: open,
  left: rect(0, 0, 420, 500, '#5d9a5b') + each(26, (i) => { const r = dice(i + 5); return ellipse(r() * 420, r() * 300, 26 + r() * 30, 9, '#6fab64'); }) + path('M0 330C140 300 270 350 420 322V420C260 440 130 402 0 426Z', '#4fb0c6') + line('M30 360C90 348 130 366 190 356M230 384C290 374 330 388 390 376M60 396C100 390 130 400 170 394', '#bfe6ee', 5) + path('M0 426C130 402 260 440 420 420V500H0Z', c.sand),
  right: rect(0, 0, 420, 500, '#5d9a5b') + each(26, (i) => { const r = dice(i + 50); return ellipse(r() * 420, r() * 300, 26 + r() * 30, 9, '#6fab64'); }) + path('M0 330C140 356 270 306 420 330V430C270 410 140 446 0 426Z', '#4fb0c6') + line('M40 372C90 382 140 366 190 376M220 352C280 344 320 356 380 350M240 396C290 390 330 402 380 396', '#bfe6ee', 5) + path('M0 426C140 446 270 410 420 430V500H0Z', c.sand),
  print: { left: '2018–21', right: 'Tomar', ink: '#12231a' },
  pieces: [
    {
      z: -2.05, w: 4, h: 3.6, angle: 79,
      art:
        path('M-400 0V-60C-330 -128 -240 -158 -120 -170H170C260 -160 340 -120 400 -52V0Z', c.green) +
        // outer walls
        battlements(-300, -206, 190, 60, 9, c.stone) + battlements(-318, -236, 46, 92, 3, c.sand) + battlements(196, -204, 130, 60, 6, c.stone) + battlements(300, -232, 44, 90, 3, c.sand) +
        // nave with the famous window
        rect(40, -262, 160, 112, c.sand) + rect(120, -262, 80, 112, c.stone) + each(5, (i) => path(`M${40 + i * 34} -262l12 -26l12 26Z`, c.sand)) +
        circle(150, -214, 25, c.sand) + circle(150, -214, 18, c.navy) + each(8, (i) => line(`M150 -214l${Math.cos(i * Math.PI / 4) * 18} ${Math.sin(i * Math.PI / 4) * 18}`, c.sand, 3)) +
        rect(66, -238, 26, 46, c.navy) + path('M62 -238Q79 -262 96 -238', c.stone) +
        // the round church
        rect(-86, -276, 134, 128, c.sand) + rect(-19, -276, 67, 128, c.stone) + each(5, (i) => rect(-86 + i * 31, -276, 10, 128, '#c08f4d')) + each(4, (i) => rect(-68 + i * 31, -246, 10, 42, c.navy)) +
        battlements(-92, -292, 146, 20, 9, c.sand) + rect(-50, -326, 62, 36, c.sand) + rect(-19, -326, 31, 36, c.stone) + battlements(-54, -330, 70, 8, 5, c.sand) +
        // bell cote and banner
        line('M-19 -330V-352', c.ink, 4) + path('M-19 -354H40V-324H-19Z', c.paper) + path('M6 -352h8v10h12v7h-12v10h-8v-10h-12v-7h12Z', c.tomato) +
        cypress(-190, 118) + cypress(-156, 92) + cypress(-220, 82) + cypress(262, 116) + cypress(228, 84) + cypress(-352, 74) + cypress(364, 70) +
        each(12, (i) => { const r = dice(i + 9); return circle(-380 + i * 68 + r() * 20, -14 - r() * 22, 20 + r() * 12, i % 2 ? c.pine : c.leaf); }),
    },
    {
      z: -1.05, w: 3.95, h: 1.7, angle: 82,
      art: arches(-395, -156, 790, 78, 14, 12, c.sand) + arches(-395, -80, 790, 80, 7, 20, '#e2b878') + rect(-395, -160, 790, 9, c.stone) + rect(-395, -84, 790, 8, c.stone),
    },
    {
      z: 0.02, w: 3.5, h: 1.6, angle: 84,
      art:
        tree(-318, 92, 42) + house(-272, 82, 92, c.pink, c.paper) + house(-182, 74, 74, c.paper, c.sun) + tree(-84, 74, 34, c.pine, c.leaf) +
        house(-58, 98, 100, c.sun, c.paper) + house(48, 78, 78, c.paper, '#2f74b5') + tree(148, 88, 38) + house(184, 90, 96, c.paper, c.teal) + tree(306, 74, 36, c.pine, c.leaf) + rect(-350, -8, 700, 8, c.pine),
    },
    {
      z: 1.3, w: 3, h: 1.35, angle: 86,
      art:
        path('M-300 0V-16C-240 -26 -170 -10 -110 -18C-30 -28 60 -10 130 -20C200 -28 250 -14 300 -22V0Z', '#2f8fa8') +
        each(9, (i) => line(`M${-58 + i * 9} -10C${-60 + i * 9} -34 ${-52 + i * 7} -44 ${-62 + i * 12} ${-54 - (i % 3) * 14}`, i % 2 ? c.pine : c.leaf, 5)) + books(168, -16),
    },
  ],
};

/* ------------------------------------------------------------------ 3. The rowing app */

const rowing: Scene = {
  id: 'rowing',
  table: '#17758a',
  ink: '#ffffff',
  sun: { color: '#fff1d6', power: 2.5, from: [-5, 7, 7] },
  fill: { sky: '#ffffff', ground: '#bfe3ea', power: 1.75 },
  left: rect(0, 0, 420, 500, '#1f8aa0') + each(17, (i) => line(`M${-20 + (i % 3) * 30} ${20 + i * 29}q26 -14 52 0t52 0t52 0t52 0t52 0t52 0t52 0t52 0`, i % 2 ? '#2f9db2' : '#1a7a90', 6)),
  right: rect(0, 0, 420, 500, '#1f8aa0') + each(17, (i) => line(`M${-40 + (i % 3) * 30} ${20 + i * 29}q26 -14 52 0t52 0t52 0t52 0t52 0t52 0t52 0t52 0t52 0`, i % 2 ? '#2f9db2' : '#1a7a90', 6)),
  print: { left: '2021', right: 'First client', ink: '#ffffff' },
  pieces: [
    {
      z: -2.05, w: 3.3, h: 3.4, angle: 81,
      art:
        rect(-318, -326, 636, 326, c.ink, { rx: 26 }) + rect(-298, -306, 596, 286, '#bfe6ea') + rect(-298, -190, 596, 170, '#f7d08a') + circle(0, -168, 78, c.tomato) +
        path('M-298 -150C-230 -184 -170 -176 -120 -152C-60 -128 40 -146 298 -140V-20H-298Z', '#2f9db2') +
        path('M298 -170C240 -196 200 -178 170 -150H298Z', c.green) + rect(226, -232, 15, 52, c.paper) + rect(226, -218, 15, 12, c.tomato) + path('M222 -232H245L233 -246Z', c.tomato) +
        circle(0, -316, 3.5, '#5a5570') +
        rect(-280, -290, 148, 58, c.ink, { rx: 9 }) + rect(150, -290, 132, 36, c.ink, { rx: 9 }) + circle(170, -272, 7, c.tomato),
      words: [
        { text: '2:04', x: -206, y: -251, size: 34, fill: '#ffffff' },
        { text: 'Live class', x: 226, y: -266, size: 18, fill: '#ffffff' },
      ],
    },
    { z: -1.25, w: 4, h: 1.35, angle: 83, roll: 0.05, art: waves(112, '#3aa9bd', '#d8f1f2') },
    { z: -0.45, w: 4, h: 1.15, angle: 84, roll: -0.07, art: waves(94, '#218fa6', '#c4e8ec') },
    { z: 0.55, w: 4, h: 0.9, angle: 85, roll: 0.09, art: waves(74, '#17758e', '#a9dbe3') },
    { z: 1.4, w: 4, h: 0.65, angle: 86, roll: -0.11, art: waves(52, '#125d78', '#8fcfda') },
  ],
};

/* ------------------------------------------------------------------ 4. The paper */

/** Neurons as paper lollipops. The engine strings threads between them. */
export const neurons: { z: number; color: string; at: [number, number][] }[] = [
  { z: 1.25, color: '#63d2c1', at: [[-250, -62], [-168, -96], [-84, -58], [84, -58], [168, -96], [250, -62]] },
  { z: 0.3, color: '#f4b41a', at: [[-280, -128], [-196, -172], [-104, -118], [104, -118], [196, -172], [280, -128]] },
  { z: -0.6, color: '#f3a79c', at: [[-226, -196], [-122, -238], [122, -238], [226, -196]] },
  { z: -1.35, color: '#fffdf8', at: [[-250, -286], [250, -286]] },
];

const lollipops = (row: (typeof neurons)[number]) =>
  rect(-300, -10, 600, 10, c.navy) + row.at.map(([x, y]) => rect(x - 3.5, y, 7, -y, '#4a4f86') + circle(x, y, 25, row.color) + circle(x - 7, y - 7, 8, '#ffffff', { opacity: 0.55 })).join('');

const grey = '#c9cddd';
const paper: Scene = {
  id: 'paper',
  table: '#262451',
  ink: '#ffffff',
  sun: { color: '#e9e6ff', power: 2.7, from: [-4, 7, 8] },
  fill: { sky: '#cfd0ff', ground: '#4a3f86', power: 1.5 },
  left: rect(0, 0, 420, 500, '#1b1b44') + each(150, (i) => { const r = dice(i + 3); return rect(18 + (i % 15) * 26, 18 + Math.floor(i / 15) * 34, 6 + r() * 14, 7, r() > 0.94 ? c.tomato : r() > 0.7 ? '#63d2c1' : '#3a3b78', { rx: 3 }); }),
  right: rect(0, 0, 420, 500, '#1b1b44') + each(150, (i) => { const r = dice(i + 300); return rect(18 + (i % 15) * 26, 18 + Math.floor(i / 15) * 34, 6 + r() * 14, 7, r() > 0.94 ? c.tomato : r() > 0.7 ? '#f4b41a' : '#3a3b78', { rx: 3 }); }),
  print: { left: '2022', right: 'Peer reviewed', ink: '#ffffff' },
  pieces: [
    {
      z: -2.1, w: 2.3, h: 3.7, angle: 82,
      art:
        path('M-196 0V-360H156L196 -320V0Z', c.paper) + path('M156 -360V-320H196Z', grey) +
        rect(-172, -338, 96, 9, c.tomato) + rect(-172, -314, 280, 16, c.ink) + rect(-172, -290, 236, 16, c.ink) + rect(-172, -264, 170, 7, grey) +
        each(3, (i) => rect(-150 + i * 62, -238 + i * 10, 40 - i * 6, 62 - i * 20, ['#63d2c1', '#1f8a94', c.navy][i]!) + (i < 2 ? line(`M${-104 + i * 58} -207h12`, c.ink, 4) : '')) + line('M22 -207h16', c.ink, 4) + each(4, (i) => circle(58, -232 + i * 17, 6, c.tomato)) + line('M72 -207h14', c.ink, 4) + each(2, (i) => circle(106, -217 + i * 20, 7, c.sun)) +
        rect(-172, -160, 344, 3, grey) + each(8, (i) => rect(-172, -146 + i * 15, 160 - ((i * 37) % 46), 6, grey) + rect(10, -146 + i * 15, 160 - ((i * 53) % 60), 6, grey)),
    },
    ...neurons.map((row): Piece => ({ z: row.z, w: 3.15, h: Math.max(...row.at.map(([, y]) => -y)) / 100 + 0.4, angle: 85, edge: 3, art: lollipops(row) })),
  ],
};

/* ------------------------------------------------------------------ 5. The long build */

const tower = (x: number, w: number, floors: [number, string, string, number][]) => {
  let y = 0;
  return floors.map(([h, body, bar, kind]) => { y -= h; return pane(x, y, w, h, body, bar, kind); }).join('');
};

const person = (x: number, h: number, body: string, skin: string, extra = '') =>
  path(`M${x - 15} 0V${-h + 34}A15 15 0 0 1 ${x + 15} ${-h + 34}V0Z`, body) + circle(x, -h + 12, 12, skin) + extra;

const platform: Scene = {
  id: 'platform',
  table: '#f29a8b',
  ink: '#2a1230',
  sun: { color: '#ffe7d0', power: 2.6, from: [-6, 6, 7] },
  fill: { sky: '#fff2ee', ground: '#f3b7a4', power: 1.6 },
  left: rect(0, 0, 420, 500, '#e07f78') + each(4, (i) => rect(0, 70 + i * 104, 420, 22, '#f7c3b4')) + each(4, (i) => rect(50 + i * 106, 0, 18, 500, '#f7c3b4')) + each(18, (i) => rect(12 + i * 24, 392, 12, 4, '#e07f78')),
  right: rect(0, 0, 420, 500, '#e07f78') + each(4, (i) => rect(0, 70 + i * 104, 420, 22, '#f7c3b4')) + each(4, (i) => rect(34 + i * 106, 0, 18, 500, '#f7c3b4')) + each(18, (i) => rect(12 + i * 24, 392, 12, 4, '#e07f78')),
  print: { left: '2022–25', right: '3½ years', ink: '#2a1230' },
  pieces: [
    {
      z: -2.05, w: 4, h: 3.95, angle: 80,
      art:
        tower(-392, 92, [[70, c.plum, c.lilac, 1], [64, '#6d3a74', c.pink, 0], [60, c.plum, c.lilac, 2]]) +
        tower(-292, 104, [[78, c.sun, c.paper, 0], [74, c.amber, c.paper, 1], [70, c.sun, c.paper, 3], [62, c.amber, c.paper, 2]]) +
        tower(-180, 88, [[72, c.paper, c.teal, 2], [66, '#e9f4f2', c.teal, 0], [60, c.paper, c.teal, 1]]) +
        tower(-84, 112, [[80, c.navy, c.sky, 1], [76, '#24366b', c.sky, 0], [72, c.navy, c.sky, 3], [66, '#24366b', c.sky, 2]]) +
        tower(36, 90, [[74, c.pink, c.plum, 0], [70, '#f7bdb3', c.plum, 1], [62, c.pink, c.plum, 3]]) +
        tower(134, 108, [[78, c.paper, c.tomato, 1], [72, '#fdeee4', c.tomato, 0], [68, c.paper, c.tomato, 2], [64, '#fdeee4', c.tomato, 3]]) +
        tower(250, 144, [[70, c.teal, c.paper, 0], [66, '#17707a', c.paper, 1]]) +
        // the crane that never leaves
        rect(312, -376, 13, 242, c.sun) + each(11, (i) => line(`M313 ${-150 - i * 20}l11 -14`, c.brick, 3)) + rect(176, -376, 214, 11, c.sun) + path('M312 -376L318 -394L325 -376Z', c.sun) + line('M318 -392L190 -372M318 -392L384 -374', c.brick, 4) + rect(364, -366, 24, 22, c.brick),
    },
    {
      z: -1.0, w: 3.7, h: 2.2, angle: 82,
      art:
        tower(-364, 86, [[62, c.paper, c.plum, 3], [58, '#f6ecf2', c.plum, 0]]) + tower(-270, 94, [[70, c.teal, c.paper, 1], [64, '#17707a', c.paper, 3]]) +
        // the sign-in gate
        rect(-164, -166, 118, 166, c.sun) + path('M-142 0V-86A37 37 0 0 1 -68 -86V0Z', c.navy) + circle(-105, -84, 13, c.sun) + path('M-111 -78H-99L-94 -46H-116Z', c.sun) + battlements(-170, -176, 130, 12, 6, c.sun) +
        tower(-36, 98, [[66, c.tomato, c.paper, 0], [62, c.brick, c.paper, 2]]) + tower(70, 88, [[70, c.paper, c.navy, 1], [62, '#e9edf6', c.navy, 3]]) +
        // search, because that is what the product is
        rect(168, -128, 192, 128, c.plum) + rect(182, -108, 164, 34, c.paper, { rx: 17 }) + circle(204, -91, 8, 'none', { stroke: c.plum, 'stroke-width': 4 }) + line('M210 -85L217 -78', c.plum, 4) + rect(228, -95, 88, 8, c.lilac, { rx: 4 }) + each(3, (i) => rect(182 + i * 57, -60, 50, 44, c.lilac, { rx: 5 })),
    },
    {
      z: 0.1, w: 3.2, h: 1.85, angle: 84,
      art:
        rect(-318, -9, 636, 9, c.plum) + tree(-286, 70, 32) + tree(-222, 54, 26, c.pine, c.leaf) +
        // the assistant
        at(-96, -8,
          line('M0 -112V-134', c.ink, 5) + circle(0, -138, 8, c.tomato) + rect(-44, -112, 88, 62, c.paper, { rx: 20 }) + rect(-32, -98, 64, 32, c.navy, { rx: 14 }) + circle(-14, -82, 6.5, '#63d2c1') + circle(14, -82, 6.5, '#63d2c1') + rect(-34, -48, 68, 48, c.teal, { rx: 13 }) + rect(-54, -44, 15, 34, c.paper, { rx: 7 }) + rect(39, -44, 15, 34, c.paper, { rx: 7 })) +
        path('M-22 -164H128A14 14 0 0 1 142 -150V-100A14 14 0 0 1 128 -86H6L-26 -66L-14 -88A14 14 0 0 1 -36 -100V-150A14 14 0 0 1 -22 -164Z', c.paper) + rect(-14, -146, 128, 9, c.plum, { rx: 4 }) + rect(-14, -128, 104, 9, c.lilac, { rx: 4 }) + rect(-14, -110, 60, 9, c.lilac, { rx: 4 }) +
        tree(206, 72, 34) + tree(268, 56, 27, c.pine, c.leaf),
    },
    {
      z: 1.3, w: 3.1, h: 0.95, angle: 86,
      art:
        rect(-305, -8, 610, 8, c.ink) +
        person(-262, 74, c.teal, '#8a5a3c') + person(-206, 66, c.sun, '#f0c09a') + person(-122, 78, c.tomato, '#c98d62', rect(-104, -34, 24, 18, c.ink, { rx: 3 })) + person(-58, 64, c.navy, '#f0c09a') +
        person(48, 72, c.plum, '#f0c09a') + person(120, 80, c.paper, '#8a5a3c', rect(138, -32, 22, 17, c.brick, { rx: 3 })) + person(196, 66, c.amber, '#c98d62') + person(262, 74, c.teal, '#f0c09a'),
    },
  ],
};

/* ------------------------------------------------------------------ 6. The stage */

/** A dancer in a dozen strokes. */
const dancer = (x: number, s: number, dress: string, skin: string, hair: string, pose: 0 | 1 | 2) => {
  const arms = ['M0 -118C-34 -132 -34 -176 -6 -182M0 -118C34 -132 34 -176 6 -182', 'M0 -118C-30 -126 -58 -146 -72 -158M0 -118C28 -122 56 -112 76 -120', 'M0 -118C-26 -136 -46 -160 -40 -184M0 -118C28 -114 50 -96 66 -88'][pose]!;
  const legs = ['M-3 -62L-4 0M5 -62C26 -44 24 -26 0 -26', 'M-2 -62L-4 0M6 -62C36 -54 62 -56 92 -72', 'M-4 -62C-22 -40 -26 -20 -34 0M6 -62C24 -44 34 -22 52 0'][pose]!;
  return at(x, 0,
    line(legs, skin, 10) + line(arms, skin, 8) + path('M-13 -122C-6 -126 6 -126 13 -122L9 -84H-9Z', dress) +
    (pose === 1 ? path('M-9 -86H9C34 -84 58 -76 64 -66C36 -58 -36 -58 -62 -66C-54 -78 -30 -84 -9 -86Z', dress) : path('M-9 -86H9C22 -70 36 -52 40 -38C16 -46 -16 -46 -40 -38C-36 -52 -22 -70 -9 -86Z', dress)) +
    rect(-4, -134, 8, 14, skin) + circle(0, -143, 12, skin) + path('M-13 -143A13 13 0 0 1 13 -143C6 -150 -6 -150 -13 -143Z', hair) + circle(0, -158, 6.5, hair),
    `scale(${s})`);
};

const stage: Scene = {
  id: 'stage',
  table: '#8d1c30',
  ink: '#ffffff',
  sun: { color: '#ffd9a8', power: 1.35, from: [-3, 7, 8] },
  fill: { sky: '#ffd9cf', ground: '#6b1526', power: 1.25 },
  left: rect(0, 0, 420, 500, '#6e1224') + rect(0, 0, 420, 372, '#c98a4b') + each(13, (i) => rect(0, i * 29, 420, 3, '#ad7139')) + each(24, (i) => rect(((i * 97) % 400), Math.floor(i / 2) * 29, 3, 29, '#ad7139')) + rect(0, 366, 420, 9, c.sun),
  right: rect(0, 0, 420, 500, '#6e1224') + rect(0, 0, 420, 372, '#c98a4b') + each(13, (i) => rect(0, i * 29, 420, 3, '#ad7139')) + each(24, (i) => rect(((i * 61) % 400), Math.floor(i / 2) * 29, 3, 29, '#ad7139')) + rect(0, 366, 420, 9, c.sun),
  print: { left: '2025–26', right: 'PerformaMatch', ink: '#ffffff' },
  pieces: [
    {
      z: -2.0, w: 3.0, h: 3.1, angle: 84, edge: 0,
      art:
        path('M-296 0V-300H296V0Z', c.navy) + each(13, (i) => { const a = Math.PI + (i * Math.PI) / 13; const b = a + Math.PI / 26; return path(`M0 -40L${Math.cos(a) * 520} ${-40 + Math.sin(a) * 520}L${Math.cos(b) * 520} ${-40 + Math.sin(b) * 520}Z`, '#2a3c74'); }) +
        circle(0, -76, 112, c.sun) + circle(0, -76, 88, c.amber) + each(18, (i) => { const r = dice(i + 77); return star(-280 + r() * 560, -290 + r() * 110, 4 + r() * 6, c.paper); }) + rect(-296, -26, 592, 26, c.plum),
    },
    {
      z: -1.6, w: 2.4, h: 2.35, angle: 86,
      art: rect(-236, -8, 472, 8, '#a5622f') + dancer(-122, 1, c.pink, '#c98d62', c.ink, 1) + dancer(4, 1.12, c.paper, '#8a5a3c', '#2b1a12', 0) + dancer(118, 1, '#63d2c1', '#f0c09a', '#7a3b1c', 2),
    },
    {
      z: -1.1, w: 4, h: 3.85, angle: 85,
      art:
        path('M-396 0V-318C-396 -338 -384 -346 -366 -346H-120C-70 -346 -60 -376 0 -376C60 -376 70 -346 120 -346H366C384 -346 396 -338 396 -318V0H268V-214C268 -262 -268 -262 -268 -214V0Z', '#a81f36', { 'fill-rule': 'evenodd' }) +
        each(4, (i) => path(`M${-380 + i * 30} 0V-300h12V0Z`, '#8d1529') + path(`M${368 - i * 30} 0V-300h12V0Z`, '#8d1529')) +
        each(8, (i) => path(`M${-396 + i * 99} -316H${-297 + i * 99}C${-300 + i * 99} -262 ${-393 + i * 99} -262 ${-396 + i * 99} -316Z`, i % 2 ? '#c12a43' : '#b4233b') + line(`M${-392 + i * 99} -296C${-380 + i * 99} -262 ${-313 + i * 99} -262 ${-301 + i * 99} -296`, c.sun, 6)) +
        path('M-396 -318C-396 -338 -384 -346 -366 -346H-120C-70 -346 -60 -376 0 -376C60 -376 70 -346 120 -346H366C384 -346 396 -338 396 -318V-306H-396Z', c.sun) +
        // the two masks
        at(-26, -330, path('M-20 -18H20V2C20 18 8 26 0 26C-8 26 -20 18 -20 2Z', c.paper) + line('M-10 -6h6M4 -6h6M-9 8Q0 18 9 8', c.ink, 3.5)) + at(28, -326, path('M-20 -18H20V2C20 18 8 26 0 26C-8 26 -20 18 -20 2Z', c.pink) + line('M-10 -5h6M4 -5h6M-9 14Q0 5 9 14', c.ink, 3.5)),
    },
    {
      z: 0.15, w: 3.6, h: 0.85, angle: 86,
      art: rect(-355, -22, 710, 22, '#541226') + each(13, (i) => { const r = dice(i + 5); const x = -324 + i * 54; const h = 42 + r() * 16; return path(`M${x - 25} 0V-22A25 17 0 0 1 ${x + 25} -22V0Z`, '#541226') + circle(x, -h, 16, ['#541226', '#6b1a31', '#470e20'][i % 3]!); }),
    },
    {
      z: 1.35, w: 3.5, h: 0.8, angle: 87,
      art: rect(-345, -20, 690, 20, '#3a0b1a') + each(12, (i) => { const r = dice(i + 21); const x = -316 + i * 57.5; const h = 44 + r() * 14; return path(`M${x - 26} 0V-20A26 18 0 0 1 ${x + 26} -20V0Z`, '#3a0b1a') + circle(x, -h, 17, ['#3a0b1a', '#541226', '#2b0713'][i % 3]!) + (i % 4 === 1 ? circle(x, -h - 19, 8, '#3a0b1a') : i % 4 === 3 ? path(`M${x - 24} ${-h - 7}H${x + 24}L${x + 12} ${-h - 12}V${-h - 26}H${x - 12}V${-h - 12}Z`, '#2b0713') : ''); }),
    },
  ],
};

/* ------------------------------------------------------------------ 7. The bridge */

const lit = (seed: number, n: number, x: number, w: number, top: number, bottom: number) => {
  const r = dice(seed);
  return each(n, () => rect(x + r() * w, top + r() * (bottom - top), 7, 9, r() > 0.25 ? '#ffd35c' : '#ff9d5c'));
};
const hanger = (x: number) => {
  // height of the main cable above the deck at x
  const span = (a: number, b: number, sag: number, t: number) => { const u = 1 - t; return u * u * a + 2 * u * t * sag + t * t * b; };
  if (Math.abs(x) <= 200) return span(-268, -268, 60, (x + 200) / 400);
  const t = (400 - Math.abs(x)) / 200;
  return span(-118, -268, -150, t);
};

const now: Scene = {
  id: 'now',
  table: '#1a2752',
  ink: '#ffffff',
  sun: { color: '#cfdaff', power: 1.7, from: [4.5, 7, 6] },
  fill: { sky: '#aebcff', ground: '#3a4c94', power: 1.4 },
  glow: 0.42,
  left: rect(0, 0, 420, 500, '#1c3b6b') + each(60, (i) => { const r = dice(i + 11); return rect(r() * 420, 20 + r() * 370, 20 + r() * 40, 5, r() > 0.55 ? '#ffd35c' : '#3f68a3', { rx: 2.5, opacity: 0.85 }); }) + rect(0, 402, 420, 98, '#33406f') + each(21, (i) => rect(i * 20, 402 + (i % 2) * 6, 20, 6, '#e8e4da')),
  right: rect(0, 0, 420, 500, '#1c3b6b') + each(60, (i) => { const r = dice(i + 211); return rect(r() * 380, 20 + r() * 370, 20 + r() * 40, 5, r() > 0.55 ? '#ffd35c' : '#3f68a3', { rx: 2.5, opacity: 0.85 }); }) + rect(0, 402, 420, 98, '#33406f') + each(21, (i) => rect(i * 20, 402 + (i % 2) * 6, 20, 6, '#e8e4da')),
  print: { left: 'Now', right: 'Lisbon', ink: '#ffffff' },
  pieces: [
    {
      z: -2.05, w: 4, h: 3.9, angle: 80,
      art:
        path('M-400 0A400 380 0 0 1 400 0Z', '#2a3f82') + circle(-150, -268, 54, '#ffe9b0') + circle(-128, -280, 46, '#2a3f82') +
        each(34, (i) => { const r = dice(i + 60); const a = Math.PI + 0.35 + r() * 2.45; const q = 200 + r() * 150; return star(Math.cos(a) * q, Math.sin(a) * q * 0.94, 3.5 + r() * 5, '#ffe9b0'); }) +
        path('M-400 0V-96C-330 -150 -270 -138 -210 -112C-120 -76 -40 -96 60 -88C150 -82 210 -150 290 -146C340 -144 380 -116 400 -90V0Z', '#1d2c5e') +
        // the castle on its hill
        battlements(244, -176, 72, 40, 5, '#3b509a') + battlements(234, -194, 22, 56, 2, '#475eae') + battlements(306, -190, 20, 52, 2, '#475eae') +
        each(17, (i) => { const r = dice(i + 90); const x = -392 + i * 46; const h = 34 + r() * 40; return rect(x, -h, 42, h, ['#e8b7a2', '#e9d3a4', '#9fb4dd', '#d88f8b'][i % 4]!) + path(`M${x - 3} ${-h}L${x + 21} ${-h - 14}L${x + 45} ${-h}Z`, '#a8432f'); }) + lit(4, 52, -390, 770, -62, -12) + lit(8, 14, 220, 120, -132, -108),
    },
    {
      z: -0.75, w: 4, h: 2.95, angle: 86, edge: 0,
      art:
        line('M-400 -118Q-300 -150 -200 -268Q0 60 200 -268Q300 -150 400 -118', '#ff6a4d', 7) +
        each(37, (i) => { const x = -378 + i * 21; const y = hanger(x); return y < -104 ? line(`M${x} ${y.toFixed(0)}V-96`, '#ff8a70', 3.5) : ''; }) +
        rect(-400, -100, 800, 13, '#ff6a4d') + rect(-400, -87, 800, 9, '#c23a22') + each(40, (i) => line(`M${-400 + i * 20} -78l10 -9l10 9`, '#c23a22', 3)) +
        each(2, (i) => { const x = i ? 200 : -200; return rect(x - 25, -280, 13, 280, '#f0563a') + rect(x + 12, -280, 13, 280, '#c23a22') + rect(x - 25, -280, 50, 11, '#f0563a') + each(4, (k) => line(`M${x - 18} ${-264 + k * 42}L${x + 18} ${-226 + k * 42}M${x + 18} ${-264 + k * 42}L${x - 18} ${-226 + k * 42}`, '#d9472c', 5)) + rect(x - 40, -26, 80, 26, '#6f7fae') + circle(x, -286, 5, '#ffd35c'); }) +
        each(16, (i) => circle(-375 + i * 50, -106, 4, '#ffd35c')),
    },
    {
      z: 1.45, w: 3.9, h: 1.3, angle: 86,
      art:
        rect(-388, -18, 776, 18, '#e8e4da') + each(39, (i) => rect(-384 + i * 20, -34, 7, 18, '#e8e4da')) + rect(-388, -40, 776, 8, '#e8e4da') +
        each(4, (i) => { const x = [-340, -190, 190, 340][i]!; return rect(x - 3, -112, 6, 80, c.ink) + path(`M${x - 11} -112H${x + 11}L${x + 8} -126H${x - 8}Z`, '#ffd35c') + rect(x - 13, -128, 26, 4, c.ink); }),
    },
  ],
};

/* ------------------------------------------------------------------ 8. After hours */

const block = (x: number, s: number, front: string, side: string, top: string, mark: string) =>
  at(x, 0, rect(0, -s, s, s, front) + path(`M${s} ${-s}l${s * 0.34} ${-s * 0.3}v${s}l${-s * 0.34} ${s * 0.3}Z`, side) + path(`M0 ${-s}l${s * 0.34} ${-s * 0.3}h${s}l${-s * 0.34} ${s * 0.3}Z`, top) + mark);

const recent = candles.slice(-22);
const scale = 262 / Math.max(...recent.map((k) => k.high));

const bench: Scene = {
  id: 'bench',
  table: '#1f6a57',
  ink: '#ffffff',
  sun: { color: '#ffe6b8', power: 2.6, from: [5.5, 6, 7] },
  fill: { sky: '#e9fff4', ground: '#1b4a3f', power: 1.45 },
  left: rect(0, 0, 420, 500, '#2e8a70') + each(15, (i) => rect(i * 30, 0, 1.6, 500, '#6fc0a5') + rect(0, i * 36, 420, 1.6, '#6fc0a5')) + line('M60 470L330 200', '#bfe9d8', 3) + rect(20, 20, 380, 460, 'none', { stroke: '#bfe9d8', 'stroke-width': 4 }),
  right: rect(0, 0, 420, 500, '#2e8a70') + each(15, (i) => rect(i * 30, 0, 1.6, 500, '#6fc0a5') + rect(0, i * 36, 420, 1.6, '#6fc0a5')) + circle(230, 210, 120, 'none', { stroke: '#bfe9d8', 'stroke-width': 3 }) + rect(20, 20, 380, 460, 'none', { stroke: '#bfe9d8', 'stroke-width': 4 }),
  print: { left: '2026', right: 'On my own time', ink: '#ffffff' },
  pieces: [
    {
      z: -2.05, w: 4, h: 3.1, angle: 80,
      // A real chart: the last 22 months of GitHub activity, trailing twelve months.
      art:
        rect(-396, -14, 792, 14, c.pine) +
        recent.map((k, i) => {
          const x = -384 + i * 35;
          const top = -Math.max(k.open, k.close) * scale - 14;
          const h = Math.max(7, Math.abs(k.close - k.open) * scale);
          const up = k.close >= k.open;
          return rect(x + 8, top, 11, -top - 6, up ? '#f7dfa0' : '#f2b5a6') + rect(x, top, 27, h, up ? c.sun : c.tomato) + line(`M${x + 13.5} ${-k.high * scale - 20}V${-k.low * scale - 10}`, up ? c.sun : c.tomato, 5);
        }).join(''),
    },
    {
      z: -0.95, w: 3.8, h: 1.6, angle: 83,
      art:
        rect(-376, -9, 752, 9, c.brick) + each(4, (i) => line(`M${-262 + i * 156} -52h44`, c.ink, 12) + line(`M${-262 + i * 156} -52h44`, c.sun, 5)) +
        each(5, (i) => block(-366 + i * 156, 96, [c.amber, c.tomato, c.amber, c.tomato, c.amber][i]!, c.brick, '#ffd49a', each(3, (k) => rect(14, -78 + k * 20, 68 - ((i + k) % 3) * 16, 8, c.paper, { rx: 4 })))),
    },
    {
      z: 1.35, w: 3.2, h: 1.15, angle: 86,
      art:
        rect(-312, -9, 624, 9, c.ink) +
        // laptop
        rect(-262, -94, 132, 80, c.ink, { rx: 7 }) + rect(-254, -87, 116, 66, '#24366b') + line('M-244 -72l12 8l-12 8M-226 -54h26', '#63d2c1', 5) + rect(-190, -74, 40, 6, c.pink, { rx: 3 }) + path('M-280 -14H-112L-104 -4H-288Z', '#8d93b3') +
        // coffee
        at(-52, -9, rect(-24, -48, 48, 48, c.tomato, { rx: 7 }) + line('M24 -38C46 -40 46 -10 24 -12', c.tomato, 7) + line('M-10 -58C-18 -70 -2 -76 -10 -88M8 -58C0 -70 16 -76 8 -88', c.paper, 5)) +
        // a pile of books, obviously
        at(86, -9, rect(-54, -20, 116, 20, c.navy) + rect(-46, -16, 106, 12, c.paper) + rect(-44, -40, 100, 20, c.sun) + rect(-36, -36, 90, 12, c.paper) + rect(-52, -62, 108, 22, c.pink) + rect(-43, -58, 97, 14, c.paper) + rect(-38, -80, 88, 18, c.teal) + rect(-30, -76, 78, 10, c.paper)) +
        // pencils
        at(232, -9, line('M-14 -30L-24 -92', c.sun, 9) + line('M0 -30V-100', c.tomato, 9) + line('M12 -30L26 -86', '#63d2c1', 9) + path('M-28 -54H28L22 0H-22Z', c.paper)),
    },
  ],
};

/* ------------------------------------------------------------------ 9. Still paper */

const white = '#ffffff';
const fold = (d: string) => line(d, '#c9cfdc', 3, { 'stroke-dasharray': '9 9' });
const next: Scene = {
  id: 'next',
  table: '#dde4ef',
  ink: '#1b2140',
  sun: { color: '#ffffff', power: 2.35, from: [-7, 5.4, 4.6] },
  fill: { sky: '#ffffff', ground: '#cbd5e8', power: 1.4 },
  left: rect(0, 0, 420, 500, white) + fold('M40 40H380M40 120H380M40 200H380M40 280H380'),
  right: rect(0, 0, 420, 500, white) + fold('M40 80H380M40 160H380M40 240H380M40 320H380'),
  print: { left: 'Next', right: 'Your idea here', ink: '#1b2140' },
  pieces: [
    { z: -2.05, w: 4, h: 3.4, angle: 80, edge: 0, art: circle(120, -212, 112, white) + path('M-400 0V-128C-300 -210 -200 -190 -100 -130C0 -74 160 -190 400 -96V0Z', white) + fold('M-360 -60C-240 -150 -160 -120 -40 -60M60 -70C160 -130 260 -110 380 -50') + circle(120, -212, 88, 'none', { stroke: '#c9cfdc', 'stroke-width': 3, 'stroke-dasharray': '9 9' }) },
    { z: -1.0, w: 3.7, h: 2.5, angle: 82, edge: 0, art: rect(-350, -120, 110, 120, white) + path('M-360 -120L-295 -172L-230 -120Z', white) + rect(-200, -228, 90, 228, white) + rect(-84, -92, 130, 92, white) + rect(76, -176, 104, 176, white) + path('M200 0V-104H350V0Z', white) + path('M190 -104L275 -150L360 -104Z', white) + rect(-366, -10, 732, 10, white) + fold('M-240 -120V-10M-200 -150H-110M-200 -80H-110M-84 -50H46M76 -110H180M200 -60H350') },
    { z: 0.15, w: 3.2, h: 1.7, angle: 84, edge: 0, art: rect(-310, -10, 620, 10, white) + circle(-216, -112, 50, white) + rect(-222, -80, 12, 80, white) + circle(224, -98, 44, white) + rect(218, -70, 12, 70, white) + rect(-70, -132, 140, 86, white, { rx: 8 }) + rect(-6, -60, 12, 60, white) + fold('M-50 -110H50M-50 -90H20M-50 -70H36') + line('M118 0V-108M150 0V-108M118 -24H150M118 -50H150M118 -76H150M118 -100H150', white, 10) },
    { z: 1.35, w: 2.6, h: 0.75, angle: 86, edge: 0, art: rect(-250, -9, 500, 9, white) + rect(-206, -46, 96, 40, white) + path('M-10 0V-26A20 20 0 0 1 30 -26V0Z', white) + circle(10, -52, 13, white) + path('M130 0L160 -56L190 0Z', white) + fold('M-206 -26H-110') },
  ],
};

/** What a chapter gets until somebody draws it: everything cut out and nothing coloured in, on a table of its own. */
const undrawn = (c: Chapter, i: number): Scene => ({
  ...next,
  id: c.id,
  table: ['#cfe3d6', '#efe0c4', '#d5d9ee', '#f0d5cd'][i % 4]!,
  print: { left: c.from.slice(0, 4), right: c.title, ink: '#1b2140' },
});

const drawn = new Map([shop, tomar, rowing, paper, platform, stage, now].map((s) => [s.id, s]));
const years = ({ from, to }: Chapter) => {
  if (!to) return 'Now';
  const [a, b] = [from.slice(0, 4), to.slice(0, 4)];
  return a === b ? a : `${a}–${b.slice(2)}`;
};

export interface Spread {
  id: string;
  /** What is on its bookmark. */
  mark: string;
  scene: Scene;
}

/** The book, in reading order: every chapter in the profile, then what I make after hours, then the blank page. */
export const spreads: Spread[] = [
  ...chapters.map((c, i) => ({ id: c.id, mark: years(c), scene: drawn.get(c.id) ?? undrawn(c, i) })),
  { id: 'bench', mark: 'After hours', scene: bench },
  { id: 'next', mark: 'Next', scene: next },
];

/** Front of the book: 420 by 500, printed like a page. */
export const cover = {
  table: '#8fcbe0',
  ink: '#1d1a2b',
  cloth: c.tomato,
  art:
    rect(0, 0, 420, 500, c.tomato) + rect(0, 0, 26, 500, '#c93a20') + rect(44, 22, 356, 456, 'none', { stroke: '#ffd49a', 'stroke-width': 4 }) +
    circle(226, 326, 84, c.sun) +
    // a skyline made of everything inside
    path('M46 476V404C96 372 150 380 200 398C256 416 330 388 398 402V476Z', '#c93a20') +
    path('M62 470V414H128V470Z', c.paper) + path('M56 416L95 386L134 416Z', c.navy) + rect(88, 438, 16, 32, c.navy) +
    rect(142, 350, 38, 120, c.navy) + each(6, (i) => rect(150 + (i % 2) * 14, 360 + i * 17, 8, 9, c.sun)) +
    line('M190 440Q212 430 238 384Q290 470 342 384Q366 430 392 440', c.paper, 5) + each(9, (i) => { const x = 250 + i * 10; const t = (x - 238) / 104; const y = (1 - t) ** 2 * 384 + 2 * (1 - t) * t * 470 + t * t * 384; return line(`M${x} ${y}V446`, c.paper, 2.5); }) +
    rect(188, 444, 206, 8, c.paper) + rect(233, 378, 9, 92, c.paper) + rect(337, 378, 9, 92, c.paper) +
    rect(46, 468, 352, 7, c.navy),
};
