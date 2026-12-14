// Builds the brand assets from the family crest (carle-crest.PNG, never modified):
//   v2/img/logo.svg            vector crest, transparent background
//   v2/img/favicon-32.png, apple-touch-icon.png
//   v2/img/og.jpg              1200x630 image shown when a link is shared
//
// The vector is traced, not redrawn: the crest is reduced to its flat colours,
// then each colour is traced with potrace and stacked over a silhouette in the
// outline colour, so any seam between two colours reads as part of the outline.
//
// Run: node v2/scripts/build-brand.mjs   (needs ImageMagick and potrace: brew install imagemagick potrace)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'carle-crest.PNG');
const OUT = path.join(ROOT, 'v2/img');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'crest-'));
const magick = (...args) => execFileSync('magick', args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();

const GROUND = '#004E38'; // the green field behind the crest; left transparent in the logo
// Bottom to top. Black outlines go last so they stay crisp.
const LAYERS = [
  ['blue', '#003D76'], ['navy', '#002D59'],
  ['gold', '#FEC415'], ['light gold', '#FEE127'], ['dark gold', '#E2A70D'],
  ['cream', '#FCF7ED'], ['cream shadow', '#D8D4CA'],
  ['silver', '#C6C5C4'], ['steel', '#8E9498'],
  ['red', '#AC2432'], ['brown', '#6A2A14'],
  ['black', '#010403'],
];
const CROP = '936x1195+50+118'; // the crest without its empty green margin

// 1. Flatten to the palette.
const palette = path.join(TMP, 'palette.png');
magick('-size', '1x1', ...[GROUND, ...LAYERS.map((l) => l[1])].map((c) => `xc:${c}`), '+append', palette);
const flat = path.join(TMP, 'flat.png');
// The Mode filter replaces each pixel with the commonest colour around it, which
// clears the specks that soft shading and edge blending leave behind.
magick(SRC, '-alpha', 'off', '-crop', CROP, '+repage', '+dither', '-remap', palette, '-statistic', 'Mode', '5x5', flat);
const [W, H] = magick(flat, '-format', '%w %h', 'info:').split(' ').map(Number);

// 2. Trace the whole silhouette in the outline colour, then each colour on its own on top.
const KEY = '#FF00FF';
function trace(colours) {
  const mask = path.join(TMP, 'mask.pbm');
  magick(flat, '-fill', KEY, ...colours.flatMap((c) => ['-opaque', c]), '-fill', 'white', '+opaque', KEY, '-fill', 'black', '-opaque', KEY, mask);
  const svg = execFileSync('potrace', [mask, '-s', '--flat', '--turdsize', '10', '--alphamax', '1.2', '--opttolerance', '0.8', '-o', '-']).toString();
  return [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1].replace(/\s+/g, ' ').trim()).join(' ');
}
const OUTLINE = LAYERS.at(-1)[1];
const paths = [
  `<path fill="${OUTLINE}" d="${trace(LAYERS.map((l) => l[1]))}"/>`,
  // A hairline stroke in each colour closes the seams between neighbouring shapes.
  ...LAYERS.map(([, colour]) => {
    const d = trace([colour]);
    return d ? `<path fill="${colour}"${colour === OUTLINE ? '' : ` stroke="${colour}" stroke-width="7"`} d="${d}"/>` : '';
  }).filter(Boolean),
];

const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t">
<title id="t">Carle family crest</title>
<g transform="translate(0,${H}) scale(0.1,-0.1)">
${paths.join('\n')}
</g>
</svg>
`;
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'logo.svg'), logo);

// 3. Icons, cut from the original artwork around the shield.
const shield = ['-crop', '620x620+202+560', '+repage'];
magick(SRC, '-alpha', 'off', ...shield, '-resize', '32x32', path.join(OUT, 'favicon-32.png'));
magick(SRC, '-alpha', 'off', ...shield, '-resize', '180x180', path.join(OUT, 'apple-touch-icon.png'));

// 4. Share image: crest on its own green, the book's name beside it.
const serif = '/System/Library/Fonts/Supplemental/Georgia.ttf';
magick('-size', '1200x630', `xc:${GROUND}`,
  '(', SRC, '-alpha', 'off', '-crop', CROP, '+repage', '-resize', 'x540', ')', '-gravity', 'West', '-geometry', '+70+0', '-composite',
  '-fill', 'none', '-stroke', '#FDC500', '-strokewidth', '4', '-draw', 'rectangle 22,22 1177,607',
  '-stroke', 'none', '-fill', '#FDC500', '-font', serif, '-gravity', 'NorthWest',
  '-pointsize', '78', '-annotate', '+560+190', 'MeeMaw Carle’s', '-annotate', '+560+285', 'Recipe Book',
  '-fill', '#F5F5F5', '-pointsize', '34', '-annotate', '+563+400', 'A treasured collection from', '-annotate', '+563+446', 'Alma Finken Carle',
  '-strip', '-quality', '88', path.join(OUT, 'og.jpg'));

fs.rmSync(TMP, { recursive: true });
const kb = (f) => `${(fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0)} KB`;
console.log(`logo.svg ${kb('logo.svg')} (${LAYERS.length} colours, ${W}x${H}), og.jpg ${kb('og.jpg')}, favicon-32.png ${kb('favicon-32.png')}, apple-touch-icon.png ${kb('apple-touch-icon.png')}`);
