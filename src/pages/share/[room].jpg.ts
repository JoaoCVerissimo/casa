import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { MOMENTS } from '../../casa/moments';
import frames from '../../casa/postcards/frames.json';

/** The picture that goes along with a link to a room, wherever somebody shows it: its postcard, in the shape they all want. */
export const getStaticPaths: GetStaticPaths = () => Object.keys(frames).map((room) => ({ params: { room } }));

/** The sun has just set, and the lamps are on. */
const DUSK = MOMENTS.indexOf(-1);

export const GET: APIRoute = async ({ params }) => {
  const picture = await sharp(`${process.cwd()}/src/casa/postcards/${params.room}-wide-${DUSK}.avif`).resize(1200, 630).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(picture), { headers: { 'Content-Type': 'image/jpeg' } });
};
