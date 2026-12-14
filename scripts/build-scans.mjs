// Converts the original page scans, family photos and crest to WebP for the site.
// The PNG originals in "MeeMaw Recipe Book Image File" are never modified.
//
// Run: node scripts/build-scans.mjs   (needs cwebp and ImageMagick: brew install webp imagemagick)

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/recipes.json'), 'utf8'));
const src = path.join(ROOT, 'MeeMaw Recipe Book Image File');
const out = path.join(ROOT, 'scans');
fs.mkdirSync(out, { recursive: true });

let before = 0, after = 0, n = 0;
for (const s of [...data.recipes, ...data.pages].flatMap((r) => r.scans)) {
  const from = path.join(src, s.file);
  const to = path.join(ROOT, s.webp);
  if (!fs.existsSync(to) || fs.statSync(to).mtimeMs < fs.statSync(from).mtimeMs) {
    execFileSync('cwebp', ['-quiet', '-lossless', '-z', '9', from, '-o', to]);
  }
  before += fs.statSync(from).size; after += fs.statSync(to).size; n++;
}
const mb = (b) => (b / 1048576).toFixed(1) + ' MB';
console.log(`${n} scans: ${mb(before)} PNG -> ${mb(after)} WebP (lossless)`);

// Family photos and the crest: web-sized copies. Originals in assets/ stay as they are.
const photos = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/photos.json'), 'utf8')).photos;
fs.mkdirSync(path.join(ROOT, 'photos'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'img'), { recursive: true });
let pBefore = 0, pAfter = 0;
for (const p of photos) {
  const from = path.join(ROOT, 'assets', p.file);
  const to = path.join(ROOT, p.webp);
  if (!fs.existsSync(to)) execFileSync('magick', [from, '-auto-orient', '-resize', '1400x1400>', '-quality', '80', to]);
  pBefore += fs.statSync(from).size; pAfter += fs.statSync(to).size;
}
const crest = path.join(ROOT, 'img/crest.webp');
if (!fs.existsSync(crest)) execFileSync('magick', [path.join(ROOT, 'carle-crest.PNG'), '-resize', '700x', '-quality', '70', crest]);
console.log(`${photos.length} family photos: ${mb(pBefore)} -> ${mb(pAfter)}; crest ${(fs.statSync(crest).size / 1024).toFixed(0)} KB`);
