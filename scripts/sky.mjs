/**
 * Packs the sky and the earth for the planetarium into four small files in `src/planetarium/sky/`.
 *
 * The stars do not change, so this has done its work already. Should anybody want to do it again:
 *
 *   npm pack d3-celestial@0.7.35    (BSD-3-Clause, Olaf Frohn)
 *   npm pack world-atlas@2.0.2      (ISC, Mike Bostock. The coasts are Natural Earth's, in the public domain)
 *
 * unpack both, and run `node scripts/sky.mjs <d3-celestial>/data <world-atlas> [distances.csv]`.
 *
 * How far away the stars with a name are comes from the Hipparcos satellite, as van Leeuwen worked it out again in 2007.
 * The script asks ESA's archive for that, unless it gets a file with the answer.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [stars, atlas, kept] = process.argv.slice(2);
if (!atlas) throw new Error('Where are the two packages? See the top of this file.');
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const into = (name) => fileURLToPath(new URL(`../src/planetarium/sky/${name}`, import.meta.url));
const said = (name, bytes) => console.log(name, `${(bytes / 1024).toFixed(1)} kB`);

/* The stars: six bytes each, the brightest first. Right ascension, declination, magnitude, colour. */

const all = read(`${stars}/stars.6.json`).features
  .map(({ id, properties: { mag, bv }, geometry: { coordinates: [ra, dec] } }) => ({ id, ra, dec, mag, bv: Number(bv) || 0 }))
  .sort((a, b) => a.mag - b.mag);
const packed = Buffer.alloc(all.length * 6);
all.forEach(({ ra, dec, mag, bv }, i) => {
  packed.writeInt16LE(Math.round((ra / 180) * 32767), i * 6);
  packed.writeInt16LE(Math.round((dec / 90) * 32767), i * 6 + 2);
  packed.writeUInt8(Math.round((mag + 2) * 30), i * 6 + 4);
  packed.writeUInt8(Math.round(Math.min(2.5, Math.max(-0.5, bv)) * 80 + 40), i * 6 + 5);
});
writeFileSync(into('stars.bin'), packed);
said(`${all.length} stars`, packed.length);

/* The figures, in hundredths of a degree, and what everything is called. */

const lines = read(`${stars}/constellations.lines.json`).features.map((f) => [f.id, f.geometry.coordinates]);
const cents = (v) => Math.round(v * 100);
/** Some of them are called something else in Europe, or by most people. */
const SAY = {
  Aquarius: 'Water Bearer', Caelum: 'Engraver’s Chisel', Capricornus: 'Sea Goat', Circinus: 'Pair of Compasses', 'Coma Berenices': 'Hair of Berenice', Crux: 'Southern Cross', Dorado: 'Dolphinfish',
  Equuleus: 'Little Horse', Hydra: 'Water Snake', Hydrus: 'Little Water Snake', Libra: 'Scales', Mensa: 'Table Mountain', Norma: 'Set Square', Ophiuchus: 'Serpent Bearer', Pictor: 'Painter’s Easel', Puppis: 'Stern', Pyxis: 'Ship’s Compass',
  Sculptor: 'Sculptor’s Workshop', 'Serpens Caput': 'Serpent’s Head', 'Serpens Cauda': 'Serpent’s Tail', 'Ursa Major': 'Great Bear', 'Ursa Minor': 'Little Bear', Virgo: 'Maiden',
};
const figures = [];
for (const { id, properties: { name, en, rank }, geometry: { coordinates: [ra, dec] } } of read(`${stars}/constellations.json`).features) {
  // The Serpent comes in two pieces, and both of them have the same letters. They are in the same order in both files.
  const [[, own]] = lines.splice(lines.findIndex(([of]) => of === id), 1);
  figures.push([name, SAY[name] ?? en, Number(rank), cents(ra), cents(dec), own.map((line) => line.flatMap(([a, d]) => [cents(a), cents(d)]))]);
}
if (lines.length) throw new Error(`Lines without a name: ${lines.map(([id]) => id)}`);
const names = read(`${stars}/starnames.json`);
const called = all.flatMap(({ id, mag }, i) => (names[id]?.name && mag < 4.7 ? [{ i, id, name: names[id].name }] : []));

