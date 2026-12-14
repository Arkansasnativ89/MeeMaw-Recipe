// Builds data/recipes.json and sitemap.xml from the 1995 cookbook text.
//
// Three layers per recipe:
//   scans    - the original page image(s), never altered
//   original - the 1995 text as transcribed in archive/documentation
//   kitchen  - structured ingredients (scalable, with gram weights) and steps,
//              with diet-era substitutions restored to traditional ingredients
//
// Run: node scripts/build-data.mjs [--report]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OVERRIDES } from './overrides.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'archive/documentation/Alma_Carle_Cookbook.txt');
const SCAN_DIR = path.join(ROOT, 'MeeMaw Recipe Book Image File');
const OUT = path.join(ROOT, 'data/recipes.json');
const REPORT = process.argv.includes('--report');

const lines = new TextDecoder('windows-1252').decode(fs.readFileSync(SRC)).split(/\r?\n/);
const isBullet = (l) => /^\?\s/.test(l) || l === '?';
const unbullet = (l) => l.replace(/^\?\s*/, '');
const slugify = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- front matter: per-recipe notes and page numbers ----------

const START = lines.findIndex((l, i) => i > 300 && l.trim() === 'APPETIZERS, DIPS & SNACKS');
const notes = new Map();
const pages = new Map();
for (let i = 0; i < START; i++) {
  const l = lines[i];
  const page = l.match(/^\?\s+(.+?)\s+-\s+Page\s+(\d+)\s*$/);
  if (page) pages.set(slugify(page[1]), Number(page[2]));
  if (isBullet(l) && /^Notes:/.test(unbullet(l))) {
    let text = unbullet(l).replace(/^Notes:\s*/, '');
    let j = i + 1;
    while (j < START && !isBullet(lines[j]) && lines[j].trim() && !isBullet(lines[j + 1] || '')) {
      text += ' ' + lines[j].trim();
      j++;
    }
    notes.set(slugify(lines[i - 1]), text.replace(/\s+/g, ' ').replace(/\s+\./g, '.').trim());
  }
}

// ---------- recipe section: split into recipes ----------

const CATEGORY_MAP = {
  'APPETIZERS, DIPS & SNACKS': 'Appetizers, Dips and Snacks',
  'BREADS, ROLLS & BREAKFAST': 'Breads, Rolls and Breakfast',
  CAKES: 'Cakes',
  CANDY: 'Candy',
  'COOKIES & BARS': 'Cookies and Bars',
  'DESSERTS (MISC)': 'Desserts',
  'ICINGS, GLAZES & SAUCES': 'Icings, Glazes and Sauces',
  'JAMS, JELLIES & PICKLES': 'Jams, Jellies and Pickles',
  'MAIN DISHES (BEEF & PORK)': 'Main Dishes',
  'MAIN DISHES (POULTRY)': 'Main Dishes',
  'MAIN DISHES (SEAFOOD)': 'Main Dishes',
  'MAIN DISHES (VEGETARIAN/CHEESE)': 'Main Dishes',
  'PIES & PASTRY FILLINGS': 'Pies and Pastry Fillings',
  SALADS: 'Salads',
  'SIDE DISHES': 'Side Dishes',
  SOUPS: 'Soups',
};

function isTitle(l) {
  if (!l || isBullet(l)) return false;
  const bare = l.replace(/\([^)]*\)/g, '').trim();
  const letters = bare.replace(/[^A-Za-zÀ-ÿ]/g, '');
  return letters.length >= 4 && letters === letters.toUpperCase();
}

