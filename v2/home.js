// Home page: categories to browse, and a way into the photos and the memorandum.
import { h, load } from './site.js';

const status = document.getElementById('status');
try {
  const [data, memories] = await Promise.all([load('data/recipes.json'), load('data/photos.json')]);
  const counts = new Map();
  for (const r of data.recipes) counts.set(r.category, (counts.get(r.category) || 0) + 1);
  document.getElementById('cats').append(...[...counts].sort(([a], [b]) => a.localeCompare(b)).map(([name, n]) =>
    h('a', { class: 'cat-link', href: `recipes.html?category=${encodeURIComponent(name)}` },
      h('span', { class: 'cat-name' }, name), h('span', { class: 'cat-count' }, `${n} ${n === 1 ? 'recipe' : 'recipes'}`))));
  status.hidden = true;
  document.getElementById('all-recipes').textContent = `Browse all ${data.recipes.length} recipes`;
  document.getElementById('all-photos').textContent = `See all ${memories.photos.length} family photos`;
  document.getElementById('teaser').append(...memories.photos.slice(0, 4).map((p) =>
    h('a', { href: 'memories.html' }, h('img', { src: p.webp, width: p.w, height: p.h, alt: `Carle family photo: ${p.caption}`, loading: 'lazy' }))));
} catch {
  status.textContent = 'The recipes did not load. Check your connection, then reload the page.';
}
