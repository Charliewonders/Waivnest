import 'server-only';
import sharp from 'sharp';
import { db } from './db';
import { Problem } from './service';

/**
 * Every upload is decoded and drawn again as a new WebP. That proves it is a
 * picture, drops hidden data such as the place it was taken, and caps its size.
 */
export async function savePhoto(file: File, ownerId: string): Promise<string> {
  if (file.size > 4_000_000) throw new Problem('This photo is over 4 MB. Choose a smaller one.');
  let out: { data: Buffer; info: { width: number; height: number } };
  try {
    const picture = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000, failOn: 'error', animated: false });
    if (!['jpeg', 'png', 'webp'].includes((await picture.metadata()).format ?? '')) throw new Error('wrong kind of file');
    out = await picture
      .rotate().resize(1200, 1500, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new Problem('This file could not be read as a photo. Choose a JPG, PNG or WebP.');
  }
  if (out.info.width < 300 || out.info.height < 300) throw new Problem('This photo is too small. Choose one at least 300 pixels wide and tall.');
  if (out.data.length > 600_000) out.data = await sharp(out.data).webp({ quality: 55 }).toBuffer();
  const [row] = await db()<{ id: string }[]>`
    insert into waivnest.photos (owner_id, bytes, width, height) values (${ownerId}, ${out.data}, ${out.info.width}, ${out.info.height}) returning id`;
  return row!.id;
}
