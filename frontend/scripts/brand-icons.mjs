// Renders the app icons and favicons for both apps from the logo in shared/brand.mjs.
// Run after changing the logo: npm run icons --prefix frontend
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { logoSvg } from '../../shared/brand.mjs';

const root = new URL('../../', import.meta.url);
const png = (svg, size) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png().toBuffer();

// An .ico holding PNG images (supported by every current browser)
const ico = (images) => {
    const header = Buffer.alloc(6 + 16 * images.length);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(images.length, 4);
    let offset = header.length;
    images.forEach(({ size, data }, i) => {
        const at = 6 + 16 * i;
        header.writeUInt8(size === 256 ? 0 : size, at);
        header.writeUInt8(size === 256 ? 0 : size, at + 1);
        header.writeUInt16LE(1, at + 4);
        header.writeUInt16LE(32, at + 6);
        header.writeUInt32LE(data.length, at + 8);
        header.writeUInt32LE(offset, at + 12);
        offset += data.length;
    });
    return Buffer.concat([header, ...images.map(i => i.data)]);
};

const rounded = logoSvg();
const square = logoSvg({ rounded: false });
const maskable = logoSvg({ maskable: true });
const favicon = ico(await Promise.all([16, 32, 48].map(async size => ({ size, data: await png(rounded, size) }))));

const files = {
    'frontend/public/icon.svg': rounded,
    'frontend/public/icon-192.png': await png(rounded, 192),
    'frontend/public/icon-512.png': await png(rounded, 512),
    'frontend/public/icon-maskable-512.png': await png(maskable, 512),
    // iOS rounds the corners itself and shows transparent corners as black
    'frontend/public/apple-touch-icon.png': await png(square, 180),
    'frontend/src/app/favicon.ico': favicon,
    'admin/src/app/favicon.ico': favicon,
};
for (const [path, data] of Object.entries(files)) await writeFile(new URL(path, root), data);
console.log(`Wrote ${Object.keys(files).length} files`);