/* How far they are: from the angle by which they move to and fro in the course of a year, in thousandths of an arcsecond. */
const sql = `SELECT hip, plx, e_plx FROM public.hipparcos_newreduction WHERE hip IN (${called.map((s) => s.id)})`;
const csv = kept && existsSync(kept)
  ? readFileSync(kept, 'utf8')
  : await (await fetch('https://gea.esac.esa.int/tap-server/tap/sync', { method: 'POST', body: new URLSearchParams({ REQUEST: 'doQuery', LANG: 'ADQL', FORMAT: 'csv', QUERY: sql }) })).text();
if (!csv.startsWith('hip,plx,e_plx')) throw new Error(`The archive said: ${csv.slice(0, 200)}`);
if (kept) writeFileSync(kept, csv);
const angles = new Map(csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(',').map(Number)).map(([id, plx, off]) => [id, { plx, off }]));
/** In light years, with only those digits that anybody can be sure of. A minus in front means that this is only roughly so. */
const far = (id) => {
  const { plx, off } = angles.get(id) ?? {};
  if (!plx || off / plx > 0.3) return [];
  const years = 3261.56 / plx;
  const unsure = (years * off) / plx;
  const step = 10 ** Math.max(-1, Math.ceil(Math.log10(unsure * 0.8)));
  return [Number((Math.round(years / step) * step * (off / plx > 0.04 ? -1 : 1)).toFixed(1))];
};
const known = called.map(({ i, id, name }) => [i, name, ...far(id)]);
const text = JSON.stringify({ figures, stars: known });
writeFileSync(into('figures.json'), text);
said(`${figures.length} figures, ${known.length} stars with a name`, text.length);

/* The Milky Way: five outlines, each brighter than the one around it, and all of it out of focus. */

{
  const [wide, high] = [1024, 512];
  const y = (dec) => ((90 - dec) / 180) * high;
  /** An outline that goes across the edge of the map goes on there, and does not jump back to the other side. */
  const outline = (ring, shift) => {
    let [last, off] = [ring[0][0], 0];
    const points = ring.map(([ra, dec]) => {
      if (Math.abs(ra - last) > 180) off += ra < last ? 360 : -360;
      last = ra;
      return [((ra + off + 180) / 360 + shift) * wide, y(dec)];
    });
    // One that goes all the way around is the edge of everything below it.
    if (Math.abs(off) > 180) points.push([points.at(-1)[0], high + 9], [points[0][0], high + 9]);
    return `M${points.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}Z`;
  };
  const sum = new Float32Array(wide * high);
  for (const [i, { geometry: { coordinates } }] of read(`${stars}/mw.json`).features.entries()) {
    // Many of them side by side, so that nothing shows where it closes, and nothing is missing that goes on over there.
    const d = [-1, 0, 1, 2, 3].flatMap((k) => coordinates.flat().map((ring) => outline(ring, k))).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide * 3}" height="${high}"><rect width="100%" height="100%"/><path fill="#fff" fill-rule="evenodd" d="${d}"/></svg>`;
    // The fainter it is, the less anybody can say where it ends.
    const soft = await sharp(Buffer.from(svg), { unlimited: true }).blur([17, 12, 8, 6, 4][i]).greyscale().raw().toBuffer({ resolveWithObject: true });
    const { data, info: { channels } } = soft;
    for (let k = 0; k < sum.length; k++) {
      const v = (data[(Math.floor(k / wide) * wide * 3 + wide + (k % wide)) * channels] / 255) * [0.2, 0.2, 0.26, 0.34, 0.5][i];
      sum[k] = 1 - (1 - sum[k]) * (1 - v);
    }
  }
  const out = await sharp(Buffer.from(sum.map((v) => Math.round(v * 255))), { raw: { width: wide, height: high, channels: 1 } }).webp({ quality: 88 }).toBuffer();
  writeFileSync(into('milkyway.webp'), out);
  said('the Milky Way', out.length);
}

/* Land, in tenths of a degree. What would not be seen on a globe is left out. */

