/** Makes the tiny pictures that hold a photo's place until it has loaded. Run after adding a photo to public/pets. */
import { readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const out = {};
for (const file of readdirSync('public/pets').filter((f) => f.endsWith('.webp')).sort()) {
  out[`/pets/${file}`] = `data:image/webp;base64,${(await sharp(`public/pets/${file}`).resize(20, 20, { fit: 'inside' }).webp({ quality: 40 }).toBuffer()).toString('base64')}`;
}
writeFileSync('src/lib/blur.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(Object.keys(out).length, 'photos');
