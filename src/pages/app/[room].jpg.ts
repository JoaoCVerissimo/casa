import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { MOMENTS } from '../../casa/moments';
import { SHOWN } from '../../pocket/shown';

/** What the house looks like on a phone, for whoever is about to put it on one: a postcard, in a format that every shop window takes. */
export const getStaticPaths: GetStaticPaths = () => SHOWN.map(([room]) => ({ params: { room } }));

export const GET: APIRoute = async ({ params }) => {
  const picture = await sharp(`${process.cwd()}/src/casa/postcards/${params.room}-tall-${MOMENTS.indexOf(-1)}.avif`).resize(720, 1280).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(picture), { headers: { 'Content-Type': 'image/jpeg' } });
};
