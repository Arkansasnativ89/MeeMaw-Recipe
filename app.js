// Recipe page: the 1995 scan beside a scalable kitchen version.
import { line, scaleYield, BATCHES, batchLabel } from './lib/kitchen.js';
import { h, load, enlarge } from './site.js';

const params = new URLSearchParams(location.search);
const SITE = 'https://meemawcarle.com';
const state = { mult: 1, units: 'both', asWritten: false };
const root = document.getElementById('main');

function message(title, text) {
  document.title = `${title} · MeeMaw Carle's Recipe Book`;
  root.replaceChildren(h('div', { class: 'r-message' },
    h('h1', { class: 'r-title' }, title),
    h('p', {}, text),
    h('p', {}, h('a', { class: 'btn primary', href: 'recipes.html' }, 'See all recipes'))));
}

let data;
let recipe;

const openZoom = (scan) => enlarge(scan.webp, `Scanned page from the 1995 cookbook: ${recipe.title}`, { readable: true });

// Returns to the list you came from, with its search and place intact.
function back(e) {
  if (document.referrer && new URL(document.referrer).pathname.endsWith('/recipes.html') && history.length > 1) {
    e.preventDefault();
    history.back();
  }
}

function head() {
  const meta = [];
  if (recipe.yield) meta.push(['Makes', scaleYield(recipe.yield, state.mult)]);
  if (recipe.page) meta.push(['1995 book', `Page ${recipe.page}`]);
  meta.push(['Typed up by', `${data.meta.compiler}, ${data.meta.compiled}`]);
  return h('header', { class: 'r-head' },
    h('p', { class: 'r-back' }, h('a', { href: 'recipes.html', onclick: back }, '← Back to recipes')),
    h('p', { class: 'r-kicker' },
      h('span', { class: 'cat' }, recipe.category),
      recipe.heritage && h('span', { class: 'heritage' }, recipe.heritage)),
    h('h1', { class: 'r-title' }, recipe.title),
    recipe.note && h('p', { class: 'r-note' }, recipe.note),
    h('dl', { class: 'r-meta' }, meta.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', { id: k === 'Makes' ? 'yield' : null }, v)))),
    h('p', { class: 'r-actions' },
      h('button', { type: 'button', class: 'btn', onclick: () => print(false) }, 'Print recipe'),
      h('button', { type: 'button', class: 'btn', onclick: () => print(true) }, 'Print with the 1995 page')));
}

// Prints the kitchen version at the batch size and units on screen.
function print(withScan) {
  document.body.toggleAttribute('data-print-scan', withScan);
  window.print();
}

function scan() {
  return h('figure', { class: 'r-scan' },
    h('div', { class: 'r-scan-pages' }, recipe.scans.map((s, i) =>
      h('button', { class: 'r-scan-page', type: 'button', 'aria-label': `Enlarge original page${recipe.scans.length > 1 ? ' ' + (i + 1) : ''}`, onclick: () => openZoom(s) },
        h('img', { src: s.webp, width: s.w, height: s.h, alt: `Scanned page from the 1995 cookbook: ${recipe.title}` })))),
    h('figcaption', {}, `Original page, typed in 1995${recipe.scans.length > 1 ? ` (${recipe.scans.length} sides)` : ''}. Select it to read it full size.`));
}

const TICKS = { 0.25: '¼', 0.5: '½', 0.75: '¾', 1.5: '1½', 2.5: '2½' };
const hasIngredients = () => recipe.kitchen.groups.some((g) => g.items.length);

function setBatch(index) {
  const i = Math.max(0, Math.min(BATCHES.length - 1, index));
  state.mult = BATCHES[i];
  update();
}

function controls() {
  if (!hasIngredients()) return null;
  const hasSwaps = recipe.kitchen.swaps.length > 0;
  const idx = BATCHES.indexOf(state.mult);
  const unit = (key, label) => h('button', {
    type: 'button', 'data-unit': key, 'aria-pressed': String(state.units === key),
    onclick: () => { state.units = key; update(); },
  }, label);
  return h('form', { class: 'r-controls', onsubmit: (e) => e.preventDefault() },
    h('div', { class: 'c-batch' },
      h('label', { for: 'batch' }, 'Batch size'),
      h('output', { id: 'batch-out', for: 'batch' }, batchLabel(state.mult)),
      h('div', { class: 'c-stepper' },
        h('button', { type: 'button', id: 'batch-down', 'aria-label': 'Smaller batch', onclick: () => setBatch(BATCHES.indexOf(state.mult) - 1) }, '−'),
        h('input', {
          id: 'batch', type: 'range', min: 0, max: BATCHES.length - 1, step: 1, value: idx,
          'aria-valuetext': `${batchLabel(state.mult)} batch`,
          oninput: (e) => setBatch(Number(e.target.value)),
        }),
        h('button', { type: 'button', id: 'batch-up', 'aria-label': 'Larger batch', onclick: () => setBatch(BATCHES.indexOf(state.mult) + 1) }, '+')),
      h('div', { class: 'c-ticks', 'aria-hidden': 'true' }, BATCHES.map((b) => h('span', {}, TICKS[b] ?? String(b))))),
    h('div', { class: 'c-units', role: 'group', 'aria-label': 'Measurements' },
      unit('both', 'Cups and grams'), unit('us', 'Cups'), unit('metric', 'Grams')),
    hasSwaps
      ? h('label', { class: 'c-written' },
          h('input', { type: 'checkbox', checked: state.asWritten, onchange: (e) => { state.asWritten = e.target.checked; update(); } }),
          h('span', {}, 'Cook it as written in 1995'))
      : h('p', { class: 'c-written none' }, 'Nothing to restore here. This page is shown as written.'));
}

function ingredients() {
  if (!hasIngredients()) return h('section', { class: 'r-ingredients', hidden: true });
  const groups = recipe.kitchen.groups.map((g) => [
    g.label && h('h3', {}, g.label),
    h('ul', { class: 'ing' }, g.items.map((item) => {
      const l = line(item, state.mult, state.asWritten);
      const showG = l.grams && state.units !== 'us';
      const showAmt = l.amount && (state.units !== 'metric' || !l.grams);
      return h('li', { class: l.restored ? 'restored' : null },
        h('span', { class: 'amt' }, showAmt ? l.amount : ''),
        h('span', { class: 'g' }, showG ? l.grams : ''),
        h('span', { class: 'name' }, l.name, l.note && h('small', { class: 'was' }, l.note)));
    })),
  ]);
  return h('section', { class: 'r-ingredients', 'data-units': state.units }, h('h2', {}, 'Ingredients'), groups);
}

function steps() {
  return h('section', { class: 'r-steps' },
    h('h2', {}, 'Method'),
    state.mult !== 1 && h('p', { class: 'scale-note' }, `Amounts mentioned inside the steps are for a 1× batch. You are making ${batchLabel(state.mult)}.`),
    recipe.kitchen.steps.map((s) => [s.label && h('h3', {}, s.label), h('ol', {}, s.steps.map((t) => h('li', {}, t)))]));
}

function swaps() {
  if (!recipe.kitchen.swaps.length) return null;
  return h('section', { class: 'r-swaps' },
    h('h2', {}, 'Restored from the 1995 page'),
    h('p', { class: 'r-swaps-lede' }, 'The 1995 typing swapped in diet ingredients. These lines are put back to how the dish was cooked.'),
    h('ul', {}, recipe.kitchen.swaps.map((s) => h('li', {}, h('span', { class: 'from' }, s.from), h('span', { class: 'why' }, s.why)))));
}

function original() {
  const body = recipe.original.blocks.map((b) => {
    if (b.type === 'text') return [b.label && h('h3', {}, b.label), h('p', {}, b.text)];
    if (b.table) {
      return h('div', { class: 'table-scroll', tabindex: 0, role: 'group', 'aria-label': 'Ingredient table as typed' },
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Ingredient'), b.table.columns.map((c) => h('th', {}, c)))),
          h('tbody', {}, b.table.rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', {}, c)))))));
    }
    return [b.label && h('h3', {}, b.label), h('ul', {}, b.items.map((i) => h('li', {}, i)))];
  });
  return h('details', { class: 'r-original' }, h('summary', {}, 'Read the 1995 text as typed'), h('div', {}, body));
}

// Tells search engines which address is the real one for this recipe.
function setCanonical() {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.append(link);
  }
  link.href = `${SITE}/recipe.html?slug=${encodeURIComponent(recipe.slug)}`;
}

function render() {
  document.title = `${recipe.title} · MeeMaw Carle's Recipe Book`;
  setCanonical();
  root.replaceChildren(head(), scan(), h('section', { class: 'r-kitchen' }, controls() || '', ingredients(), steps()), swaps() || '', original());
  syncStepper();
}

function syncStepper() {
  const i = BATCHES.indexOf(state.mult);
  const down = document.getElementById('batch-down');
  if (!down) return;
  down.disabled = i === 0;
  document.getElementById('batch-up').disabled = i === BATCHES.length - 1;
}

// Re-render only what a control changes, so the slider keeps focus while dragging.
function update() {
  const y = document.getElementById('yield');
  if (y) y.textContent = scaleYield(recipe.yield, state.mult);
  document.getElementById('batch-out').textContent = batchLabel(state.mult);
  const range = document.getElementById('batch');
  range.value = BATCHES.indexOf(state.mult);
  range.setAttribute('aria-valuetext', `${batchLabel(state.mult)} batch`);
  syncStepper();
  for (const b of root.querySelectorAll('.c-units button')) b.setAttribute('aria-pressed', String(b.dataset.unit === state.units));
  root.querySelector('.r-ingredients').replaceWith(ingredients());
  root.querySelector('.r-steps').replaceWith(steps());
}

// ---------- load ----------
try {
  data = await load('data/recipes.json');
  recipe = data.recipes.find((r) => r.slug === params.get('slug'));
  if (recipe) render();
  else message('Recipe not found', 'That link does not match a recipe in the book. It may have been renamed.');
} catch {
  message('The recipe did not load', 'Check your connection, then reload the page.');
}
