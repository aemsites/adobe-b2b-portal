import { loadStyle, loadArea, setConfig } from './ak.js';

const hostnames = ['authorkit.dev'];

const locales = {
  '': { lang: 'en' },
  '/de': { lang: 'de' },
  '/es': { lang: 'es' },
  '/fr': { lang: 'fr' },
  '/hi': { lang: 'hi' },
  '/ja': { lang: 'ja' },
  '/zh': { lang: 'zh' },
};

const linkBlocks = [
  { fragment: '/fragments/' },
  { schedule: '/schedules/' },
  { youtube: 'https://www.youtube' },
];

// Blocks with self-managed styles
const components = ['fragment', 'schedule'];

// How to decorate an area before loading it
const decorateArea = ({ area = document }) => {
  const eagerLoad = (parent, selector) => {
    const img = parent.querySelector(selector);
    if (!img) return;
    img.removeAttribute('loading');
    img.fetchPriority = 'high';
  };

  eagerLoad(area, 'img');
};

async function composeRoute(pathname = window.location.pathname) {
  if (pathname.replace(/\/$/, '') !== '/adobe/dashboard') return;
  const main = document.querySelector('main');
  if (!main?.querySelector('.customer-picker')) return;
  const { composeDashboard } = await import('./dashboard-layout.js');
  await composeDashboard(main, pathname);
}

// Signed-in visitors skip the public landing page and go straight to the portal.
function redirectSignedInFromRoot() {
  const { pathname, searchParams } = new URL(window.location.href);
  if (!['/', '/index'].includes(pathname)) return false;
  if (searchParams.has('dapreview') || searchParams.has('quick-edit')) return false;
  if (!/(?:^|;\s*)signed_in=1(?:;|$)/.test(document.cookie)) return false;
  window.location.replace('/adobe/portal');
  return true;
}

export async function loadPage() {
  if (redirectSignedInFromRoot()) return;
  setConfig({ hostnames, locales, linkBlocks, components, decorateArea });
  await loadArea();
  await composeRoute();
}
await loadPage();

(function da() {
  loadStyle('https://use.typekit.net/pbq1nqa.css');

  const { searchParams } = new URL(window.location.href);
  const hasPreview = searchParams.has('dapreview');
  if (hasPreview) import('../tools/da/da.js').then((mod) => mod.default(loadPage));
  const hasQE = searchParams.has('quick-edit');
  if (hasQE) import('../tools/quick-edit/quick-edit.js').then((mod) => mod.default());
}());
