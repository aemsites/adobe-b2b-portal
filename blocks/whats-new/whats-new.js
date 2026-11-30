/**
 * What's new, modelled on Experience Workspace (adobe/da-nx `nx2/blocks/whatsnew`):
 * a gift button in the header (with a dot while there are unseen updates) that
 * opens a two-pane dialog — topic list left, scrolling cards right.
 *
 * Content: a DA fragment (default `/fragments/whats-new`, override with page
 * metadata `whats-new`). One section per update, newest first:
 *   ### Title
 *   image, or a link to an .mp4 (plays muted in a loop)
 *   description paragraph(s), optional links
 * A section without a heading supplies footer links (e.g. "Release notes").
 *
 * Seen updates are remembered per browser (localStorage, heading ids).
 */
import { getMetadata, loadStyle } from '../../scripts/ak.js';

const DEFAULT_PATH = '/fragments/whats-new';
const SEEN_KEY = 'fr-whats-new-seen';

const GIFT_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.75" y="6.75" width="14.5" height="3.5" rx="1"/><path d="M4.25 10.25v6a1 1 0 0 0 1 1h9.5a1 1 0 0 0 1-1v-6M10 6.75v10.5"/><path d="M10 6.75S8.9 3 6.9 3a1.9 1.9 0 0 0 0 3.75H10Zm0 0S11.1 3 13.1 3a1.9 1.9 0 0 1 0 3.75H10Z"/></svg>';
const CLOSE_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m5 5 10 10M15 5 5 15"/></svg>';
const OPEN_IN_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 3h6v6M17 3l-8 8M14.5 11.5v4a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 15.5V7a1.5 1.5 0 0 1 1.5-1.5h4"/></svg>';

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function parseEntries(root) {
  const entries = [];
  const footer = [];
  [...root.children].forEach((section) => {
    const heading = section.querySelector('h2, h3, h4');
    if (!heading) {
      footer.push(...section.querySelectorAll('a'));
      return;
    }
    const title = heading.textContent.trim();
    const video = section.querySelector('a[href$=".mp4"]');
    const picture = section.querySelector('picture') || section.querySelector('img');
    const body = [...section.querySelectorAll('p')].filter((p) => p.textContent.trim()
      && !p.querySelector('picture, img') && !(video && p.contains(video)));
    entries.push({
      id: heading.id || slug(title),
      title,
      picture,
      videoSrc: video?.getAttribute('href') || null,
      body,
    });
  });
  return { entries, footer };
}

