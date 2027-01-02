import type { ExpandedTags } from 'exifreader';
import { bytes, many, plain } from '../../lib/numbers';

/** Something a picture says about itself. `why` is for people who do not take photos for a living. */
export interface Row {
  name: string;
  value: string;
  why?: string;
}
export interface Section {
  name: string;
  rows: Row[];
}

/** What matters most, in the order somebody would tell it. */
export interface Known {
  camera: string | null;
  taken: { at: Date; zone: string | null; exact: boolean } | null;
  place: { lat: number; lon: number } | null;
  owner: string | null;
  software: string | null;
  /** How we know that a computer made it up. */
  ai: string | null;
  serial: string | null;
}

type Tag = { description?: unknown; value?: unknown; id?: number };
const NUMBER = (tag: Tag | undefined): number => Number(Array.isArray(tag?.value) ? tag.value[0] : tag?.value);
type Groups = Record<string, Record<string, Tag> | undefined>;

const clean = (v: unknown): string => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();

/** Looks a tag up, in one group after the other. */
function finder(tags: ExpandedTags) {
  const groups = tags as unknown as Groups;
  return (...paths: string[]): string | null => {
    for (const path of paths) {
      const [group, ...name] = path.split('.');
      const tag = groups[group!]?.[name.join('.')];
      const text = clean(tag && typeof tag === 'object' ? (tag.description ?? tag.value) : tag);
      if (text && text !== 'undefined' && text !== '[object Object]') return text;
    }
    return null;
  };
}

/** Reads a date the way cameras write it, 2025:06:12 18:42:07, or the way everybody else does. The clock of the camera counts, wherever it was. */
export function when(text: string | null): Date | null {
  const m = text && /^(\d{4})[:-](\d\d)[:-](\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?/.exec(text);
  if (!m || +m[1]! < 1826 || +m[2]! < 1 || +m[2]! > 12 || +m[3]! < 1) return null;
  return new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)));
}
export const dated = (d: Date): string => d.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^(\w+) /, '$1, ');
export const timed = (d: Date): string => d.toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' });

/** Canon Canon EOS R5 is one Canon too many. */
export function cameraName(make: string | null, model: string | null): string | null {
  if (!model) return make;
  // Nobody says Apple iPhone.
  if (!make || make === 'Apple') return model;
  const first = make.split(/[\s,]/)[0]!;
  return model.toLowerCase().startsWith(first.toLowerCase()) ? model.replace(/^[A-Z]+(?= )/, (w) => (w.length > 4 ? w[0] + w.slice(1).toLowerCase() : w)) : `${/^[A-Z]{5,}$/.test(first) ? first[0] + first.slice(1).toLowerCase() : first} ${model}`;
}

export function know(tags: ExpandedTags): Known {
  const get = finder(tags);
  const taken = when(get('exif.DateTimeOriginal', 'xmp.DateTimeOriginal', 'xmp.DateCreated', 'exif.DateTimeDigitized', 'iptc.Date Created'));
  const other = taken ? null : when(get('exif.DateTime', 'xmp.CreateDate', 'pngText.Creation Time', 'pngText.create-date'));
  const { gps } = tags as { gps?: { Latitude?: number; Longitude?: number } };
  const [lat, lon] = [Number(gps?.Latitude), Number(gps?.Longitude)];
  // Some write 0, 0 when they do not know. That is in the sea south of Ghana.
  const real = Number.isFinite(lat) && Number.isFinite(lon) && gps?.Latitude !== undefined && (lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const source = get('xmp.DigitalSourceType', 'iptc.DigitalSourceType') ?? '';
  const words = [get('exif.Software', 'xmp.CreatorTool'), get('xmp.Credit', 'iptc.Credit'), get('exif.ImageDescription', 'xmp.description')].join(' ');
  const known = /midjourney|stable diffusion|dall[·-]?e|firefly|novelai|comfyui|imagen|made with google ai|flux/i.exec(words)?.[0];
  return {
    camera: cameraName(get('exif.Make', 'xmp.Make'), get('exif.Model', 'xmp.Model')),
    taken: taken || other ? { at: (taken ?? other)!, zone: get(taken ? 'exif.OffsetTimeOriginal' : 'exif.OffsetTime'), exact: !!taken } : null,
    place: real ? { lat, lon } : null,
    owner: get('exif.Artist', 'xmp.creator', 'iptc.By-line', 'exif.CameraOwnerName', 'xmp.OwnerName', 'exif.Copyright', 'xmp.rights', 'iptc.Copyright Notice', 'pngText.Author', 'pngText.Copyright'),
    software: get('exif.Software', 'xmp.CreatorTool', 'pngText.Software', 'iptc.Originating Program')?.replace(/^\d+(\.\d+)*$/, (v) => (/^(iPhone|iPad|iPod)/.test(get('exif.Model') ?? '') ? `iOS ${v}` : v)) ?? null,
    ai: /compositeWithTrained/i.test(source) ? 'It says that parts of it come from an AI.' : /trainedAlgorithmic/i.test(source) ? 'It says that an AI made it.'
      : get('pngText.parameters', 'pngText.prompt', 'pngText.workflow') ? 'The instructions somebody gave to an AI are still in it.'
      : known ? `It mentions ${known}, which makes pictures with an AI.` : null,
    serial: get('exif.BodySerialNumber', 'exif.SerialNumber', 'xmp.SerialNumber', 'exif.InternalSerialNumber', 'exif.CameraSerialNumber'),
  };
}

const upper = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const towards = (degrees: number): string => POINTS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]!;
/** 38°42′30.1″ N */
export function inDegrees(v: number, [plus, minus]: [string, string]): string {
  let s = Math.round(Math.abs(v) * 36_000) / 10;
  const d = Math.floor(s / 3600);
  s -= d * 3600;
  const m = Math.floor(s / 60);
  return `${d}°${String(m).padStart(2, '0')}′${(s - m * 60).toFixed(1).padStart(4, '0')}″ ${v < 0 ? minus : plus}`;
}