{
  const topo = read(`${atlas}/land-50m.json`);
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map((arc) => {
    let [px, py] = [0, 0];
    return arc.map(([dx, dy]) => [(px += dx) * sx + tx, (py += dy) * sy + ty]);
  });
  const ringOf = (list) => list.flatMap((i, k) => {
    const arc = i < 0 ? [...arcs[~i]].reverse() : arcs[i];
    return k ? arc.slice(1) : arc;
  });
  /** Leaves out every point that is less than `off` degrees away from the line without it. */
  const simpler = (points, off) => {
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      const [[ax, ay], [bx, by]] = [points[a], points[b]];
      const squeeze = Math.cos((ay * Math.PI) / 180);
      const [vx, vy] = [(bx - ax) * squeeze, by - ay];
      const long = Math.hypot(vx, vy);
      let [far, at] = [0, -1];
      for (let i = a + 1; i < b; i++) {
        const [qx, qy] = [(points[i][0] - ax) * squeeze, points[i][1] - ay];
        const d = long > 1e-6 ? Math.abs(qx * vy - qy * vx) / long : Math.hypot(qx, qy);
        if (d > far) [far, at] = [d, i];
      }
      if (far > off) {
        keep[at] = 1;
        stack.push([a, at], [at, b]);
      }
    }
    return points.filter((_, i) => keep[i]);
  };
  const areaOf = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length];
    return sum + x * v - u * y;
  }, 0) / 2);
  const shapes = topo.objects.land.type === 'GeometryCollection' ? topo.objects.land.geometries : [topo.objects.land];
  const rings = shapes
    .flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs))
    .flat()
    .map(ringOf)
    .filter((ring) => areaOf(ring) > 0.12)
    .map((ring) => simpler(ring, 0.12).map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]))
    .map((ring) => ring.filter(([x, y], i) => !i || x !== ring[i - 1][0] || y !== ring[i - 1][1]))
    .filter((ring) => ring.length > 3)
    .sort((a, b) => b.length - a.length);
  // Only how far it is from one point to the next.
  const text = JSON.stringify(rings.map((ring) => ring.flatMap(([x, y], i) => (i ? [x - ring[i - 1][0], y - ring[i - 1][1]] : [x, y]))));
  writeFileSync(into('land.json'), text);
  said(`${rings.length} coasts, ${rings.reduce((sum, r) => sum + r.length, 0)} points`, text.length);
}

/* The twelve signs, for the walls: brass on blue, each of them as large as its panel. */

{
  const RAD = Math.PI / 180;
  const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpius', 'Sagittarius', 'Capricornus', 'Aquarius', 'Pisces'];
  const out = signs.map((sign) => {
    const lines = figures.find(([name]) => name === sign)[5].map((line) => Array.from({ length: line.length / 2 }, (_, i) => [line[i * 2] / 100, line[i * 2 + 1] / 100]));
    const every = lines.flat();
    // Its middle, on the inside of the sky. Around there it is as flat as it gets.
    const m = every.reduce(([x, y, z], [a, d]) => [x + Math.cos(d * RAD) * Math.cos(a * RAD), y + Math.cos(d * RAD) * Math.sin(a * RAD), z + Math.sin(d * RAD)], [0, 0, 0]);
    const [a0, d0] = [Math.atan2(m[1], m[0]), Math.atan2(m[2], Math.hypot(m[0], m[1]))];
    const flat = ([a, d]) => {
      const [da, dd] = [a * RAD - a0, d * RAD];
      const k = 2 / (1 + Math.sin(d0) * Math.sin(dd) + Math.cos(d0) * Math.cos(dd) * Math.cos(da));
      // Whoever looks up has the east on their left.
      return [-k * Math.cos(dd) * Math.sin(da), k * (Math.cos(d0) * Math.sin(dd) - Math.sin(d0) * Math.cos(dd) * Math.cos(da))];
    };
    const at = every.map(flat);
    const [west, east] = [Math.min(...at.map((p) => p[0])), Math.max(...at.map((p) => p[0]))];
    const [low, high] = [Math.min(...at.map((p) => p[1])), Math.max(...at.map((p) => p[1]))];
    const scale = Math.min(1.4 / (east - west), 1 / (high - low));
    const points = [];
    const seen = new Map();
    const find = (p) => {
      const key = p.join();
      if (!seen.has(key)) {
        // A line ends at a star, or nearly so.
        const star = all.reduce((best, s) => {
          const far = Math.hypot((s.ra - p[0]) * Math.cos(p[1] * RAD), s.dec - p[1]);
          return far < best.far ? { far, mag: s.mag } : best;
        }, { far: 0.5, mag: 5 });
        const [x, y] = flat(p);
        seen.set(key, points.push([(x - (west + east) / 2) * scale, (y - (low + high) / 2) * scale, star.mag].map((v) => Math.round(v * 1000) / 1000)) - 1);
      }
      return seen.get(key);
    };
    return { name: sign, lines: lines.map((line) => line.map(find)), points };
  });
  const text = JSON.stringify(out);
  writeFileSync(into('zodiac.json'), text);
  said('the zodiac', text.length);
}
