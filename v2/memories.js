// Family Memories page: the photo gallery.
import { h, load, enlarge } from './site.js';

const intro = document.getElementById('memories-intro');
try {
  const memories = await load('data/photos.json');
  intro.textContent = memories.intro;
  document.getElementById('gallery').append(...memories.photos.map((p) =>
    h('figure', { class: 'memory-card' },
      h('button', { type: 'button', 'aria-label': `Enlarge photo: ${p.caption}`, onclick: () => enlarge(p.webp, `Carle family photo: ${p.caption}`, { caption: p.caption }) },
        h('img', { src: p.webp, width: p.w, height: p.h, alt: `Carle family photo: ${p.caption}`, loading: 'lazy' })),
      h('figcaption', {}, p.caption))));
} catch {
  intro.textContent = 'The photos did not load. Check your connection, then reload the page.';
}