export function readSeen(storage = window.localStorage) {
  try {
    const list = JSON.parse(storage.getItem(SEEN_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeSeen(ids) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    // storage unavailable
  }
}

export const hasUnseen = (entries, seen) => entries.some(({ id }) => !seen.includes(id));

async function loadContent(path) {
  try {
    const resp = await fetch(`${path}.plain.html`);
    if (!resp.ok) return null;
    const root = document.createElement('div');
    root.innerHTML = await resp.text();
    const base = new URL(path, window.location.href);
    root.querySelectorAll('img[src^="./"], source[srcset^="./"], a[href^="./"]').forEach((node) => {
      ['src', 'srcset', 'href'].forEach((attr) => {
        const val = node.getAttribute(attr);
        if (val?.startsWith('./')) node.setAttribute(attr, new URL(val, base).href);
      });
    });
    const content = parseEntries(root);
    return content.entries.length ? content : null;
  } catch {
    return null;
  }
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  node.append(...children);
  return node;
}

function buildDialog({ entries, footer }, onClose) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dialog = el('dialog', { class: 'wn-dialog', 'aria-labelledby': 'wn-title' });

  const close = el('button', { type: 'button', class: 'wn-close', 'aria-label': 'Close' });
  close.innerHTML = CLOSE_SVG;
  close.addEventListener('click', () => dialog.close());

  const list = el('ul', { class: 'wn-toc-list' }, el('li', { class: 'wn-toc-indicator', 'aria-hidden': 'true' }));
  const cards = el('div', { class: 'wn-cards' });
  const tocButtons = new Map();
  let activeId;
  let scrollTarget;

  const indicator = list.firstElementChild;
  const setActive = (id) => {
    activeId = id;
    tocButtons.forEach((btn, key) => {
      if (key === id) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
    const btn = tocButtons.get(id);
    if (!btn) return;
    indicator.style.transform = `translateY(${btn.offsetTop}px)`;
    indicator.style.height = `${btn.offsetHeight}px`;
  };

  entries.forEach((entry) => {
    const btn = el('button', { type: 'button', class: 'wn-toc-item' }, entry.title);
    btn.addEventListener('click', () => {
      scrollTarget = entry.id;
      setActive(entry.id);
      cards.querySelector(`[data-id="${entry.id}"]`)?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    });
    tocButtons.set(entry.id, btn);
    list.append(el('li', {}, btn));

    const media = el('div', { class: 'wn-card-media' });
    if (entry.videoSrc) {
      const video = el('video', { 'data-src': entry.videoSrc, loop: '', playsinline: '' });
      video.setAttribute('aria-hidden', 'true');
      video.muted = true;
      if (!reduced) video.autoplay = true;
      media.append(video);
    } else if (entry.picture) {
      media.append(entry.picture);
    }
    const card = el('article', { class: 'wn-card', 'data-id': entry.id });
    if (media.childElementCount) card.append(media);
    card.append(el('h3', { class: 'wn-card-title' }, entry.title));
    entry.body.forEach((p) => {
      p.classList.add('wn-card-body');
      p.querySelectorAll('a').forEach((a) => {
        if (new URL(a.href, window.location.href).origin !== window.location.origin) {
          a.target = '_blank';
          a.rel = 'noopener';
        }
      });
      card.append(p);
    });
    cards.append(card);
  });

  const toc = el(
    'nav',
    { class: 'wn-toc', 'aria-label': 'What\u2019s new topics' },
    el('div', { class: 'wn-toc-scroll' }, el('h2', { class: 'wn-toc-title', id: 'wn-title', tabindex: '-1' }, 'What\u2019s new'), list),
  );
  if (footer.length) {
    const foot = el('div', { class: 'wn-toc-footer' });
    footer.forEach((a) => {
      const link = el('a', { class: 'wn-toc-link', href: a.href, target: '_blank', rel: 'noopener' }, a.textContent.trim());
      link.insertAdjacentHTML('beforeend', OPEN_IN_SVG);
      foot.append(link);
    });
    toc.append(foot);
  }

  dialog.append(el('div', { class: 'wn-body' }, close, toc, el('div', { class: 'wn-cards-panel' }, cards)));

  // Track the most visible card to highlight its topic; lazy-load videos.
  const heights = new Map(entries.map(({ id }) => [id, 0]));
  const observer = new IntersectionObserver((observed) => {
    observed.forEach(({ target, isIntersecting, intersectionRect }) => {
      heights.set(target.dataset.id, isIntersecting ? intersectionRect.height : 0);
      const video = isIntersecting && target.querySelector('video[data-src]');
      if (video) {
        video.src = video.dataset.src;
        video.removeAttribute('data-src');
      }
    });
    if (scrollTarget) return;
    const atBottom = cards.scrollTop > 0
      && cards.scrollTop + cards.clientHeight >= cards.scrollHeight - 1;
    const lastId = entries.at(-1).id;
    const [best] = [...heights].reduce((a, b) => (b[1] > a[1] ? b : a), [undefined, 0]);
    const id = atBottom && heights.get(lastId) > 0 ? lastId : best;
    if (id && id !== activeId) setActive(id);
  }, { root: cards, threshold: Array.from({ length: 11 }, (_, i) => i / 10) });
  const release = () => { scrollTarget = undefined; };
  ['scrollend', 'wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => {
    cards.addEventListener(type, release, { passive: true });
  });

  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    observer.disconnect();
    dialog.remove();
    onClose();
  });

  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('.wn-toc-title').focus();
  setActive(entries[0].id);
  cards.querySelectorAll('.wn-card').forEach((card) => observer.observe(card));
}

/**
 * Mounts the What's new trigger into `container`. Does nothing when the
 * fragment is missing or empty.
 */
export async function mountWhatsNew(container, path = getMetadata('whats-new') || DEFAULT_PATH) {
  const content = await loadContent(path);
  if (!content) return null;
  loadStyle(new URL('whats-new.css', import.meta.url).href);

  const wrapper = el('div', { class: 'action-wrapper header-whats-new' });
  const btn = el('button', { type: 'button', class: 'wn-trigger', 'aria-label': 'What\u2019s new' });
  btn.innerHTML = GIFT_SVG;
  const dot = el('span', { class: 'wn-trigger-dot', 'aria-hidden': 'true' });
  const sync = () => {
    const unseen = hasUnseen(content.entries, readSeen());
    dot.hidden = !unseen;
    btn.setAttribute('aria-label', unseen ? 'What\u2019s new (new updates)' : 'What\u2019s new');
  };
  btn.append(dot);
  sync();

  btn.addEventListener('click', () => {
    if (document.querySelector('.wn-dialog')) return;
    // Rebuild from a fresh parse: cards take ownership of the parsed nodes.
    loadContent(path).then((fresh) => {
      if (!fresh) return;
      buildDialog(fresh, () => {
        writeSeen([...new Set([...readSeen(), ...fresh.entries.map(({ id }) => id)])]);
        sync();
        btn.focus();
      });
    });
  });

  wrapper.append(btn);
  container.append(wrapper);
  return wrapper;
}

export default function init(block) {
  block.textContent = '';
  mountWhatsNew(block);
}
