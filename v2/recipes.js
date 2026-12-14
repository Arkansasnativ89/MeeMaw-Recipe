// Recipes page: one search box over titles, ingredients and categories.
import { h, load, ingredientNames, scrollTop, scrollToTop } from './site.js';

const count = document.getElementById('count');
const results = document.getElementById('results');
const search = document.getElementById('q');
const scope = document.getElementById('scope');
const select = document.getElementById('category');

let data;
try {
  data = await load('data/recipes.json');
} catch {
  count.textContent = 'The recipes did not load. Check your connection, then reload the page.';
  throw new Error('Recipe data failed to load');
}

// The search, filters and view live in the address, so the Back button and
// shared links return to the same list.
const params = new URLSearchParams(location.search);
const categories = [...new Set(data.recipes.map((r) => r.category))].sort();
const SCOPES = ['all', 'title', 'ingredient', 'category'];
const state = {
  q: params.get('q') || '',
  scope: SCOPES.includes(params.get('in')) ? params.get('in') : 'all',
  category: categories.includes(params.get('category')) ? params.get('category') : '',
  view: params.get('view') === 'index' ? 'index' : 'category',
};
for (const c of categories) select.append(new Option(c, c));
search.value = state.q;
scope.value = state.scope;
select.value = state.category;
const viewButtons = [...document.querySelectorAll('.view-btn')];
const syncView = () => { for (const b of viewButtons) b.setAttribute('aria-pressed', String(b.dataset.view === state.view)); };
syncView();

function remember() {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.scope !== 'all') p.set('in', state.scope);
  if (state.category) p.set('category', state.category);
  if (state.view === 'index') p.set('view', 'index');
  const query = p.toString();
  history.replaceState(null, '', `${location.pathname}${query ? '?' + query : ''}`);
}

// ---------- matching ----------
const index = new Map(data.recipes.map((r) => [r.slug, {
  title: r.title.toLowerCase(),
  category: `${r.category} ${r.heritage || ''}`.toLowerCase(),
  ingredients: ingredientNames(r).map((i) => i.toLowerCase()),
}]));

// Returns null when the recipe does not match, otherwise how it matched:
// rank 0 title, 1 category, 2 ingredient, plus the ingredient that matched.
function match(r, words) {
  const x = index.get(r.slug);
  const inTitle = (w) => x.title.includes(w);
  const inCategory = (w) => x.category.includes(w);
  const inIngredients = (w) => x.ingredients.some((i) => i.includes(w));
  const tests = { title: inTitle, category: inCategory, ingredient: inIngredients, all: (w) => inTitle(w) || inCategory(w) || inIngredients(w) };
  if (!words.every(tests[state.scope])) return null;
  if (state.scope !== 'ingredient' && words.every(inTitle)) return { rank: 0 };
  if (state.scope !== 'ingredient' && words.every((w) => inTitle(w) || inCategory(w))) return { rank: 1 };
  const word = words.find((w) => !inTitle(w) || state.scope === 'ingredient') || words[0];
  const hit = ingredientNames(r).find((i) => i.toLowerCase().includes(word));
  return { rank: 2, ingredient: hit ? hit.replace(/\s*[,(].*$/, '').replace(/^(?:or (?:more|less) of|of)\s+/i, '') : null };
}

function card(r, { showCategory = true, found } = {}) {
  const restored = r.kitchen.swaps.length;
  return h('a', { class: 'recipe-card', href: `recipe.html?slug=${encodeURIComponent(r.slug)}` },
    h('h3', {}, r.title),
    showCategory && h('p', { class: 'cat' }, r.category),
    found?.ingredient && h('p', { class: 'reason' }, `Uses ${found.ingredient.charAt(0).toLowerCase()}${found.ingredient.slice(1)}`),
    (r.heritage || restored > 0) && h('p', { class: 'tags' },
      r.heritage && h('span', { class: 'tag' }, r.heritage),
      restored > 0 && h('span', { class: 'tag' }, `${restored} restored`)),
    r.yield && h('p', { class: 'makes' }, r.yield));
}

function draw() {
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const pool = data.recipes.filter((r) => !state.category || r.category === state.category);
  // By Category and A-Z only apply to the full, unfiltered list.
  document.querySelector('.view-toggle').hidden = words.length > 0 || Boolean(state.category);

  if (words.length) {
    const found = pool.map((r) => [r, match(r, words)]).filter(([, m]) => m)
      .sort(([a, m], [b, n]) => m.rank - n.rank || a.title.localeCompare(b.title));
    const where = { all: '', title: ' in titles', ingredient: ' in ingredients', category: ' in categories' }[state.scope];
    count.textContent = `${found.length} ${found.length === 1 ? 'recipe matches' : 'recipes match'} “${state.q.trim()}”${where}${state.category ? ` in ${state.category}` : ''}`;
    results.replaceChildren(found.length
      ? h('div', { class: 'recipe-grid' }, found.map(([r, m]) => card(r, { found: m })))
      : h('div', { class: 'empty' },
          h('p', {}, 'Nothing matched. Try one word, like “butter”, “pie” or “cookies”.'),
          (state.scope !== 'all' || state.category) && h('p', {}, h('button', { type: 'button', class: 'btn', onclick: () => {
            state.scope = 'all'; state.category = ''; scope.value = 'all'; select.value = ''; remember(); draw();
          } }, 'Search everything instead'))));
    return;
  }

  count.textContent = `${pool.length} ${pool.length === 1 ? 'recipe' : 'recipes'}${state.category ? ` in ${state.category}` : ''}`;
  if (state.view === 'index' || state.category) {
    results.replaceChildren(h('div', { class: 'recipe-grid' }, pool.map((r) => card(r, { showCategory: !state.category }))));
    return;
  }
  results.replaceChildren(...categories.map((c) => {
    const list = pool.filter((r) => r.category === c);
    return h('section', {},
      h('div', { class: 'category-header' }, h('h2', {}, c), h('span', {}, `${list.length} ${list.length === 1 ? 'recipe' : 'recipes'}`)),
      h('div', { class: 'recipe-grid' }, list.map((r) => card(r, { showCategory: false }))));
  }));
}

// ---------- controls ----------
search.addEventListener('input', () => { state.q = search.value; remember(); draw(); });
// Results update as you type, so Search only needs to put the keyboard away.
search.form.addEventListener('submit', (e) => { e.preventDefault(); search.blur(); results.scrollIntoView({ block: 'nearest' }); });
scope.addEventListener('change', () => { state.scope = scope.value; remember(); draw(); });
select.addEventListener('change', () => { state.category = select.value; remember(); draw(); });
for (const b of viewButtons) b.addEventListener('click', () => { state.view = b.dataset.view; syncView(); remember(); draw(); });
draw();

// The list is built after the page loads, so the browser cannot return you to
// where you were on its own. Remember the scroll position and restore it on Back.
const SCROLL_KEY = 'meemaw-recipes-scroll';
const nav = performance.getEntriesByType('navigation')[0];
let saved = null;
try { saved = sessionStorage.getItem(SCROLL_KEY); } catch { /* private mode */ }
if (nav?.type === 'back_forward' && saved !== null) {
  history.scrollRestoration = 'manual';
  scrollToTop(Number(saved));
}
addEventListener('pagehide', () => {
  try { sessionStorage.setItem(SCROLL_KEY, String(Math.round(scrollTop()))); } catch { /* private mode */ }
});