/** What the picture says, in groups that make sense to people. */
export function sections(tags: ExpandedTags, known: Known): Section[] {
  const get = finder(tags);
  const out: Section[] = [];
  const add = (name: string, rows: (Row | false | null | undefined | '')[]) => {
    const real = rows.filter((r): r is Row => !!r);
    if (real.length) out.push({ name, rows: real });
  };
  const row = (name: string, value: string | null | undefined, why?: string): Row | null => (value ? { name, value: value.length > 600 ? `${value.slice(0, 600)}…` : value, why } : null);
  const date = (name: string, text: string | null, zone: string | null = null, why?: string): Row | null => {
    const d = when(text);
    return d ? row(name, `${dated(d)}${/[ T]\d\d:/.test(text!) ? `, ${timed(d)}` : ''}${zone ? ` (${zone === '+00:00' ? 'UTC' : `UTC${zone.replace('-', '−')}`})` : ''}`, why) : null;
  };

  add('When', [
    date('Taken', get('exif.DateTimeOriginal', 'xmp.DateTimeOriginal', 'xmp.DateCreated', 'iptc.Date Created'), get('exif.OffsetTimeOriginal'), get('exif.OffsetTimeOriginal') ? undefined : 'By the clock of the camera'),
    get('exif.DateTimeDigitized', 'xmp.CreateDate') !== get('exif.DateTimeOriginal') && date('Turned into a file', get('exif.DateTimeDigitized', 'xmp.CreateDate'), get('exif.OffsetTimeDigitized')),
    get('exif.DateTime') !== get('exif.DateTimeOriginal') && date('Changed', get('exif.DateTime', 'xmp.ModifyDate'), get('exif.OffsetTime')),
    get('exif.GPSDateStamp') && row('By the satellites', [get('exif.GPSDateStamp')!.replace(/:/g, '-'), get('exif.GPSTimeStamp')].filter(Boolean).join(' ') + ' (UTC)'),
  ]);

  const { gps } = tags as { gps?: { Altitude?: number } };
  const facing = Number(get('exif.GPSImgDirection'));
  const speed = get('exif.GPSSpeed');
  const inside = known.place;
  add('Where', [
    inside && row('Place', `${inDegrees(inside.lat, ['N', 'S'])}, ${inDegrees(inside.lon, ['E', 'W'])}`, 'Close enough to find the house'),
    inside && row('For a map', `${inside.lat.toFixed(6)}, ${inside.lon.toFixed(6)}`),
    Number.isFinite(Number(gps?.Altitude)) && gps?.Altitude !== undefined && row('Height', `${plain(Number(gps.Altitude))} metres above the sea`),
    Number.isFinite(facing) && get('exif.GPSImgDirection') && row('Looking', `${upper(towards(facing))} (${plain(facing, 0)}°)`),
    speed && Number(speed) > 0.5 && row('Moving at', `${plain(Number(speed), 0)} ${{ K: 'km/h', M: 'miles an hour', N: 'knots' }[get('exif.GPSSpeedRef')?.[0] ?? 'K'] ?? 'km/h'}`),
    row('Town', [get('iptc.City', 'xmp.City'), get('iptc.Province/State', 'xmp.State'), get('iptc.Country/Primary Location Name', 'xmp.Country')].filter(Boolean).join(', ')),
  ]);

  const exif = (tags as unknown as Groups).exif ?? {};
  const seconds = Number((get('exif.ExposureTime') ?? '').split('/').reduce((a, b, i) => (i ? a / Number(b) : Number(b)), 0));
  const f = Number(/[\d.]+/.exec(get('exif.FNumber')?.replace(/^f\//, '') ?? '')?.[0]);
  const iso = get('exif.ISOSpeedRatings', 'exif.PhotographicSensitivity');
  add('With what', [
    row('Camera', known.camera),
    row('Lens', get('exif.LensModel', 'xmp.Lens', 'exif.LensSpecification')),
    row('Exposure', get('exif.ExposureTime') && `${get('exif.ExposureTime')} s`, seconds ? (seconds <= 1 / 500 ? 'Short enough to freeze a runner' : seconds >= 1 / 15 ? 'Long: whatever moves gets blurred' : undefined) : undefined),
    row('Aperture', f ? `f/${plain(f, 1)}` : null, f ? (f <= 2.8 ? 'Wide open: lots of light, and a soft background' : f >= 11 ? 'Nearly closed: sharp from near to far' : undefined) : undefined),
    row('Sensitivity', iso && `ISO ${iso}`, iso ? (Number(iso) >= 1600 ? 'High: it was dark, and there may be some grain' : Number(iso) <= 100 ? 'Low: there was plenty of light' : undefined) : undefined),
    row('Focal length', [get('exif.FocalLength'), get('exif.FocalLengthIn35mmFilm') && get('exif.FocalLengthIn35mmFilm') !== get('exif.FocalLength') ? `like ${get('exif.FocalLengthIn35mmFilm')} on a film camera` : null].filter(Boolean).join(', ')),
    row('Angle of view', get('composite.FieldOfView')?.replace(' deg', '°')),
    'Flash' in exif && row('Flash', NUMBER(exif.Flash) & 1 ? 'It fired' : 'It did not fire'),
    row('Program', get('exif.ExposureProgram')?.replace(/^Undefined$|^Not defined$/i, '')),
    get('exif.ExposureBiasValue') && !/^[+-]?0(\.0+)?$/.test(get('exif.ExposureBiasValue')!) && row('Made brighter or darker', `${get('exif.ExposureBiasValue')} stops`),
    'WhiteBalance' in exif && row('White balance', NUMBER(exif.WhiteBalance) ? 'Set by hand' : 'Automatic'),
    get('exif.DigitalZoomRatio') && Number(get('exif.DigitalZoomRatio')) > 1 && row('Digital zoom', `${plain(Number(get('exif.DigitalZoomRatio')), 1)}×`),
    row('Serial number', known.serial, 'The same in every photo this camera takes'),
  ]);

  add('Who', [
    row('Made by', get('exif.Artist', 'xmp.creator', 'iptc.By-line', 'pngText.Author')),
    row('Camera belongs to', get('exif.CameraOwnerName', 'xmp.OwnerName')),
    row('Rights', get('exif.Copyright', 'xmp.rights', 'iptc.Copyright Notice', 'pngText.Copyright')),
    row('Credit', get('xmp.Credit', 'iptc.Credit')),
    row('Title', get('xmp.title', 'iptc.Object Name', 'pngText.Title', 'exif.XPTitle')),
    row('Description', get('exif.ImageDescription', 'xmp.description', 'iptc.Caption/Abstract', 'pngText.Description')),
    row('Comment', get('exif.UserComment', 'exif.XPComment', 'pngText.Comment', 'file.Comment')),
    row('Keywords', get('xmp.subject', 'iptc.Keywords', 'exif.XPKeywords')),
    row('Rating', get('xmp.Rating', 'exif.Rating')),
  ]);

  const history = (tags as unknown as Groups).xmp?.History?.value;
  add('Programs', [
    row('Software', known.software),
    get('xmp.CreatorTool') !== known.software && row('Made in', get('xmp.CreatorTool')),
    Array.isArray(history) && history.length > 0 && row('History', many(history.length, 'step')),
    row('Instructions for an AI', get('pngText.parameters', 'pngText.prompt')),
  ]);
  return out;
}

/** The whole thing in a few sentences. */
export function story(known: Known, it: { drawing: boolean; name: string; extra: number; notes: number }): string[] {
  const out: string[] = [];
  const at = known.taken && `on ${dated(known.taken.at)} at ${timed(known.taken.at)}`;
  if (known.camera) out.push(`A photo, taken with ${/^[aeiou]/i.test(known.camera) ? 'an' : 'a'} ${known.camera}${at ? ` ${at}` : ''}.`);
  else if (known.taken) out.push(`${known.taken.exact ? 'Taken' : 'Made'} ${at}. With what, it does not say.`);
  if (known.place) out.push(`It knows exactly where that was. Think twice before you give it to somebody you do not know.`);
  if (known.owner) out.push(`It carries a name: ${known.owner.slice(0, 80)}.`);
  if (known.ai) out.push(known.ai);
  if (known.serial) out.push('It also carries the serial number of the camera, which connects it to every other photo from the same one.');
  if (it.extra > 0) out.push(`After the end of the picture there is more: ${bytes(it.extra)} that do not belong to it.`);
  if (!out.length) out.push(it.drawing ? 'A drawing. It says nothing about who made it.' : it.notes ? 'Nothing in it says who made it, when, or where.' : 'It keeps everything to itself: no camera, no date, no place, no name.');
  return out;
}

/**
 * Phones can take the place out of a photo before a page gets to see it, and do not say so. Then the file that is here knows
 * less than the one on the phone, and whoever sends that one in some other way should know. Empty if there is no reason to
 * think so.
 */
export function doubt(known: Known, kind: string, on: { phone: boolean; apple: boolean }): string {
  if (!on.phone || known.place || (kind !== 'jpeg' && kind !== 'heic')) return '';
  return `A phone may take the place out of a photo before a page gets to see it, so the original may still know where that was.${on.apple ? ' On an iPhone there is a switch for it, under Options, where you pick the photo.' : ''}`;
}

/** What every file has to say, or nobody could show it. It tells nothing about anybody. */
const NEEDED = new Set(['ImageWidth', 'ImageLength', 'Image Width', 'Image Height', 'BitsPerSample', 'Compression', 'PhotometricInterpretation', 'StripOffsets', 'StripByteCounts', 'RowsPerStrip', 'TileWidth', 'TileLength', 'TileOffsets', 'TileByteCounts', 'SamplesPerPixel', 'PlanarConfiguration', 'Predictor', 'SampleFormat', 'ExtraSamples', 'FillOrder', 'PageNumber', 'XPosition', 'YPosition', 'Orientation', 'XResolution', 'YResolution', 'ResolutionUnit', 'YCbCrPositioning', 'YCbCrSubSampling', 'ReferenceBlackWhite', 'WhitePoint', 'PrimaryChromaticities', 'NewSubfileType', 'SubfileType', 'MinSampleValue', 'MaxSampleValue', 'ICC Profile', 'ICC_Profile', 'InterColorProfile', 'JPEGTables', 'Exif IFD Pointer', 'GPS Info IFD Pointer', 'Interoperability IFD Pointer', 'ExifVersion', 'FlashpixVersion', 'ComponentsConfiguration', 'ColorSpace', 'PixelXDimension', 'PixelYDimension', 'ColorMap', 'InkSet', 'YCbCrCoefficients', 'TransferFunction', 'HalftoneHints', 'GrayResponseUnit', 'CellWidth', 'CellLength', 'Thresholding']);
const TALK = new Set(['Exif', 'IPTC', 'XMP', 'PNG text', 'GPS', 'Photoshop', 'Notes of the maker']);
/** The notes that say something about somebody, out of everything there is. */
export const telling = (all: ReturnType<typeof everything>) => all.filter((r) => TALK.has(r.group) && !NEEDED.has(r.name) && !/^Tag (29[123]|32[45]|33[468]|34[0127]|532|34675)$/.test(r.name));

/** Everything there is, for whoever wants to search it. */
export function everything(tags: ExpandedTags): { group: string; name: string; value: string }[] {
  const out: { group: string; name: string; value: string }[] = [];
  const names: Record<string, string> = { exif: 'Exif', iptc: 'IPTC', xmp: 'XMP', icc: 'Colour profile', file: 'File', png: 'PNG', pngFile: 'PNG', pngText: 'PNG text', gif: 'GIF', riff: 'WebP', jfif: 'JFIF', gps: 'GPS', composite: 'Worked out', photoshop: 'Photoshop', makerNotes: 'Notes of the maker', mpf: 'More pictures' };
  const seen = new Set<string>();
  for (const [group, list] of Object.entries(tags as unknown as Groups)) {
    if (group === 'Thumbnail' || !list || typeof list !== 'object') continue;
    for (const [name, tag] of Object.entries(list)) {
      if (name === '_raw' || name === 'MakerNote' || name === 'image' || name === 'base64') continue;
      let value = clean(tag && typeof tag === 'object' ? (tag.description ?? tag.value) : tag);
      if (value === '[object Object]') value = JSON.stringify(tag);
      const line = { group: names[group] ?? group, name: name.replace(/^undefined-(\d+)$/, 'Tag $1'), value: value.length > 400 ? `${value.slice(0, 400)}…` : value };
      const key = JSON.stringify(line);
      if (!seen.has(key) && value) out.push(line);
      seen.add(key);
    }
  }
  return out;
}
