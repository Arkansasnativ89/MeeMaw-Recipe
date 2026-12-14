// Shared by every page: element helper, data loading, and the enlarge dialog.

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid);
  return el;
}

export async function load(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

// Opens a photo or scanned page large. Typed pages pass readable: true so they
// open wide enough to read on a phone and are panned by dragging.
let zoom;
export function enlarge(src, alt, { caption = '', readable = false } = {}) {
  if (!zoom) {
    zoom = h('dialog', { id: 'zoom', 'aria-label': 'Full size' },
      h('form', { method: 'dialog' }, h('button', { class: 'zoom-close' }, 'Close')),
      h('figure', {}));
    zoom.addEventListener('click', (e) => { if (e.target === zoom) zoom.close(); });
    document.body.append(zoom);
  }
  const img = h('img', { src, alt });
  if (readable) img.addEventListener('load', () => { img.style.minWidth = `${Math.min(img.naturalWidth, 900)}px`; });
  zoom.querySelector('figure').replaceChildren(img, caption ? h('figcaption', {}, caption) : '');
  zoom.showModal();
}

// On phones the page is an app shell: the search bar and tab bar are fixed
// rows and only the middle region scrolls. On wider screens the document
// scrolls as usual. These read and set whichever one is in use.
const region = document.getElementById('scroller');
const shell = () => region && getComputedStyle(region).overflowY !== 'visible';
export const scrollTop = () => (shell() ? region.scrollTop : window.scrollY);
export function scrollToTop(top) {
  (shell() ? region : window).scrollTo({ top, behavior: 'instant' });
}

// A recipe's ingredient names, for searching.
export const ingredientNames = (r) => r.kitchen.groups.flatMap((g) => g.items.map((i) => i.item));