const SMALL = new Set(['and', 'or', 'of', 'with', 'the', 'in', 'a']);
function titleCase(s) {
  return s.toLowerCase().replace(/(^|[\s(/-])([a-zà-ÿ])([a-zà-ÿ']*)/g, (m, pre, a, rest, off) => {
    const w = a + rest;
    if (off > 0 && SMALL.has(w) && pre !== '(') return pre + w;
    return pre + a.toUpperCase() + rest;
  });
}

const raw = [];
let category = null;
let cur = null;
for (let i = START; i < lines.length; i++) {
  const l = lines[i].replace(/\s+$/, '');
  if (CATEGORY_MAP[l.trim()]) { category = CATEGORY_MAP[l.trim()]; cur = null; continue; }
  if (isTitle(l)) {
    cur = { heading: l.trim(), category, body: [] };
    raw.push(cur);
    continue;
  }
  if (cur) cur.body.push(l);
}

// ---------- body -> blocks ----------

// A block is { type: 'ingredients' | 'text', label, items | text }.
function toBlocks(body) {
  const items = [];
  const pre = [];
  for (const l of body) {
    if (isBullet(l)) items.push(unbullet(l).trim());
    else if (!l.trim()) continue;
    else if (items.length) items[items.length - 1] += ' ' + l.trim();
    else pre.push(l.trim());
  }
  const blocks = [];
  let mode = null;
  if (pre[0] === 'Ingredient') {
    let n = 0;
    while (/^(For |Regular|Larger)/.test(pre[1 + n] || '')) n++;
    const columns = pre.slice(1, 1 + n);
    const rows = [];
    for (let i = 1 + n; i + n < pre.length + 0 && i + n <= pre.length - 1 + 0; i += n + 1) rows.push(pre.slice(i, i + n + 1));
    const line = (name, v) => (/[a-z]/i.test(v) ? `${v} of ${name.toLowerCase()}` : `${v} ${name.toLowerCase()}`);
    blocks.push({ type: 'ingredients', label: null, items: rows.map((r) => line(r[0], r[1])), table: { columns, rows } });
  }
  const pushText = (label, text) => {
    text = text.replace(/\s+/g, ' ').trim();
    if (text) blocks.push({ type: 'text', label, text });
  };
  for (const it of items) {
    if (!it) continue;
    const inst = it.match(/^((?:Step \d+ |Topping |Filling |Crust |Icing |Frosting )?Instructions?(?: \([^)]*\))?)\s*:?\s*(.*)$/i);
    if (inst && /^(step|topping|filling|crust|icing|frosting|instructions?)/i.test(it)) {
      const label = /^instructions?$/i.test(inst[1]) ? null : inst[1];
      mode = 'text';
      pushText(label, inst[2]);
      continue;
    }
    const grp = it.match(/^(.*?):?\s*Ingredients:\s*$/i);
    if (grp && grp[1]) {
      mode = 'ingredients';
      blocks.push({ type: 'ingredients', label: grp[1].replace(/^Step \d+:\s*/i, '').trim(), items: [] });
      continue;
    }
    const head = it.match(/^([A-Z][\w #&()/'’-]{0,45}?):?\s*$/);
    if (head && (it.endsWith(':') || /^Ingredients$/i.test(it))) {
      mode = 'ingredients';
      const label = /^ingredients$/i.test(head[1]) ? null : head[1].replace(/\s*Ingredients$/i, '');
      blocks.push({ type: 'ingredients', label, items: [] });
      continue;
    }
    const labelled = it.match(/^([A-Z][\w #&()/'’-]{2,45}?):\s+(.+)$/);
    if (labelled && !/^\d/.test(it)) {
      if (/dippers/i.test(labelled[1])) {
        blocks.push({ type: 'ingredients', label: labelled[1], items: [labelled[2]] });
        mode = 'ingredients';
      } else {
        pushText(labelled[1], labelled[2]);
        mode = 'text';
      }
      continue;
    }
    const looksLikeProse = it.length > 130 || /\.\s+[A-Z]/.test(it);
    if (mode === 'ingredients' && !looksLikeProse) {
      blocks[blocks.length - 1].items.push(it);
    } else if (mode === null && !looksLikeProse) {
      blocks.push({ type: 'ingredients', label: null, items: [it] });
      mode = 'ingredients';
    } else {
      pushText(null, it);
      mode = 'text';
    }
  }
  return { blocks: blocks.filter((b) => b.type === 'text' || b.items.length), pre: pre[0] === 'Ingredient' ? [] : pre };
}

// ---------- ingredient parsing ----------

const WORD_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const UNITS = [
  [/^(cups?|c\.)(?=\s|$)/i, 'cup'],
  [/^(tablespoons?|tbsps?\.?|tbs\.?)(?=\s|$)/i, 'tbsp'],
  [/^(teaspoons?|tsps?\.?)(?=\s|$)/i, 'tsp'],
  [/^(pounds?|lbs?\.?)(?=\s|$)/i, 'lb'],
  [/^(ounces?|oz\.?)(?=\s|$)/i, 'oz'],
  [/^(sticks?)(?=\s|$)/i, 'stick'],
  [/^(pints?)(?=\s|$)/i, 'pint'],
  [/^(quarts?)(?=\s|$)/i, 'quart'],
  [/^(gallons?)(?=\s|$)/i, 'gallon'],
  [/^(packages?|pkgs?\.?)(?=\s|$)/i, 'package'],
  [/^(cans?)(?=\s|$)/i, 'can'],
  [/^(cloves?)(?=\s|$)/i, 'clove'],
  [/^(drops?)(?=\s|$)/i, 'drop'],
  [/^(dash(?:es)?)(?=\s|$)/i, 'dash'],
  [/^(pinch(?:es)?)(?=\s|$)/i, 'pinch'],
  [/^(envelopes?)(?=\s|$)/i, 'envelope'],
  [/^(squares?)(?=\s|$)/i, 'square'],
  [/^(slices?)(?=\s|$)/i, 'slice'],
  [/^(jars?)(?=\s|$)/i, 'jar'],
  [/^(bunch(?:es)?)(?=\s|$)/i, 'bunch'],
  [/^(stalks?)(?=\s|$)/i, 'stalk'],
  [/^(heads?)(?=\s|$)/i, 'head'],
  [/^(box(?:es)?)(?=\s|$)/i, 'box'],
  [/^(bottles?)(?=\s|$)/i, 'bottle'],
];

const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)`;
const QTY_RE = new RegExp(String.raw`^(${NUM})(?:\s*(?:to|-|–)\s*(${NUM}))?\s*`);
function num(s) {
  return s.trim().split(/\s+/).reduce((a, p) => {
    if (p.includes('/')) { const [n, d] = p.split('/').map(Number); return a + n / d; }
    return a + Number(p);
  }, 0);
}

export function parseIngredient(rawLine) {
  let s = rawLine.replace(/\*+$/, '').replace(/\s+/g, ' ').trim();
  s = s.replace(/(\d)\s*&\s*(\d+\/\d+)/g, '$1 $2').replace(/(\d)-(\d+\/\d+)/g, '$1 $2');
  s = s.replace(/^(one|two|three|four|five|six|seven|eight|nine|ten|twelve)\b/i, (m) => String(WORD_NUM[m.toLowerCase()]));
  const ing = { qty: null, qtyMax: null, unit: null, item: s, size: null };
  const q = s.match(QTY_RE);
  if (!q) return ing;
  ing.qty = num(q[1]);
  if (q[2]) ing.qtyMax = num(q[2]);
  let rest = s.slice(q[0].length);
  // "1 (8 oz) package ..." / "3 ounce package of ..."
  const sized = rest.match(/^\(([^)]*)\)\s*/);
  if (sized) { ing.size = sized[1]; rest = rest.slice(sized[0].length); }
  const ozPkg = rest.match(/^(ounces?|oz\.?)\s+(packages?|cans?|jars?|box(?:es)?)\s+(?:of\s+)?/i);
  if (ozPkg) {
    ing.unit = 'oz';
    ing.item = rest.slice(ozPkg[0].length);
    ing.container = ozPkg[2].toLowerCase();
    return ing;
  }
  for (const [re, unit] of UNITS) {
    const m = rest.match(re);
    if (m) { ing.unit = unit; rest = rest.slice(m[0].length).trim(); break; }
  }
  if (!ing.size) {
    const sized2 = rest.match(/^\(([^)]*(?:oz|ounce|stick|pound|lb)[^)]*)\)\s*/i);
    if (sized2) { ing.size = sized2[1]; rest = rest.slice(sized2[0].length); }
  }
  ing.item = rest.replace(/^of\s+/i, '').trim();
  return ing;
}

// ---------- restorations (the 1995 diet swaps, put back) ----------

const KEEP_OIL = /carrot cake|pumpkin bread|apple cake|salad|pizza|spaghetti|fettuccine|lasagna|shells|tomato sauce|peppers|relish|pickles|brisket|sausage|roasted nuts|pate/i;
const FRY = /croquettes|hush pupp/i;
const BEEF = /chili|roast/i;
const BAKING_CATS = new Set(['Breads, Rolls and Breakfast', 'Cakes', 'Cookies and Bars', 'Desserts', 'Pies and Pastry Fillings', 'Icings, Glazes and Sauces', 'Candy']);
const KEEP_WHITES = /meringue|divinity|frosting|white cake|cocoanut cake|jelly roll/i;
const DAIRY = String.raw`(?:cream cheese|neufchatel cheese|cheddar cheese|sharp cheddar cheese|ricotta cheese|cottage cheese|mozzarella(?: cheese)?|yogurt|mayonnaise|sour cream|buttermilk|shredded cheddar cheese|Cracker Barrel sharp cheddar cheese|cheese)`;
const LIGHT = String.raw`(?:fat[- ]free|non[- ]?fat|no-fat or low fat|low[- ]fat|reduced[- ]fat|1% fat|light|lite|part[- ]skim)`;

function oilFor(recipe) {
  if (/corn ?bread/i.test(recipe.title)) return ['bacon drippings or melted butter', 'drippings'];
  if (FRY.test(recipe.title)) return ['lard, for frying', 'lard'];
  if (BEEF.test(recipe.title)) return ['lard or bacon drippings', 'drippings'];
  if (BAKING_CATS.has(recipe.category)) return ['melted butter', 'melted butter'];
  return ['butter', 'butter'];
}

// Returns { ing, why } when a line is restored, otherwise null.
function restore(ing, recipe, ctx) {
  const before = ing.item;
  let item = ing.item;
  let { qty, qtyMax, unit } = ing;
  const why = [];

  // eggs
  if (/egg (substitute|beaters)/i.test(item)) {
    if (/^egg (substitute|beaters)/i.test(item) && unit === 'cup') {
      qty = qty * 4; if (qtyMax) qtyMax *= 4; unit = null;
      item = item.replace(/^egg (substitute|beaters)/i, qty === 1 ? 'large egg' : 'large eggs');
    } else {
      item = item
        .replace(/\s*,?\s*\(?\s*\bor\b\s+(?:equivalent in\s+)?egg (?:substitute|beaters)\)?(?:\s*\(1\/4 cup\))?/i, '')
        .replace(/\s+OR egg substitute/i, '')
        .replace(/\s+,/g, ',').trim();
    }
    why.push('Whole eggs, no egg substitute');
  } else if (/^(beaten )?egg whites?\b/i.test(item) && !ctx.hasYolks && !KEEP_WHITES.test(recipe.title)) {
    const whole = Math.max(1, Math.ceil(qty / 2));
    item = item.replace(/^(beaten )?egg whites?(, beaten stiff)?/i, (m, b) => (b || '') + (whole === 1 ? 'large egg' : 'large eggs'));
    qty = whole; qtyMax = null;
    why.push('Whole eggs in place of egg whites (2 whites = 1 egg)');
    ctx.whitesSwapped = true;
  }

  // butter for margarine
  if (/margarine|oleo/i.test(item)) {
    item = item
      .replace(/\bbutter,? or margarine\b/i, 'butter')
      .replace(/"buttered" \(with margarine\)/i, 'buttered')
      .replace(/\b(?:reduced calorie |soft |diet )?(?:margarine|oleo)\b/gi, 'butter')
      .replace(/^Soft butter$/i, 'Softened butter');
    why.push('Real butter in place of margarine');
  }

  // fats for vegetable oil
  const oilRe = /\b(?:(?:vegetable|salad|cooking|safflower or canola|canola|corn) oil|salad or olive oil)\b|^oil\b/i;
  if (oilRe.test(item) && !/in oil/i.test(item) && !KEEP_OIL.test(recipe.title)) {
    const [fat, short] = oilFor(recipe);
    item = item.replace(oilRe, fat);
    ctx.oilTo = short;
    why.push(`${fat[0].toUpperCase()}${fat.slice(1).replace(/,.*$/, '')} in place of vegetable oil`);
  }

  // whole milk and full-fat dairy
  const milkRe = /\s*\((?:2%,?\s*)?1\/2%,?\s*(?:or\s+)?skim(?: milk)?\)|\b(?:skim|1\/2%|2%) milk\b|\bmilk \(2%[^)]*\)/i;
  if (milkRe.test(item)) {
    item = item.replace(/\s*\((?:2%,?\s*)?1\/2%,?\s*(?:or\s+)?skim(?: milk)?\)/i, '').replace(/\b(?:skim|1\/2%|2%) milk\b/i, 'milk');
    item = item.replace(/^(scalded |cold )?milk\b/i, (m, a) => 'whole milk' + (a ? ', ' + a.trim() : ''));
    item = item.replace(/^whole milk, (scalded|cold)\s+scalded/i, 'whole milk, scalded');
    item = item.replace(/^whole milk (scalded|cold)\b/i, 'whole milk, $1');
    why.push('Whole milk in place of skim');
  }
  if (/evaporated/i.test(item) && /skim/i.test(item)) {
    item = item.replace(/skimmed, evaporated milk/i, 'evaporated milk').replace(/evaporated skim milk/i, 'evaporated milk');
    why.push('Regular evaporated milk');
  }
  const lightRe = new RegExp(String.raw`\b${LIGHT}\s+(?=${DAIRY})`, 'i');
  const lightAfter = /\s*\((?:no-fat or low fat)\)/i;
  if (lightRe.test(item) || lightAfter.test(item)) {
    item = item.replace(new RegExp(String.raw`\b${LIGHT}\s+(?=${DAIRY})`, 'gi'), '').replace(lightAfter, '')
      .replace(/neufchatel cheese/i, 'cream cheese');
    if (/^yogurt, or sour cream/i.test(item)) { item = item.replace(/^yogurt, or sour cream/i, 'sour cream'); ctx.sourCream = true; }
    why.push('Full-fat dairy');
  }
  if (/cool whip/i.test(item)) {
    item = item.replace(/(?:light\s+)?cool whip/i, 'sweetened whipped cream');
    why.push('Real whipped cream');
  }

  // odds and ends
  if (/imitation crab/i.test(item)) { item = item.replace(/imitation crab/i, 'lump crab meat'); why.push('Real crab'); }
  if (/turkey ham/i.test(item)) {
    item = item.replace(/Ham or turkey ham/i, 'Ham').replace(/turkey ham/i, 'ham');
    why.push('Ham in place of turkey ham');
  }
  if (/de-fatted/i.test(item)) { item = item.replace(/\s*\(de-fatted\)/i, '').replace(/de-fatted\s+/i, ''); why.push('Regular broth'); }
  if (/nonstick|^pam\b/i.test(item)) { item = 'Butter, for the pan'; qty = null; unit = null; why.push('Butter the pan instead of spray'); }

  if (!why.length) return null;
  item = item.replace(/\s+/g, ' ').trim();
  return { ing: { ...ing, qty, qtyMax, unit, item }, why: why.join('; '), before };
}

function restoreText(text, recipe, ctx) {
  let t = text;
  t = t.replace(/\b[Cc]oat(?:ing)? ([^.;]{1,90}?) with (?:a |an )?(?:butter flavored )?non[- ]{0,2}stick(?: vegetable)?(?: oil| cooking)? spray/g, 'Grease $1 with butter');
  t = t.replace(/\b(?:that (?:has|have) been |lightly |well )*coated with (?:a |an )?(?:butter flavored )?non[- ]{0,2}stick(?: vegetable)?(?: oil| cooking)? spray/gi, 'greased with butter');
  t = t.replace(/\b[Ss]pray(?:ed)? ([^.;]{1,60}?) with (?:the |a )?(?:(?:butter flavored )?non[- ]{0,2}stick(?: vegetable)?(?: oil| cooking)? spray|Pam)/g, 'Brush $1 with melted butter');
  t = t.replace(/(?:a |the )?(?:butter flavored )?non[- ]{0,2}stick(?: vegetable)?(?: oil| cooking)? spray/gi, 'butter');
  t = t.replace(/\bPam\b/g, 'melted butter');
  t = t.replace(/\b(?:lightly )?coated with spray\b/gi, 'greased with butter').replace(/\bCoat (\w+) with spray\b/g, 'Brush $1 with melted butter');
  t = t.replace(/\b(?:which has been |that has been )?(?:coated|sprayed) with (?:a |an )?(?:vegetable |cooking )+spray\b/gi, 'greased with butter');
  t = t.replace(/\bCoat ([^.;]{1,60}?) with spray\b/g, 'Grease $1');
  t = t.replace(new RegExp(String.raw`\b${LIGHT}\s+(?=${DAIRY})`, 'gi'), '');
  t = t.replace(/\s*\(?\bor (?:equivalent in )?egg (?:substitute|beaters)\)?/gi, '');
  t = t.replace(/\b(?:eggs? OR )?egg (?:substitute|beaters)\b/gi, 'eggs');
  t = t.replace(/\b(?:unsalted |soft |reduced calorie )?(?:margarine|oleo)\b/gi, 'butter').replace(/\bbutter,? or butter\b/gi, 'butter');
  t = t.replace(/\bbutter flavored oil, or butter\b/gi, 'melted butter');
  t = t.replace(/\bskim milk\b/gi, 'milk').replace(/(?:light\s+)?Cool Whip/gi, 'whipped cream');
  t = t.replace(/imitation crab/gi, 'crab').replace(/turkey ham/gi, 'ham');
  if (ctx.sourCream) t = t.replace(/\byogurt\b/gi, 'sour cream');
  if (ctx.whitesSwapped) {
    t = t.replace(/Beat egg whites with an electric beater until stiff\./i, 'Beat the eggs until light.');
    t = t.replace(/\bthe egg whites\b/gi, 'the eggs').replace(/\begg whites\b/gi, 'eggs');
    t = t.replace(/\begg white\b/gi, 'egg');
  }
  if (ctx.oilTo) t = t.replace(/\b(?:vegetable |salad |cooking )?oil\b(?! spray)/gi, (m, off) => (/olive |sesame |anise $/i.test(t.slice(Math.max(0, off - 7), off)) ? m : ctx.oilTo));
  return t;
}

// ---------- gram weights ----------

// grams per US cup. Dry goods follow the King Arthur chart already in this repo
// (ingredients.js); liquids use their measured density.
const DENSITY = [
  [/cake flour/, 120], [/whole wheat flour/, 113], [/bread flour|flour/, 120],
  [/powdered sugar|confectioner'?s'? sugar|icing sugar/, 113], [/brown sugar/, 213], [/sugar/, 198],
  [/yellow cornmeal/, 156], [/white cornmeal|plain cornmeal|cornmeal|corn meal/, 138],
  [/cornstarch|corn starch/, 112], [/cocoa/, 84], [/baking powder/, 192], [/baking soda|soda\b/, 288],
  [/cream of tartar/, 160], [/\bsalt\b/, 288],
  [/cinnamon|nutmeg|cloves|allspice|ginger|mace|paprika|chili powder|dry mustard|cumin|pepper\b|anise seed|cardamom/, 125],
  [/oregano|basil|thyme|parsley|sage|rosemary|marjoram/, 48],
  [/vanilla|extract|flavoring/, 208], [/honey/, 336], [/molasses|sorghum/, 340], [/karo|corn syrup|syrup/, 328],
  [/peanut butter/, 270], [/sweetened condensed/, 312], [/evaporated milk/, 252],
  [/buttermilk|sour milk/, 245], [/sour cream|yogurt/, 227], [/cream cheese/, 227], [/cottage cheese/, 226],
  [/ricotta/, 227], [/parmesan/, 100], [/cheese/, 113], [/whipping cream|heavy cream|cream\b/, 238], [/milk/, 245],
  [/mayonnaise/, 226], [/lard|drippings/, 205], [/shortening|crisco/, 184], [/butter/, 227],
  [/olive oil|sesame oil|\boil\b/, 218],
  [/oats|oatmeal/, 89], [/raisins|currants/, 149], [/dates/, 149], [/cocoanut|coconut/, 85],
  [/pecans|walnuts|nuts|almonds|peanuts/, 114], [/chocolate chips|chocolate morsels|chocolate bits/, 170],
  [/graham cracker crumbs/, 100], [/bread crumbs|breadcrumbs|cracker crumbs/, 112],
  [/brown rice|rice/, 198], [/cranberries/, 99], [/blueberries/, 155], [/strawberries/, 167],
  [/pumpkin/, 227], [/applesauce/, 255], [/bananas?/, 227], [/crushed pineapple|pineapple/, 256],
  [/jam|jelly|preserves/, 340], [/catsup|ketchup|chili sauce|tomato sauce|tomato puree/, 245], [/tomato paste/, 262],
  [/onions?/, 142], [/celery/, 120], [/carrots?/, 128], [/green peppers?|bell peppers?|peppers/, 142],
  [/mushrooms/, 78], [/garlic/, 224],
  [/water|broth|stock|juice|vinegar|wine|brandy|coffee|bourbon|whiskey|rum|sherry|worcestershire|soy sauce|liquid/, 237],
];
const EACH = [
  [/egg yolks?/, 18], [/egg whites?/, 33], [/\beggs?\b/, 50],
];
const VOLUME = { cup: 1, tbsp: 1 / 16, tsp: 1 / 48, pint: 2, quart: 4, gallon: 16 };
const WEIGHT = { lb: 453.6, oz: 28.35, stick: 113 };

// grams per one unit of the line's quantity, or null when we cannot say
function gramsPer(ing) {
  const item = ing.item.toLowerCase();
  if (WEIGHT[ing.unit]) return WEIGHT[ing.unit];
  if (ing.size) {
    const oz = ing.size.match(/([\d.]+)\s*(?:oz|ounce)/i);
    if (oz && (ing.unit === 'package' || ing.unit === 'can' || ing.unit === 'cup' || ing.unit === 'jar')) return Number(oz[1]) * 28.35;
    const st = ing.size.match(/([\d.]+)\s*sticks?/i);
    if (st && ing.unit === 'cup') return (Number(st[1]) * 113) / 1;
  }
  if (VOLUME[ing.unit]) {
    for (const [re, d] of DENSITY) if (re.test(item)) return d * VOLUME[ing.unit];
    return null;
  }
  if (ing.unit === null && ing.qty !== null) {
    for (const [re, g] of EACH) if (re.test(item)) return g;
  }
  return null;
}

// ---------- steps ----------

const ABBR = /(?:\b(?:F|C|No|oz|pkg|tsp|tbsp|approx|min|hr|lb|lbs|Mrs|Mr|Dr|St|vs|etc|in|qt|pt|ea)|°\s?F)\.$/;
function toSteps(text) {
  const parts = text.split(/(?<=[.!?])\s+(?=[A-Z"“(\d])/);
  const sentences = [];
  for (const p of parts) {
    const prev = sentences[sentences.length - 1];
    if (prev && ABBR.test(prev)) sentences[sentences.length - 1] = prev + ' ' + p;
    else sentences.push(p);
  }
  const steps = [];
  for (const s of sentences) {
    const last = steps[steps.length - 1];
    if (last && (last.length < 110 || s.length < 40)) steps[steps.length - 1] = last + ' ' + s;
    else steps.push(s);
  }
  return steps.map((s) => s.replace(/!\./g, '!').trim());
}
const withCelsius = (t) =>
  t.replace(/(\d{3})\s?°\s?F\b(?!\s*\(\d+°C)/g, (m, f) => `${f}°F (${Math.round(((Number(f) - 32) * 5) / 9 / 5) * 5}°C)`);

// ---------- scans ----------

const scanFiles = fs.readdirSync(SCAN_DIR).filter((f) => /\.png$/i.test(f));
const scanBySlug = new Map(scanFiles.map((f) => [slugify(f.replace(/\.png$/i, '')), f]));
const scanUsed = new Set();
function scansFor(slug, o) {
  const names = o.scans || (scanBySlug.has(slug) ? [scanBySlug.get(slug)] : []);
  for (const n of names) scanUsed.add(n);
  return names.map(scanEntry);
}
// Width and height come from the PNG header, so pages can reserve the space before the image loads.
function scanEntry(n) {
  const head = Buffer.alloc(24);
  const fd = fs.openSync(path.join(SCAN_DIR, n), 'r');
  fs.readSync(fd, head, 0, 24, 0);
  fs.closeSync(fd);
  return { file: n, webp: `scans/${slugify(n.replace(/\.png$/i, ''))}.webp`, w: head.readUInt32BE(16), h: head.readUInt32BE(20) };
}

// ---------- yields from the original site ----------

const v1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'original/recipes.json'), 'utf8'));
const v1Yield = new Map();
for (const c of v1.categories) for (const r of c.recipes) if (r.servings) v1Yield.set(slugify(r.name), r.servings);

// ---------- assemble ----------

const GERMAN = /st[oö]llen|springerle|pfeffern|liebkuchen|kuchen|krümel/i;
const SOUTHERN = /corn ?bread|hush pupp|biscuits|pralines|karo nut|divinity|jam cake|croquettes|peanut brittle|ice box pickles|cornmeal|brisket|bread pudding|jelly roll|cocoanut/i;

const recipes = [];
const report = { unparsed: [], noGrams: [], whites: [], noScan: [], swaps: 0, lines: 0, grams: 0 };

for (const r of raw) {
  const heading = r.heading;
  const baseTitle = titleCase(heading);
  let slug = slugify(baseTitle);
  const o = OVERRIDES[slug] || {};
  if (o.skip) continue;
  const title = o.title || baseTitle;
  if (o.slug) slug = o.slug;
  const recipe = { slug, title, category: o.category || r.category };
  let { blocks, pre } = toBlocks(r.body);
  if (o.blocks) blocks = o.blocks(blocks, pre);

  const noteKey = o.noteKey || slugify(baseTitle.replace(/\s*\((?:Alma Finken Carle|Topping|Old Fashioned Spicy|Original Carle Recipe|Preferred Recipe)[^)]*\)/i, ''));
  const lookup = (map) => {
    for (const k of [noteKey, slug, slugify(baseTitle)]) if (map.has(k)) return map.get(k);
    for (const [k, v] of map) if (k.length > 8 && (k.startsWith(noteKey) || noteKey.startsWith(k))) return v;
    return null;
  };

  const ctx = { hasYolks: blocks.some((b) => b.type === 'ingredients' && b.items.some((i) => /egg yolks?/i.test(i))) };
  const groups = [];
  const swaps = [];
  for (const b of blocks) {
    if (b.type !== 'ingredients') continue;
    const items = [];
    for (const line of b.items) {
      report.lines++;
      let ing = parseIngredient(line);
      const res = restore(ing, recipe, ctx);
      const out = res ? res.ing : ing;
      const g = gramsPer(out);
      const entry = { qty: out.qty, unit: out.unit, item: out.item };
      if (out.qtyMax) entry.qtyMax = out.qtyMax;
      if (out.size) entry.size = out.size;
      if (out.container) entry.container = out.container;
      if (g) { entry.g = Math.round(g * 100) / 100; report.grams++; }
      else if (out.qty !== null && VOLUME[out.unit]) report.noGrams.push(`${title}: ${line}`);
      if (res) {
        const og = gramsPer(ing);
        entry.orig = { qty: ing.qty, unit: ing.unit, item: ing.item };
        if (ing.qtyMax) entry.orig.qtyMax = ing.qtyMax;
        if (ing.size) entry.orig.size = ing.size;
        if (og) entry.orig.g = Math.round(og * 100) / 100;
        entry.was = line.replace(/\*+$/, '');
        entry.why = res.why;
        swaps.push({ from: entry.was, why: res.why });
        report.swaps++;
      }
      if (out.qty === null && /^\d/.test(line)) report.unparsed.push(`${title}: ${line}`);
      items.push(entry);
    }
    groups.push({ label: b.label, items });
  }
  if (ctx.whitesSwapped) report.whites.push(title);

  const steps = [];
  for (const b of blocks) {
    if (b.type !== 'text') continue;
    const restored = withCelsius(restoreText(b.text, recipe, ctx));
    steps.push({ label: b.label, steps: toSteps(restored), changed: restoreText(b.text, recipe, ctx) !== b.text });
  }

  recipe.heritage = GERMAN.test(title) ? 'German' : SOUTHERN.test(title) ? 'Southern' : null;
  recipe.page = lookup(pages);
  recipe.note = lookup(notes);
  if (recipe.note && swaps.length && /calorie|low-fat/i.test(recipe.note)) {
    recipe.note = recipe.note
      .replace(/\s+and contain \d+ calories per \w+/i, '')
      .split(/(?<=\.)\s+/).filter((x) => !/calorie|low-fat/i.test(x)).join(' ') || null;
  }
  recipe.yield = o.yield || v1Yield.get(slug) || v1Yield.get(slugify(baseTitle)) || null;
  recipe.scans = scansFor(slug, o);
  if (!recipe.scans.length) report.noScan.push(title);
  recipe.original = { blocks, pre: pre.length ? pre : undefined };
  recipe.kitchen = { groups, steps, swaps };
  if (o.patch) o.patch(recipe);
  recipes.push(recipe);
}

recipes.sort((a, b) => a.title.localeCompare(b.title));
const extras = (OVERRIDES.__pages || []).map((p) => ({ ...p, scans: p.scans.map((n) => { scanUsed.add(n); return scanEntry(n); }) }));

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({
  meta: {
    title: "MeeMaw Carle's Recipe Book",
    family: 'Alma Finken Carle',
    compiler: 'Wilfred Carle',
    compiled: 'April 8, 1995',
    source: 'archive/documentation/Alma_Carle_Cookbook.txt',
  },
  recipes,
  pages: extras,
}, null, 1));

// ---------- sitemap ----------
const SITE = 'https://meemawcarle.com';
const urls = ['/', '/recipes.html', '/memories.html', '/memorandum.html',
  ...recipes.map((r) => `/recipe.html?slug=${encodeURIComponent(r.slug)}`)];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    urls.map((u) => `  <url><loc>${SITE}${u.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}\n</urlset>\n`);

const unusedScans = scanFiles.filter((f) => !scanUsed.has(f));
console.log(`${recipes.length} recipes, ${report.lines} ingredient lines, ${report.grams} with gram weights, ${report.swaps} restored lines`);
console.log(`no scan: ${report.noScan.length}  unused scans: ${unusedScans.length}  unparsed qty: ${report.unparsed.length}  volume lines without grams: ${report.noGrams.length}`);
if (REPORT) {
  console.log('\nNO SCAN\n' + report.noScan.join('\n'));
  console.log('\nUNUSED SCANS\n' + unusedScans.join('\n'));
  console.log('\nUNPARSED\n' + report.unparsed.join('\n'));
  console.log('\nNO GRAMS\n' + report.noGrams.join('\n'));
  console.log('\nEGG WHITES SWAPPED (check the method)\n' + report.whites.join('\n'));
}
