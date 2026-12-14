// Scaling and formatting for the kitchen version of a recipe.
// Pure functions, no DOM: each page design renders the results its own way.

const FRACTIONS = [
  [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [3 / 8, '3/8'], [1 / 2, '1/2'],
  [5 / 8, '5/8'], [2 / 3, '2/3'], [3 / 4, '3/4'], [7 / 8, '7/8'],
];

// Nearest kitchen fraction to x, limited to the given denominators.
function snap(x, denominators) {
  const whole = Math.floor(x + 1e-9);
  const part = x - whole;
  let best = { value: 0, text: '' };
  let bestErr = part;
  if (1 - part < bestErr) { best = { value: 1, text: '' }; bestErr = 1 - part; }
  for (const [value, text] of FRACTIONS) {
    const d = Number(text.split('/')[1]);
    if (!denominators.includes(d)) continue;
    const err = Math.abs(part - value);
    if (err < bestErr) { best = { value, text }; bestErr = err; }
  }
  const w = whole + (best.value === 1 ? 1 : 0);
  return { value: w + (best.value === 1 ? 0 : best.value), whole: w, frac: best.text, err: bestErr };
}

export function fraction(x, denominators = [2, 3, 4, 8]) {
  const s = snap(x, denominators);
  if (s.value === 0) return '0';
  return [s.whole || '', s.frac].filter(Boolean).join(' ');
}

const isNice = (x, denominators) => snap(x, denominators).err < 0.02 && snap(x, denominators).value > 0;

const TSP = { tsp: 1, tbsp: 3, cup: 48, pint: 96, quart: 192, gallon: 768 };
const PLURAL = {
  cup: 'cups', stick: 'sticks', package: 'packages', can: 'cans', clove: 'cloves', drop: 'drops',
  dash: 'dashes', pinch: 'pinches', envelope: 'envelopes', square: 'squares', slice: 'slices', jar: 'jars',
  bunch: 'bunches', stalk: 'stalks', head: 'heads', box: 'boxes', bottle: 'bottles', pint: 'pints',
  quart: 'quarts', gallon: 'gallons',
};
const unitWord = (unit, value) => (value > 1 && PLURAL[unit] ? PLURAL[unit] : unit);

function small(tsp) {
  if (tsp >= 3) {
    const tbsp = tsp / 3;
    if (isNice(tbsp, [2])) return `${fraction(tbsp, [2])} tbsp`;
    const whole = Math.floor(tbsp);
    const rest = snap(tsp - whole * 3, [2, 4]).value;
    return rest ? `${whole} tbsp plus ${fraction(rest, [2, 4])} tsp` : `${whole} tbsp`;
  }
  if (tsp < 1 / 16) return 'a pinch';
  return `${fraction(Math.max(tsp, 1 / 8), [2, 3, 4, 8])} tsp`;
}

// A volume in teaspoons, written the way a cook would measure it.
export function volume(tsp, quarts = false) {
  if (quarts && tsp >= 192 && isNice(tsp / 192, [2])) return `${fraction(tsp / 192, [2])} ${unitWord('quart', tsp / 192)}`;
  if (tsp >= 11.9) {
    const cups = tsp / 48;
    if (isNice(cups, [2, 3, 4])) return `${fraction(cups, [2, 3, 4])} ${unitWord('cup', cups)}`;
    if (tsp < 24 && Number.isInteger(Math.round(tsp / 3 * 1000) / 1000)) return `${Math.round(tsp / 3)} tbsp`;
    const base = Math.floor(cups * 4 + 1e-9) / 4;
    const rest = tsp - base * 48;
    if (base === 0) return small(tsp);
    return `${fraction(base, [2, 4])} ${unitWord('cup', base)} plus ${small(rest)}`;
  }
  return small(tsp);
}

function amount(qty, unit) {
  if (TSP[unit]) return volume(qty * TSP[unit], unit === 'quart' || unit === 'gallon');
  if (unit === 'lb') {
    if (isNice(qty, [2, 3, 4])) return `${fraction(qty, [2, 3, 4])} lb`;
    return `${fraction(qty * 16, [2])} oz`;
  }
  if (unit === 'oz') return `${fraction(qty, [2, 4])} oz`;
  if (unit) {
    const s = snap(qty, [2, 4]);
    const v = s.value || 0.25;
    return `${fraction(v, [2, 4])} ${unitWord(unit, v)}`;
  }
  const s = snap(qty, [2, 3, 4]);
  return fraction(s.value || 0.25, [2, 3, 4]);
}

export function grams(g) {
  if (g >= 1000) return `${(g / 1000).toFixed(2).replace(/0$/, '')} kg`;
  if (g >= 250) return `${Math.round(g / 5) * 5} g`;
  if (g >= 10) return `${Math.round(g)} g`;
  return `${Math.round(g * 2) / 2} g`;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * One ingredient line at a batch size.
 * @param item  an entry from recipe.kitchen.groups[].items
 * @param mult  batch multiplier
 * @param asWritten  true to show the 1995 ingredient instead of the restored one
 * @returns {{amount: string, grams: string, name: string, restored: boolean, note: string}}
 */
export function line(item, mult = 1, asWritten = false) {
  const restored = Boolean(item.orig);
  const src = asWritten && item.orig ? item.orig : item;
  let amt = '';
  if (src.qty != null) {
    amt = amount(src.qty * mult, src.unit);
    if (src.qtyMax) amt = `${amt.replace(/ (cups?|tbsp|tsp|lb|oz)$/, '')} to ${amount(src.qtyMax * mult, src.unit)}`;
    if (src.container) amt += ` ${src.container}`;
    if (src.size && !src.g) amt += ` (${src.size})`;
  }
  let g = '';
  if (src.g && src.qty != null) {
    g = grams(src.g * src.qty * mult);
    if (src.qtyMax) g = `${grams(src.g * src.qty * mult).replace(/ g$/, '')}–${grams(src.g * src.qtyMax * mult)}`;
  }
  let name = amt ? src.item : cap(src.item);
  if (src.qty != null && !src.unit) {
    const many = src.qty * mult > 1;
    name = name.replace(/^((?:large |beaten )?egg)(s?)\b(?! whites?| yolks?)/, (m, egg) => egg + (many ? 's' : ''));
  }
  let note = '';
  if (restored) note = asWritten ? `Restored version: ${item.why}` : `1995 page: ${item.was}`;
  return { amount: amt, grams: g, name, restored, note };
}

// "36 rolls" -> "72 rolls" at 2x. Pan sizes and temperatures are left alone.
export function scaleYield(text, mult) {
  if (!text || mult === 1) return text;
  return text.replace(/(\d+(?:\s+\d\/\d|\.\d+)?)(?:\s*([-–]|to)\s*(\d+(?:\.\d+)?))?/g, (m, a, sep, b, off, str) => {
    const after = str.slice(off + m.length);
    const before = str.slice(Math.max(0, off - 4), off);
    if (/^[\s-]*(?:inch|in\.|by|x\b|cm|°|"|degree)/i.test(after) || /by\s$/i.test(before)) return m;
    const num = (s) => s.trim().split(/\s+/).reduce((t, p) => t + (p.includes('/') ? p.split('/')[0] / p.split('/')[1] : Number(p)), 0);
    const f = (s) => fraction(num(s) * mult, [2, 4]);
    return b ? `${f(a)} ${sep === 'to' ? 'to' : 'to'} ${f(b)}` : f(a);
  });
}

export const BATCHES = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4];
export const batchLabel = (m) => (m === 1 ? '1×' : `${fraction(m, [2, 4])}×`);
