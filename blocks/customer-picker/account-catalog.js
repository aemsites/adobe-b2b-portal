/**
 * Pure helpers for the account catalog: turn the `/accounts/query-index.json`
 * rows into one entry per account, enrich them with who can open them (email
 * domains and/or emails from `/auth/accounts`), and search, sort and paginate.
 */

export const PAGE_SIZES = [25, 50, 100];
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

export function searchText(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .trim();
}

/** Normalise a path or URL to its pathname with exactly one trailing slash. */
export function accountPath(folder) {
  if (!folder) return '';
  const path = new URL(folder, 'https://catalog.invalid').pathname
    .replace(/\/index$/, '').replace(/\/+$/, '');
  return `${path}/`;
}

/**
 * The account root for an indexed page, or '' for pages that are not account
 * roots. Accounts live at `/accounts/<slug>/`, or `/accounts/<letter>/<slug>/`
 * when filed under a letter folder (`0-9`, `a` … `z`). Sub-pages are skipped.
 */
export function accountRoot(path) {
  const segments = accountPath(path).split('/').filter(Boolean);
  if (segments[0] !== 'accounts') return '';
  const rest = segments.slice(1);
  if (rest.length === 1) return `/accounts/${rest[0]}/`;
  if (rest.length === 2 && /^([a-z]|0-9)$/i.test(rest[0])) return `/accounts/${rest.join('/')}/`;
  return '';
}

/** `0-0-demo-1` → `0 0 Demo 1`, `acme-corp` → `Acme Corp`. */
export function nameFromSlug(path) {
  const slug = accountPath(path).split('/').filter(Boolean).pop() || '';
  return slug.split(/[-_]+/).filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function splitList(value) {
  return String(value || '').split(/[\n,]+/).map((v) => v.trim()).filter(Boolean);
}

/** Map of account root → access entries (email domains and/or emails). */
export function cugDomains(cugRows = []) {
  const map = new Map();
  cugRows.forEach((row) => {
    const path = String(row?.url || '').replace(/\*+$/, '');
    const root = accountRoot(path);
    const domains = splitList(row?.['cug-groups']);
    if (root && domains.length) map.set(root, [...new Set([...(map.get(root) || []), ...domains])]);
  });
  return map;
}

/** Map of account root → whether the signed-in user can open it. */
export function cugAccess(cugRows = []) {
  const map = new Map();
  cugRows.forEach((row) => {
    const root = accountRoot(String(row?.url || '').replace(/\*+$/, ''));
    if (root && typeof row.access === 'boolean' && !map.has(root)) map.set(root, row.access);
  });
  return map;
}

function accountLabel(row, root) {
  const title = String(row.title || '').trim();
  return String(row.account || '').trim()
    || (title && title.toLowerCase() !== 'index' ? title : nameFromSlug(root));
}

/**
 * One entry per account root. The label comes from the root page's `account`
 * metadata, then its title, then the folder name. Sub-pages only bump the
 * last-modified date. Accounts without their own access row use `defaultAccess`.
 */
export function buildAccounts(indexRows = [], cugRows = [], defaultAccess = true) {
  const domains = cugDomains(cugRows);
  const access = cugAccess(cugRows);
  const byRoot = new Map();
  indexRows.forEach((row) => {
    const root = accountRoot(row?.path);
    if (!root || accountPath(row.path) !== root) return;
    const entry = byRoot.get(root) || {
      Company: nameFromSlug(root),
      Folder: root,
      Description: '',
      Modified: 0,
      Domains: domains.get(root) || [],
      Access: access.has(root) ? access.get(root) : defaultAccess,
    };
    entry.Modified = Math.max(entry.Modified, Number(row.lastModified) || 0);
    entry.Company = accountLabel(row, root);
    entry.Description = String(row.description || '').trim();
    byRoot.set(root, entry);
  });
  const roots = [...byRoot.keys()].sort((a, b) => b.length - a.length);
  indexRows.forEach((row) => {
    const path = accountPath(row?.path);
    if (!path || accountRoot(path)) return;
    const root = roots.find((candidate) => path.startsWith(candidate));
    if (root) {
      const entry = byRoot.get(root);
      entry.Modified = Math.max(entry.Modified, Number(row.lastModified) || 0);
    }
  });
  return [...byRoot.values()];
}

export function filterAccounts(rows, query) {
  const terms = searchText(query).split(/\s+/).filter(Boolean);
  return rows
    .filter((row) => {
      const text = searchText([row.Company, row.Folder, row.Description, ...(row.Domains || [])].join(' '));
      return terms.every((term) => text.includes(term));
    })
    .sort((a, b) => collator.compare(a.Company, b.Company) || collator.compare(a.Folder, b.Folder));
}

export function paginate(rows, { page = 1, size = 25 } = {}) {
  const count = PAGE_SIZES.includes(Number(size)) ? Number(size) : 25;
  const pageCount = Math.max(1, Math.ceil(rows.length / count));
  const requested = Number(page);
  const current = Number.isFinite(requested)
    ? Math.min(pageCount, Math.max(1, Math.floor(requested))) : 1;
  return {
    rows: rows.slice((current - 1) * count, current * count),
    total: rows.length,
    page: current,
    pageCount,
  };
}

export function readState(search) {
  const params = new URLSearchParams(search);
  const page = Number(params.get('page') || 1);
  const size = Number(params.get('size') || 25);
  return {
    query: params.get('q') || '',
    page: Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1,
    size: PAGE_SIZES.includes(size) ? size : 25,
  };
}
